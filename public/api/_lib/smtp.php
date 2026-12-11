<?php
// Sending e-mail through authenticated SMTP as kontakt@ (the host silently dropped mail sent with PHP's mail()).
// Shared by zgloszenie.php and newsletter.php; the folder's .htaccess keeps browsers out.
// Config keys (vereino-form-config.php next to public_html): host, port, user, password, optional from and
// transport ('ssl' by default; 'tcp' only for a local test server such as Mailpit, never on the hosting).

declare(strict_types=1);

/** Reads one SMTP reply (possibly multi-line) and checks its code. */
function smtp_expect($fp, int $code): void {
    $line = '';
    do {
        $line = fgets($fp, 1024);
        if ($line === false) {
            throw new RuntimeException('SMTP: connection closed while waiting for ' . $code);
        }
    } while (isset($line[3]) && $line[3] === '-');
    if ((int) substr($line, 0, 3) !== $code) {
        throw new RuntimeException('SMTP: expected ' . $code . ', got ' . trim($line));
    }
}

/**
 * Sends one plain-text message to one recipient. $extraHeaders are complete header lines built by the caller
 * from fixed text and validated values only (e.g. List-Unsubscribe).
 */
function smtp_send(array $cfg, string $subject, string $body, ?string $replyTo, string $to = 'kontakt@vereino.org',
    string $fromName = 'Formularz vereino.org', array $extraHeaders = []): void {
    $transport = ($cfg['transport'] ?? 'ssl') === 'tcp' ? 'tcp' : 'ssl';
    $context = stream_context_create(['ssl' => ['verify_peer' => true, 'verify_peer_name' => true]]);
    $fp = stream_socket_client($transport . '://' . $cfg['host'] . ':' . (int) $cfg['port'], $errno, $errstr, 15, STREAM_CLIENT_CONNECT, $context);
    if ($fp === false) {
        throw new RuntimeException('SMTP: cannot connect: ' . $errstr);
    }
    stream_set_timeout($fp, 15);
    $send = static function (string $line, int $code) use ($fp): void {
        fwrite($fp, $line . "\r\n");
        smtp_expect($fp, $code);
    };
    try {
        smtp_expect($fp, 220);
        $send('EHLO vereino.org', 250);
        $send('AUTH LOGIN', 334);
        $send(base64_encode($cfg['user']), 334);
        $send(base64_encode($cfg['password']), 235);
        // A sender other than the recipient: mail from kontakt@ to kontakt@ never showed up in the inbox.
        $from = $cfg['from'] ?? 'formularz@vereino.org';
        $send('MAIL FROM:<' . $from . '>', 250);
        $send('RCPT TO:<' . $to . '>', 250);
        $send('DATA', 354);

        $headers = [
            'Date: ' . date('r'),
            'From: =?UTF-8?B?' . base64_encode($fromName) . '?= <' . $from . '>',
            'To: <' . $to . '>',
            'Subject: =?UTF-8?B?' . base64_encode($subject) . '?=',
            'Message-ID: <' . bin2hex(random_bytes(12)) . '@vereino.org>',
            'MIME-Version: 1.0',
            'Content-Type: text/plain; charset=UTF-8',
            'Content-Transfer-Encoding: base64',
        ];
        if ($replyTo !== null) {
            $headers[] = 'Reply-To: <' . $replyTo . '>';
        }
        foreach ($extraHeaders as $header) {
            $headers[] = str_replace(["\r", "\n"], '', $header);
        }
        // base64 body: no lines starting with a dot, no 8-bit transport needed.
        $message = implode("\r\n", $headers) . "\r\n\r\n" . chunk_split(base64_encode($body), 76, "\r\n");
        fwrite($fp, $message . ".\r\n");
        smtp_expect($fp, 250);
        fwrite($fp, "QUIT\r\n");
    } finally {
        fclose($fp);
    }
}
