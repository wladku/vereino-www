<?php
// Newsletter „Postępy bez zgadywania” on the cyber_Folks shared hosting: sign-up with double opt-in and one-click
// unsubscribe. The list is an append-only log of events (sign-up, confirmation, unsubscribe) in
// vereino-newsletter/subskrybenci.jsonl next to public_html, out of reach of the web; the CRM import (D-062,
// crm-import) reads the same file later. Mail goes through authenticated SMTP as kontakt@, like the club form.
//
// Endpoints (all on this file):
//   POST akcja=zapis       form from NewsletterForm.astro → confirmation e-mail → /newsletter/sprawdz-skrzynke/
//   POST akcja=potwierdz   button on /newsletter/potwierdz/ → welcome e-mail with the templates → /newsletter/potwierdzony/
//   GET  ?wypisz=TOKEN     link in every e-mail: unsubscribes at once → /newsletter/wypisano/
//   POST ?wypisz=TOKEN     RFC 8058 one-click unsubscribe from the mail app (List-Unsubscribe-Post)
// Confirmation is a button, not the link itself, so mail scanners that open links cannot confirm for someone.

declare(strict_types=1);

require __DIR__ . '/_lib/smtp.php';

const SITE = 'https://vereino.org';
const KONTAKT = 'kontakt@vereino.org';
const CONFIG = __DIR__ . '/../../vereino-form-config.php';
const MIN_SECONDS = 4;
const CONFIRM_DAYS = 14;          // a confirmation link works this long
const PURGE_PENDING_DAYS = 30;    // never-confirmed sign-ups are deleted after this
const PURGE_UNSUBSCRIBED_DAYS = 3 * 365; // proof of consent and unsubscribe kept this long after unsubscribing
const MAX_MAILS_PER_ADDRESS_DAY = 3;
const MIN_MINUTES_BETWEEN_MAILS = 10;
const MAX_SIGNUPS_PER_HOUR = 30;  // above this the form stays quiet: someone is feeding it addresses
const ROLES = ['trener', 'rodzic', 'właściciel szkoły', 'zarząd'];
const UTM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
// Templates sent after confirmation. Only files that exist in public/wzory/ are listed in the e-mail, so a
// template can be added here before its PDF is ready.
const WZORY = [
    'postepy-p01-4-modele.pdf' => 'Ściąga „4 modele oceny postępów na jednej stronie” (P01)',
    'postepy-p04-karta-obserwacji.pdf' => 'Karta obserwacji piłkarza w wieku 7–10 lat (P04)',
    'postepy-p12-pytania-do-trenera.pdf' => 'Pięć pytań do trenera, kartka dla rodzica (P12)',
    'postepy-p02-kwestionariusz.pdf' => 'Kwestionariusz przy zapisie dla pływania i piłki (P02)',
    'postepy-p05-poziomy-i-grupy.pdf' => 'Arkusz „Poziomy i grupy” (P05)',
    'postepy-p03-karta-postepu.pdf' => 'Karta postępu A4 (P03)',
];

function data_dir(array $cfg): string {
    return rtrim((string) ($cfg['newsletter_dir'] ?? __DIR__ . '/../../vereino-newsletter'), '/');
}

function field(string $name, int $max): string {
    $v = isset($_POST[$name]) ? (string) $_POST[$name] : '';
    $v = trim(preg_replace('/[\r\n\t]+/', ' ', $v) ?? '');
    return mb_substr($v, 0, $max);
}

function back(string $path): never {
    header('Location: ' . $path, true, 303);
    exit;
}

function now(): string {
    return date('c');
}

function valid_token(string $t): bool {
    return (bool) preg_match('/^[a-f0-9]{32}$/', $t);
}

function config(): array {
    if (!is_readable(CONFIG)) {
        throw new RuntimeException('form config missing');
    }
    $cfg = require CONFIG;
    return is_array($cfg) ? $cfg : throw new RuntimeException('form config invalid');
}

function consent(): array {
    $c = json_decode((string) file_get_contents(__DIR__ . '/_lib/zgoda-newsletter.json'), true);
    return ['wersja' => (string) $c['wersja'], 'tresc' => (string) $c['tresc']];
}

/**
 * Runs $fn with the whole log under an exclusive lock. $fn gets the events and returns
 * [new events to append, result]. The privacy-policy retention (retention()) is applied on every write.
 */
function with_log(array $cfg, callable $fn): mixed {
    $dir = data_dir($cfg);
    if (!is_dir($dir) && !mkdir($dir, 0700, true) && !is_dir($dir)) {
        throw new RuntimeException('newsletter: cannot create data dir');
    }
    $lock = fopen($dir . '/.lock', 'c');
    if ($lock === false || !flock($lock, LOCK_EX)) {
        throw new RuntimeException('newsletter: cannot lock');
    }
    try {
        $file = $dir . '/subskrybenci.jsonl';
        $events = [];
        if (is_file($file)) {
            foreach (file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [] as $line) {
                $e = json_decode($line, true);
                if (is_array($e)) {
                    $events[] = $e;
                }
            }
        }
        [$new, $result] = $fn(retention($events));
        $all = retention(array_merge($events, $new));
        if ($all !== $events) {
            $tmp = $file . '.tmp';
            $out = '';
            foreach ($all as $e) {
                $out .= json_encode($e, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n";
            }
            if (file_put_contents($tmp, $out) === false || !rename($tmp, $file)) {
                throw new RuntimeException('newsletter: cannot write');
            }
            @chmod($file, 0600);
        }
        return $result;
    } finally {
        flock($lock, LOCK_UN);
        fclose($lock);
    }
}

/** Current state per token: the sign-up event plus status oczekuje / potwierdzony / wypisany. */
function subscribers(array $events): array {
    $subs = [];
    foreach ($events as $e) {
        $t = (string) ($e['token'] ?? '');
        if (($e['zdarzenie'] ?? '') === 'zapis') {
            $subs[$t] = $e + ['status' => 'oczekuje', 'maile' => [$e['czas']]];
        } elseif (isset($subs[$t])) {
            match ($e['zdarzenie'] ?? '') {
                'potwierdzenie' => $subs[$t]['status'] = 'potwierdzony',
                'wypis' => [$subs[$t]['status'], $subs[$t]['wypis']] = ['wypisany', $e['czas']],
                'ponowny_mail' => $subs[$t]['maile'][] = $e['czas'],
                default => null,
            };
        }
    }
    return $subs;
}

/**
 * Retention from the privacy policy: unconfirmed sign-ups go after 30 days; after unsubscribing only the e-mail,
 * the consent and the dates stay (role, discipline and source are removed), and those go 3 years later.
 */
function retention(array $events): array {
    $pending = time() - PURGE_PENDING_DAYS * 86400;
    $unsubscribed = time() - PURGE_UNSUBSCRIBED_DAYS * 86400;
    $drop = [];
    $left = [];
    foreach (subscribers($events) as $t => $s) {
        if ($s['status'] === 'wypisany') {
            $left[$t] = true;
        }
        if (($s['status'] === 'oczekuje' && strtotime($s['czas']) < $pending)
            || ($s['status'] === 'wypisany' && strtotime($s['wypis']) < $unsubscribed)) {
            $drop[$t] = true;
        }
    }
    $out = [];
    foreach ($events as $e) {
        $t = $e['token'] ?? '';
        if (isset($drop[$t])) {
            continue;
        }
        if (($e['zdarzenie'] ?? '') === 'zapis' && isset($left[$t])) {
            unset($e['rola'], $e['dyscyplina'], $e['zrodlo']);
        }
        $out[] = $e;
    }
    return $out;
}

function unsubscribe_url(string $token): string {
    return SITE . '/api/newsletter.php?wypisz=' . $token;
}

function list_headers(string $token): array {
    return [
        'List-Unsubscribe: <' . unsubscribe_url($token) . '>, <mailto:' . KONTAKT . '?subject=wypisz>',
        'List-Unsubscribe-Post: List-Unsubscribe=One-Click',
    ];
}

function footer(string $token): string {
    return "\n--\nWładysław Kuć · Vereino · " . SITE . "\n"
        . "Dostajesz tę wiadomość, bo ten adres zapisano na newsletter „Postępy bez zgadywania” na vereino.org.\n"
        . "Wypisz się jednym kliknięciem: " . unsubscribe_url($token) . "\n"
        . "Polityka prywatności: " . SITE . "/polityka-prywatnosci/#newsletter\n";
}

function confirm_body(string $token): string {
    $text = "Dzień dobry,\n\n"
        . "ktoś (pewnie Ty) zapisał ten adres na newsletter „Postępy bez zgadywania” na vereino.org.\n\n"
        . "Żeby potwierdzić zapis, otwórz link i kliknij przycisk „Potwierdzam zapis”:\n"
        . SITE . "/newsletter/potwierdz/?t=" . $token . "\n\n"
        . "Link działa " . CONFIRM_DAYS . " dni. Jeśli to nie Ty, nic nie rób: bez potwierdzenia nie wyślemy "
        . "żadnego newslettera, a adres usuniemy po " . PURGE_PENDING_DAYS . " dniach.\n"
        . footer($token);
    return str_replace("\n", "\r\n", $text);
}

function welcome_body(string $token): string {
    $wzory = '';
    foreach (WZORY as $file => $title) {
        if (is_file(__DIR__ . '/../wzory/' . $file)) {
            $wzory .= '- ' . $title . ': ' . SITE . '/wzory/' . $file . "\n";
        }
    }
    $wzory = $wzory !== ''
        ? "Wzory do pobrania (PDF, do wydruku):\n" . $wzory
        : "Pierwszy wzór do pobrania wyślemy razem z najbliższym odcinkiem.\n";
    $text = "Dzień dobry,\n\n"
        . "dziękuję za potwierdzenie. Jesteś na liście newslettera „Postępy bez zgadywania”: jak oceniać postępy "
        . "dzieci w klubie i szkole sportowej tak, żeby trener, rodzic i dziecko wiedzieli, co dalej.\n\n"
        . $wzory . "\n"
        . "Nowe odcinki wychodzą zwykle co dwa tygodnie we wtorek. Wszystkie są na blogu: " . SITE . "/blog/\n\n"
        . "Masz pytanie albo temat, który warto opisać? Odpowiedz na tę wiadomość.\n"
        . footer($token);
    return str_replace("\n", "\r\n", $text);
}

function handle_signup(): never {
    if (field('www', 200) !== '') {
        back('/newsletter/sprawdz-skrzynke/');
    }
    $started = (int) field('t', 20);
    if ($started > 0 && time() - $started < MIN_SECONDS) {
        back('/newsletter/sprawdz-skrzynke/');
    }
    $email = mb_strtolower(field('email', 120));
    $email = filter_var($email, FILTER_VALIDATE_EMAIL) ? $email : '';
    if ($email === '' || field('zgoda', 5) !== 'tak') {
        back('/newsletter/?blad=1#zapis');
    }
    $role = field('rola', 40);
    $role = in_array($role, ROLES, true) ? $role : '';
    $source = ['strona' => preg_replace('~[^a-z0-9/_-]~', '', field('zrodlo', 120)) ?? ''];
    foreach (UTM as $key) {
        $v = field($key, 80);
        if ($v !== '') {
            $source[$key] = $v;
        }
    }
    $consent = consent();
    $consentVersion = field('zgoda_wersja', 20);

    try {
        $cfg = config();
        $now = time();
        // Decide under the lock; send after, so a slow SMTP server never holds the list.
        $mail = with_log($cfg, static function (array $events) use ($email, $role, $source, $consent, $consentVersion, $now): array {
            $subs = subscribers($events);
            $recent = 0;
            foreach ($subs as $s) {
                if (strtotime($s['czas']) > $now - 3600) {
                    $recent++;
                }
            }
            $mine = array_filter($subs, static fn ($s) => $s['email'] === $email && $s['status'] !== 'wypisany');
            $current = $mine ? end($mine) : null;
            if ($current !== null && $current['status'] === 'potwierdzony') {
                return [[], null]; // already on the list: say nothing that would tell a stranger so
            }
            if ($current !== null && strtotime($current['czas']) > $now - CONFIRM_DAYS * 86400) {
                $sent = array_map('strtotime', $current['maile']);
                $today = count(array_filter($sent, static fn ($t) => $t > $now - 86400));
                if ($today >= MAX_MAILS_PER_ADDRESS_DAY || max($sent) > $now - MIN_MINUTES_BETWEEN_MAILS * 60) {
                    return [[], null];
                }
                return [[['zdarzenie' => 'ponowny_mail', 'czas' => now(), 'token' => $current['token']]], $current['token']];
            }
            if ($recent >= MAX_SIGNUPS_PER_HOUR) {
                error_log('vereino newsletter: hourly sign-up limit reached');
                return [[], null];
            }
            $token = bin2hex(random_bytes(16));
            return [[[
                'zdarzenie' => 'zapis',
                'czas' => now(),
                'email' => $email,
                'rola' => $role,
                'dyscyplina' => field('dyscyplina', 60),
                'zgoda' => $consent + ['wersja_w_formularzu' => $consentVersion],
                'zrodlo' => $source,
                'token' => $token,
            ]], $token];
        });
        if ($mail !== null) {
            smtp_send($cfg, 'Potwierdź zapis na newsletter · Vereino', confirm_body($mail), KONTAKT, $email, 'Vereino', list_headers($mail));
        }
    } catch (Throwable $e) {
        error_log('vereino newsletter: ' . $e->getMessage());
        back('/newsletter/?blad=2#zapis');
    }
    back('/newsletter/sprawdz-skrzynke/');
}

function handle_confirm(): never {
    $token = field('t', 40);
    if (!valid_token($token)) {
        back('/newsletter/potwierdz/?blad=1');
    }
    try {
        $cfg = config();
        $result = with_log($cfg, static function (array $events) use ($token): array {
            $s = subscribers($events)[$token] ?? null;
            if ($s === null || $s['status'] === 'wypisany') {
                return [[], ['wygasl', null]];
            }
            if ($s['status'] === 'potwierdzony') {
                return [[], ['ok', null]];
            }
            if (strtotime($s['czas']) < time() - CONFIRM_DAYS * 86400) {
                return [[], ['wygasl', null]];
            }
            return [[['zdarzenie' => 'potwierdzenie', 'czas' => now(), 'token' => $token]], ['ok', $s['email']]];
        });
        [$status, $email] = $result;
        if ($status !== 'ok') {
            back('/newsletter/potwierdz/?blad=1');
        }
        if ($email !== null) {
            try {
                smtp_send($cfg, 'Witaj w „Postępach bez zgadywania” · Vereino', welcome_body($token), KONTAKT, $email, 'Vereino', list_headers($token));
            } catch (Throwable $e) {
                // The confirmation is saved; the templates can be sent by hand from kontakt@.
                error_log('vereino newsletter: welcome mail failed: ' . $e->getMessage());
            }
        }
    } catch (Throwable $e) {
        error_log('vereino newsletter: ' . $e->getMessage());
        back('/newsletter/potwierdz/?blad=2');
    }
    back('/newsletter/potwierdzony/');
}

/** Same answer for unknown and already removed tokens. */
function handle_unsubscribe(string $token, string $how): bool {
    if (!valid_token($token)) {
        return false;
    }
    $cfg = config();
    with_log($cfg, static function (array $events) use ($token, $how): array {
        $s = subscribers($events)[$token] ?? null;
        if ($s === null || $s['status'] === 'wypisany') {
            return [[], null];
        }
        return [[['zdarzenie' => 'wypis', 'czas' => now(), 'token' => $token, 'sposob' => $how]], null];
    });
    return true;
}

$method = $_SERVER['REQUEST_METHOD'] ?? '';

if (isset($_GET['wypisz'])) {
    $token = (string) $_GET['wypisz'];
    try {
        if ($method === 'POST') {
            // One-click from the mail app: answer plainly, no page to show.
            handle_unsubscribe($token, 'list-unsubscribe');
            header('Content-Type: text/plain; charset=UTF-8');
            echo "Wypisano.\n";
            exit;
        }
        handle_unsubscribe($token, 'link');
    } catch (Throwable $e) {
        error_log('vereino newsletter: unsubscribe failed: ' . $e->getMessage());
        if ($method === 'POST') {
            http_response_code(500);
            exit;
        }
        back('/newsletter/wypisano/?blad=1');
    }
    back('/newsletter/wypisano/');
}

if ($method !== 'POST') {
    back('/newsletter/');
}

match (field('akcja', 20)) {
    'zapis' => handle_signup(),
    'potwierdz' => handle_confirm(),
    default => back('/newsletter/'),
};
