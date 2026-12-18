# vereino.org

Strona produktu [Vereino](https://github.com/wladku/Vereino), aplikacji dla małych klubów i akademii. Strona statyczna w [Astro](https://astro.build), po polsku, telefon najpierw.

## Uruchomienie

```bash
npm ci
npm run dev      # podgląd z odświeżaniem: http://localhost:4321
npm run build    # gotowa strona w dist/
node scripts/og.mjs   # odświeża public/og.png (obrazek do udostępniania linku)
```

## Co jest gdzie

| Ścieżka | Co |
|---|---|
| `src/pages/` | strony: główna, `/pilotaz/`, `/bezpieczenstwo-danych/`, `/kontakt/`, `/polityka-prywatnosci/`, `/blog/`, `/dziekujemy/`, 404, mapa strony |
| `src/content/blog/` | poradniki w Markdown (tytuł, opis, data w nagłówku; opcjonalnie `draft`, `updated`, `series`, `episode`, `sources`, `reviewedBy`, opis pól w `src/content.config.ts`) |
| `src/lib/posts.ts` | które wpisy są opublikowane: nie `draft` i data dziś albo wcześniej (dzień w Warszawie w chwili budowania); z niego korzystają blog, strony wpisów, seria, mapa strony, RSS i `llms.txt` |
| `src/pages/blog/seria/postepy-bez-zgadywania.astro` | strona serii: wstęp, opublikowane odcinki, zapis na newsletter |
| `src/pages/blog/rss.xml.ts`, `src/pages/llms.txt.ts` | kanał RSS i `llms.txt` (mapa strony dla asystentów AI), oba budowane z opublikowanych wpisów; stały tekst `llms.txt` zmienia się w tym pliku |
| `src/components/Phones.astro` | ekrany telefonu narysowane z etykiet aplikacji; do zastąpienia zrzutami z klubu demo |
| `src/components/ContactForm.astro` | formularz „Umów pokaz”: tylko dane do kontaktu, bez danych dzieci |
| `public/api/zgloszenie.php` | obsługa formularza na hostingu: wysyła e-mail na kontakt@vereino.org, nic nie zapisuje |
| `src/components/NewsletterForm.astro`, `src/pages/newsletter/` | zapis na newsletter „Postępy bez zgadywania” (stopka bloga, koniec artykułów z `series: "Postępy bez zgadywania"` albo `seria: postepy`) i strony potwierdzenia i wypisu |
| `public/api/newsletter.php` | zapis z podwójnym potwierdzeniem i wypis jednym kliknięciem; lista w `vereino-newsletter/subskrybenci.jsonl` obok `public_html`, poza zasięgiem przeglądarki |
| `public/api/_lib/` | wspólna wysyłka SMTP i treść zgody na newsletter (przeglądarka dostaje 403) |
| `public/.htaccess` | przekierowanie na https://vereino.org, nagłówki bezpieczeństwa, strona 404 |

Czcionki są w pakiecie strony (`@fontsource`), a nie z serwerów Google, więc strona nie potrzebuje banera ciasteczek.

## Zasada obietnic

Strona mówi „mamy” tylko o tym, co działa w aplikacji na gałęzi `main` (moduły Vereino Enterprise: na `main` prywatnego `wladku/vereino-enterprise` i na stagingu z obrazem Enterprise). Stan funkcji sprawdzony 2026-12-18. Przed każdą zmianą tekstu o funkcjach sprawdź ją w aplikacji.

O kodzie piszemy „kod źródłowy dostępny publicznie”, nigdy „otwarty kod” ani „open source”, i bez nazwy licencji, dopóki prawnik nie potwierdzi nowej (decyzja D-063 w repo aplikacji).

## Przed publikacją

Miejsca do uzupełnienia są na stronie zaznaczone na żółto (klasa `todo`):

- [x] skrzynka **kontakt@vereino.org** i przekierowanie **formularz@vereino.org** w cyber_Folks (2026-11-30);
- [x] test wysyłki formularza: zgłoszenie dotarło na kontakt@ (2026-11-30);
- [ ] link do **kalendarza** z wolnymi terminami (`/kontakt/`), gdy powstanie (na razie usunięty);
- [x] **polityka prywatności**: opublikowana bez przeglądu prawnika (decyzja 2026-11-30); przegląd przy umowie powierzenia z klubami;
- [ ] „Kto za tym stoi”: zdjęcie, nagranie „kim jestem”, zespół po zgodzie osób (tekst bez liczby lat);
- [x] Facebook i YouTube w stopce (2026-11-30);
- [ ] zrzuty ekranów z klubu demo zamiast rysunków telefonu (opcjonalnie);
- [ ] „dane w Polsce” zamiast „w Unii Europejskiej” dopiero po potwierdzeniu centrum danych i umowy powierzenia z cyber_Folks.

## Wpisy z datą w przyszłości

Wpis można scalić wcześniej: strona, mapa strony, RSS i `llms.txt` pokażą go dopiero od dnia z pola `date` (dzień w Warszawie w chwili budowania). Publikuje go pierwsze wgranie w ten dzień albo później, więc w dniu odcinka serii (co drugi wtorek) trzeba zbudować i wgrać stronę.

Podgląd, jak strona będzie wyglądać danego dnia: `PUBLISH_NOW=2026-12-15 npm run build` (w PowerShell: `$env:PUBLISH_NOW='2026-12-15'; npm run build`). Tak zbudowanych stron `npm run deploy` nie wgra; przed wgraniem zbuduj jeszcze raz bez tej zmiennej.

## Wdrożenie

Strona działa od 2026-11-30 na hostingu współdzielonym cyber_Folks (`s180.cyber-folks.pl`). HTTPS (Let's Encrypt) działa, poczta ma SPF, DKIM i DMARC. DNS nie trzeba zmieniać. Rekordów `*.staging.vereino.org` (Railway) nie ruszać.

### Ustawienia w panelu cyber_Folks (DirectAdmin)

1. **Poczta:** skrzynka `kontakt@vereino.org` i przekierowanie `formularz@vereino.org` na nią (na nie trafia odpowiedź na zgłoszenie bez e-maila zwrotnego). Zrobione.
   **Formularz wysyła przez SMTP z logowaniem do kontakt@** (`mail.vereino.org:465`, TLS) jako `formularz@`, czyli z innego adresu niż odbiorca. Gmail podłączony do kontakt@ pobiera pocztę co jakiś czas (do około godziny), więc zgłoszenie bywa widoczne z opóźnieniem; od razu widać je w webmailu cyber_Folks. Hasło skrzynki: lokalny `form-config.local.php` (wzór: `deploy/form-config.example.php`, ignorowany przez git), który `npm run deploy` wgrywa jako `vereino-form-config.php` obok `public_html`, poza zasięgiem przeglądarki. Bez tego pliku formularz pokazuje błąd z adresem e-mail. Po zmianie hasła skrzynki popraw plik i wgraj ponownie.
2. **PHP 8.4:** wybrane w panelu, a `public/.htaccess` powtarza tę linię (`AddHandler application/x-httpd-php84 php`), bo wgranie nadpisuje plik panelu. Po zmianie wersji w panelu popraw tę linię.
3. **Konto FTP domeny vereino.org** z FTPS. Zaczyna się w katalogu domeny, więc strona trafia do `public_html`; skrypt znajduje go sam. Hasło zna tylko osoba, która wgrywa.
4. **vereino.pl** to osobna domena, do której konto FTP vereino.org nie sięga. Przekierowanie na `https://vereino.org` ustawia się w panelu (przekierowanie strony, 301) albo wgrywa `deploy/vereino.pl.htaccess` kontem z dostępem do tej domeny (`FTP_ROOT_PL`).

### Każde wgranie

```bash
npm run build
npm run deploy -- --dry-run   # lista plików, bez łączenia
npm run deploy                 # wgrywa dist/ przez FTPS
```

Dane FTP w pliku `.env.deploy` (jest w `.gitignore`, opis zmiennych na początku `scripts/deploy.mjs`). Skrypt odmawia wgrania, dopóki na stronach są żółte miejsca do uzupełnienia; `--allow-todo` wymusza wgranie.

Po wgraniu skrypt zgłasza adresy z mapy strony przez IndexNow (Bing i inne wyszukiwarki; z Binga korzystają ChatGPT i Copilot). Klucz jest jawny z założenia protokołu: plik `public/<klucz>.txt` i stała `INDEXNOW_KEY` w `scripts/deploy.mjs`. Błąd zgłoszenia tylko ostrzega. `--no-indexnow` pomija zgłoszenie.

### Po pierwszym wgraniu

- Wyślij zgłoszenie z formularza i sprawdź, czy przyszło na kontakt@ (także folder spam).
- Sprawdź przekierowania: `http://vereino.org`, `https://www.vereino.org`, `https://vereino.pl` → `https://vereino.org/`.
- Dodaj stronę w Google Search Console i zgłoś `https://vereino.org/sitemap.xml`.
- Sprawdź podgląd linku w debugerze udostępniania Facebooka (obrazek `og.png`).

### Newsletter „Postępy bez zgadywania”

- Lista to dziennik zdarzeń (zapis, potwierdzenie, wypis) w `vereino-newsletter/subskrybenci.jsonl` obok `public_html`. PHP tworzy katalog sam przy pierwszym zapisie. Pobierz plik przez FTP przed wysyłką wydania; aktywni to adresy z potwierdzeniem i bez wypisu. Ten sam plik wczyta później import do CRM (D-062, `crm-import`).
- Każde wydanie wysyłamy ze skrzynki kontakt@ osobno do każdej osoby, z jej linkiem wypisu `https://vereino.org/api/newsletter.php?wypisz=<token>`, i dopiero po „tak” Władka.
- Wzory PDF wrzucamy do `public/wzory/` pod nazwami z listy `WZORY` w `newsletter.php`; e-mail powitalny pokazuje tylko te, które już są.
- Zmiana treści zgody: nowa `wersja` w `public/api/_lib/zgoda-newsletter.json` (formularz i zapis biorą tekst z tego pliku).

CI w GitHub Actions tylko buduje stronę. Automatyczne wgrywanie z GitHub Actions można dodać później (dane FTP jako sekrety repo).

## Licencja

Kod strony: MIT (plik `LICENSE`). Teksty, logo i nazwa „Vereino”: wszelkie prawa zastrzeżone.
