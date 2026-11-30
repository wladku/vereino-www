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

- [ ] skrzynka **kontakt@vereino.org** i adres nadawcy **formularz@vereino.org** w cyber_Folks; test wysyłki formularza;
- [ ] link do **kalendarza** z wolnymi terminami (`/kontakt/`);
- [ ] **polityka prywatności**: data, przegląd prawnika, adres do korespondencji, opis statystyk, jeśli będą;
- [ ] „Kto za tym stoi”: liczba lat w zarządzie klubu, zdjęcie, nagranie „kim jestem”, zespół po zgodzie osób;
- [ ] linki do profili (Facebook, YouTube) w stopce;
- [ ] zrzuty ekranów z klubu demo zamiast rysunków telefonu (opcjonalnie);
- [ ] „dane w Polsce” zamiast „w Unii Europejskiej” dopiero po potwierdzeniu centrum danych i umowy powierzenia z cyber_Folks.

## Wdrożenie

Hosting współdzielony w cyber_Folks (PHP i Apache). Wgrać zawartość `dist/` do katalogu domeny vereino.org. `vereino.pl` i `www` przekierować na `https://vereino.org`. CI w GitHub Actions tylko buduje stronę; automatyczne wgrywanie można dodać później.

## Licencja

Kod strony: MIT (plik `LICENSE`). Teksty, logo i nazwa „Vereino”: wszelkie prawa zastrzeżone.
