<?php
// Form handler for the shared hosting at cyber_Folks: validates the request and e-mails it to kontakt@vereino.org.
// Nothing is stored on the server. Spam guards: a hidden field people leave empty and a minimum time on the page.

declare(strict_types=1);

const TO = 'kontakt@vereino.org';
// The sender is a real mailbox on this server, also as the envelope sender (-f): the host drops mail sent as
// the hosting's system user or from an address that is only a forwarder.
const FROM = 'kontakt@vereino.org';
const MIN_SECONDS = 4;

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

$data = [
    'Imię' => field('imie', 80),
    'Kontakt' => field('kontakt', 120),
    'Klub i miejscowość' => field('klub', 160),
    'Zawodników' => field('liczba', 20),
    'Sekcje' => field('sekcje', 40),
    'Rola' => field('rola', 20),
    'Źródło' => field('zrodlo', 40),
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

$headers = [
    'From: Formularz vereino.org <' . FROM . '>',
    'Content-Type: text/plain; charset=UTF-8',
];
if (filter_var($data['Kontakt'], FILTER_VALIDATE_EMAIL)) {
    $headers[] = 'Reply-To: ' . $data['Kontakt'];
}

$subject = '=?UTF-8?B?' . base64_encode('Zgłoszenie: ' . $data['Klub i miejscowość']) . '?=';
$sent = mail(TO, $subject, $body, implode("\r\n", $headers), '-f' . FROM);

back($sent ? '/dziekujemy/' : '/kontakt/?blad=2');
