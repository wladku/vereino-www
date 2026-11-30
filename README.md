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
| `src/content/blog/` | poradniki w Markdown (tytuł, opis, data w nagłówku) |
| `src/components/Phones.astro` | ekrany telefonu narysowane z etykiet aplikacji; do zastąpienia zrzutami z klubu demo |
| `src/components/ContactForm.astro` | formularz „Umów pokaz”: tylko dane do kontaktu, bez danych dzieci |
| `public/api/zgloszenie.php` | obsługa formularza na hostingu: wysyła e-mail na kontakt@vereino.org, nic nie zapisuje |
| `public/.htaccess` | przekierowanie na https://vereino.org, nagłówki bezpieczeństwa, strona 404 |

Czcionki są w pakiecie strony (`@fontsource`), a nie z serwerów Google, więc strona nie potrzebuje banera ciasteczek.

## Zasada obietnic

Strona mówi „mamy” tylko o tym, co działa w aplikacji na gałęzi `main`. Stan funkcji sprawdzony 2026-11-30. Przed każdą zmianą tekstu o funkcjach sprawdź ją w aplikacji.

## Przed publikacją

Miejsca do uzupełnienia są na stronie zaznaczone na żółto (klasa `todo`):

- [x] skrzynka **kontakt@vereino.org** i przekierowanie **formularz@vereino.org** w cyber_Folks (2026-11-30);
- [ ] test wysyłki formularza po pierwszym wgraniu;
- [ ] link do **kalendarza** z wolnymi terminami (`/kontakt/`), gdy powstanie (na razie usunięty);
- [x] **polityka prywatności**: opublikowana bez przeglądu prawnika (decyzja 2026-11-30); przegląd przy umowie powierzenia z klubami;
- [ ] „Kto za tym stoi”: zdjęcie, nagranie „kim jestem”, zespół po zgodzie osób (tekst bez liczby lat);
- [ ] Facebook w stopce, gdy będzie link (YouTube jest);
- [ ] zrzuty ekranów z klubu demo zamiast rysunków telefonu (opcjonalnie);
- [ ] „dane w Polsce” zamiast „w Unii Europejskiej” dopiero po potwierdzeniu centrum danych i umowy powierzenia z cyber_Folks.

## Wdrożenie

Stan z 2026-11-30: `vereino.org`, `www` i `vereino.pl` wskazują na hosting współdzielony cyber_Folks (`s180.cyber-folks.pl`), który pokazuje ich stronę zastępczą. HTTPS (Let's Encrypt) działa, poczta ma już SPF, DKIM i DMARC. DNS nie trzeba zmieniać. Rekordów `*.staging.vereino.org` (Railway) nie ruszać.

### Raz, w panelu cyber_Folks (DirectAdmin)

1. **Poczta:** skrzynka `kontakt@vereino.org` oraz `formularz@vereino.org` jako przekierowanie na kontakt@ (adres nadawcy formularza).
2. **PHP:** wersja 8.1 lub nowsza dla vereino.org (formularz używa `mb_substr` i `strict_types`).
3. **Konto FTP** z dostępem do `domains/vereino.org/public_html` (albo główne konto hostingu) i FTPS. Hasło zna tylko osoba, która wgrywa.
4. **vereino.pl:** jeśli w panelu jest osobnym folderem `domains/vereino.pl/public_html`, skrypt wgra tam przekierowanie (`FTP_ROOT_PL`). Jeśli jest wskaźnikiem (aliasem) na vereino.org, przekierowuje je już `.htaccess` strony.
5. **Strona zastępcza:** stary `index.html` od cyber_Folks nadpisze się sam; inne jej pliki w `public_html` można usunąć.

### Każde wgranie

```bash
npm run build
npm run deploy -- --dry-run   # lista plików, bez łączenia
npm run deploy                 # wgrywa dist/ przez FTPS
```

Dane FTP w pliku `.env.deploy` (jest w `.gitignore`, opis zmiennych na początku `scripts/deploy.mjs`). Skrypt odmawia wgrania, dopóki na stronach są żółte miejsca do uzupełnienia; `--allow-todo` wymusza wgranie.

### Po pierwszym wgraniu

- Wyślij zgłoszenie z formularza i sprawdź, czy przyszło na kontakt@ (także folder spam).
- Sprawdź przekierowania: `http://vereino.org`, `https://www.vereino.org`, `https://vereino.pl` → `https://vereino.org/`.
- Dodaj stronę w Google Search Console i zgłoś `https://vereino.org/sitemap.xml`.
- Sprawdź podgląd linku w debugerze udostępniania Facebooka (obrazek `og.png`).

CI w GitHub Actions tylko buduje stronę. Automatyczne wgrywanie z GitHub Actions można dodać później (dane FTP jako sekrety repo).

## Licencja

Kod strony: MIT (plik `LICENSE`). Teksty, logo i nazwa „Vereino”: wszelkie prawa zastrzeżone.
