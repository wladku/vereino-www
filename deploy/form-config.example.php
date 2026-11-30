<?php
// Copy to form-config.local.php in the repo folder (ignored by git), put the kontakt@ mailbox password in it,
// and run npm run deploy: the script uploads it as vereino-form-config.php next to public_html, out of reach
// of the web. Never commit the real file.
return [
    'host' => 'mail.vereino.org',
    'port' => 465,
    'user' => 'kontakt@vereino.org',
    'password' => 'HASLO_DO_SKRZYNKI_KONTAKT',
];
