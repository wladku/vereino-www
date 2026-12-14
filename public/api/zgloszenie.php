<?php
// Form handler for the shared hosting at cyber_Folks: validates the request and e-mails it to kontakt@vereino.org.
// Nothing is stored on the server. Spam guards: a hidden field people leave empty and a minimum time on the page.
// Sending goes through authenticated SMTP as kontakt@: the host silently dropped mail sent with PHP's mail().
// The mailbox password lives in vereino-form-config.php next to public_html, out of reach of the web.

declare(strict_types=1);

const TO = 'kontakt@vereino.org';
const MIN_SECONDS = 4;
const CONFIG = __DIR__ . '/../../vereino-form-config.php';
// Optional Slack incoming webhook (`return ['webhook' => 'https://hooks.slack.com/...'];`), also outside public_html.
const SLACK_CONFIG = __DIR__ . '/../../vereino-slack.php';

require __DIR__ . '/_lib/smtp.php';

/** Short alert on Slack: no name, phone or e-mail, only what the team needs to know a club wrote. Never fails the form. */
function notify_slack(array $data): void {
    if (!is_readable(SLACK_CONFIG)) {
        return;
    }
    $slack = require SLACK_CONFIG;
    $url = is_array($slack) ? (string) ($slack['webhook'] ?? '') : '';
    if (!str_starts_with($url, 'https://hooks.slack.com/')) {
        return;
    }
    $parts = array_filter([
        $data['Rola'] !== '' ? 'rola: ' . $data['Rola'] : '',
        $data['Zawodników'] !== '' ? 'zawodników: ' . $data['Zawodników'] : '',
        $data['Sekcje'] !== '' ? $data['Sekcje'] : '',
        $data['Skąd o nas wie'] !== '' ? 'skąd: ' . $data['Skąd o nas wie'] : '',
    ]);
    $text = ':soccer: Nowe zgłoszenie z vereino.org: *' . $data['Klub i miejscowość'] . '*'
        . ($parts ? ' (' . implode(', ', $parts) . ')' : '')
        . '. Dane kontaktowe w skrzynce kontakt@vereino.org. Odpowiedz w ciągu 24 h.';
    $context = stream_context_create(['http' => [
        'method' => 'POST',
        'header' => "Content-Type: application/json\r\n",
        'content' => json_encode(['text' => $text], JSON_UNESCAPED_UNICODE),
        'timeout' => 5,
        'ignore_errors' => true,
    ]]);
    if (@file_get_contents($url, false, $context) === false) {
        error_log('vereino form: slack notification failed');
    }
}

/** Instant reply to the person who wrote, when they gave an e-mail. Fixed text only, nothing they typed. */
function confirmation_body(): string {
    $text = "Dzień dobry,\n\n"
        . "dziękujemy za zgłoszenie klubu na vereino.org. Odezwiemy się najpóźniej następnego dnia roboczego, "
        . "żeby umówić 20-minutowy pokaz: online albo przy kawie, jeśli jesteście blisko Krakowa.\n\n"
        . "Możesz też od razu odpowiedzieć na tę wiadomość i napisać, kiedy Ci pasuje.\n\n"
        . "Zanim porozmawiamy: jak wygląda pilotaż i ile kosztuje Vereino, przeczytasz na https://vereino.org/pilotaz/\n\n"
        . "Władysław Kuć\nVereino · https://vereino.org\n\n"
        . "Ta wiadomość jest automatycznym potwierdzeniem zgłoszenia z formularza na vereino.org. "
        . "Jeśli to nie Ty wysłałeś(-aś) zgłoszenie, zignoruj ją.\n";
    return str_replace("\n", "\r\n", $text);
}

/** Instant reply to the coach after a pilot request. Fixed text only, nothing they typed. */
function pilot_confirmation_body(): string {
    $text = "Dzień dobry,\n\n"
        . "dziękujemy za zgłoszenie klubu do pilotażu Vereino. Sprawdzimy zgłoszenie i najpóźniej następnego dnia roboczego "
        . "napiszemy albo zadzwonimy. Po potwierdzeniu zakładamy klub testowy z nazwą, herbem i grupami Waszego klubu "
        . "na przykładowych danych, a na ten adres przychodzi zaproszenie z instrukcją pierwszych kroków.\n\n"
        . "Jak wygląda pilotaż i ile kosztuje Vereino: https://vereino.org/pilotaz/\n\n"
        . "Władysław Kuć\nVereino · https://vereino.org\n\n"
        . "Ta wiadomość jest automatycznym potwierdzeniem zgłoszenia z formularza na vereino.org. "
        . "Jeśli to nie Ty wysłałeś(-aś) zgłoszenie, zignoruj ją albo odpisz, a usuniemy dane.\n";
    return str_replace("\n", "\r\n", $text);
}

/**
 * Pilot request from /pokaz: e-mail to kontakt@ with the ready line for the pilot setup.
 * Nothing is set up automatically: Władek reads the request and pastes the line into Claude himself.
 */
function handle_pilot(): void {
    $data = [
        'Klub' => field('klub', 160),
        'Miejscowość' => field('miejscowosc', 80),
        'Strona klubu' => field('strona', 200),
        'Sekcje i roczniki' => field('sekcje', 300),
        'Pierwsza drużyna' => field('druzyna', 120),
        'Trener' => field('trener', 120),
        'E-mail trenera' => field('email', 120),
        'Telefon' => field('telefon', 30),
        'Strona formularza' => field('zrodlo', 40),
    ];
    $email = filter_var($data['E-mail trenera'], FILTER_VALIDATE_EMAIL) ? $data['E-mail trenera'] : null;
    $noSource = $data['Strona klubu'] === '' && $data['Sekcje i roczniki'] === '';
    if ($data['Klub'] === '' || $data['Miejscowość'] === '' || $noSource || $data['Trener'] === ''
        || $email === null || field('zgoda', 5) !== 'tak') {
        back('/pokaz/?blad=1#zgloszenie');
    }

    $source = $data['Strona klubu'] !== '' ? $data['Strona klubu'] : 'bez strony, sekcje: ' . $data['Sekcje i roczniki'];
    $line = 'pilotaż: ' . $data['Klub'] . ' (' . $data['Miejscowość'] . '), ' . $source
        . ', trener ' . $data['Trener'] . ', ' . $email . ', data urodzenia 01.01.2000'
        . ($data['Pierwsza drużyna'] !== '' ? ', start: ' . $data['Pierwsza drużyna'] : '');
    $body = "Zgłoszenie do pilotażu ze strony vereino.org. Nic nie zostało założone automatycznie.\n\n";
    foreach ($data as $label => $value) {
        $body .= $label . ': ' . ($value === '' ? '-' : $value) . "\n";
    }
    $body .= "Zgoda na założenie klubu testowego i zaproszenie: tak\nCzas: " . date('Y-m-d H:i') . "\n\n"
        . "Jeśli akceptujesz, wklej w Claude:\n\n" . $line . "\n";
    $body = str_replace("\n", "\r\n", $body);

    try {
        if (!is_readable(CONFIG)) {
            throw new RuntimeException('form config missing');
        }
        $cfg = require CONFIG;
        smtp_send($cfg, 'Pilotaż: ' . $data['Klub'], $body, $email);
    } catch (Throwable $e) {
        error_log('vereino form: ' . $e->getMessage());
        back('/pokaz/?blad=2#zgloszenie');
    }

    notify_slack([
        'Klub i miejscowość' => 'PILOTAŻ: ' . $data['Klub'] . ', ' . $data['Miejscowość'],
        'Rola' => '', 'Zawodników' => '', 'Sekcje' => '', 'Skąd o nas wie' => '',
    ]);
    try {
        smtp_send($cfg, 'Zgłoszenie do pilotażu · Vereino', pilot_confirmation_body(), TO, $email, 'Vereino');
    } catch (Throwable $e) {
        error_log('vereino form: confirmation failed: ' . $e->getMessage());
    }
    back('/dziekujemy/?pilotaz=1');
}

function field(string $name, int $max): string {
    $v = isset($_POST[$name]) ? (string) $_POST[$name] : '';
    $v = trim(preg_replace('/[\r\n\t]+/', ' ', $v) ?? '');
    return mb_substr($v, 0, $max);
}

function back(string $path): void {
    header('Location: ' . $path, true, 303);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    back('/kontakt/');
}

// Bots fill every field; people never see this one.
if (field('www', 200) !== '') {
    back('/dziekujemy/');
}
$started = (int) field('t', 20);
if ($started > 0 && time() - $started < MIN_SECONDS) {
    back('/dziekujemy/');
}

if (field('typ', 20) === 'pilotaz') {
    handle_pilot();
}

$data = [
    'Imię' => field('imie', 80),
    'Kontakt' => field('kontakt', 120),
    'Klub i miejscowość' => field('klub', 160),
    'Zawodników' => field('liczba', 20),
    'Sekcje' => field('sekcje', 40),
    'Rola' => field('rola', 20),
    'Skąd o nas wie' => trim(field('skad', 60) . ' ' . field('skad_inne', 120)),
    'Strona formularza' => field('zrodlo', 40),
];
$consent = field('zgoda', 5) === 'tak';

if ($data['Imię'] === '' || $data['Kontakt'] === '' || $data['Klub i miejscowość'] === '' || !$consent) {
    back('/kontakt/?blad=1');
}

$body = "Nowe zgłoszenie ze strony vereino.org\n\n";
foreach ($data as $label => $value) {
    $body .= $label . ': ' . ($value === '' ? '-' : $value) . "\n";
}
$body .= "Zgoda na kontakt: tak\nCzas: " . date('Y-m-d H:i') . "\n";
$body = str_replace("\n", "\r\n", $body);

$replyTo = filter_var($data['Kontakt'], FILTER_VALIDATE_EMAIL) ? $data['Kontakt'] : null;

try {
    if (!is_readable(CONFIG)) {
        throw new RuntimeException('form config missing');
    }
    $cfg = require CONFIG;
    smtp_send($cfg, 'Zgłoszenie: ' . $data['Klub i miejscowość'], $body, $replyTo);
} catch (Throwable $e) {
    // The message never contains the password; it goes to the hosting's PHP error log.
    error_log('vereino form: ' . $e->getMessage());
    back('/kontakt/?blad=2');
}

// The request is safely in the mailbox; what follows only speeds up the answer and never fails the form.
notify_slack($data);
if ($replyTo !== null) {
    try {
        smtp_send($cfg, 'Dziękujemy za zgłoszenie · Vereino', confirmation_body(), TO, $replyTo, 'Vereino');
    } catch (Throwable $e) {
        error_log('vereino form: confirmation failed: ' . $e->getMessage());
    }
}

back('/dziekujemy/');
