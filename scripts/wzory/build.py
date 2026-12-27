# Printable templates (PDF, A4) for the series „Postępy bez zgadywania”.
# Run from the repository root: python scripts/wzory/build.py  -> public/wzory/*.pdf (needs Chrome or Edge).
# Black and white friendly, empty fields only, no children's data.
import os, pathlib, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / 'public' / 'wzory'
FONTS = ROOT / 'node_modules' / '@fontsource'
BROWSERS = [r'C:\Program Files\Google\Chrome\Application\chrome.exe', r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe']

def face(family, weight):
    slug = family.lower()
    return ''.join(
        f"@font-face{{font-family:'{family}';font-weight:{weight};src:url('{(FONTS / slug / 'files' / f'{slug}-{s}-{weight}-normal.woff2').as_uri()}') format('woff2');unicode-range:{r}}}"
        for s, r in (('latin', 'U+0000-00FF,U+2000-206F'), ('latin-ext', 'U+0100-02BA,U+1E00-1E9F')))

CSS = face('Manrope', 800) + face('Roboto', 400) + face('Roboto', 700) + '''
@page { size: A4; margin: 0 }
* { box-sizing: border-box }
body { margin: 0; font: 400 10.5pt/1.4 Roboto, sans-serif; color: #0e1411 }
.page { width: 210mm; height: 297mm; padding: 13mm 15mm 11mm; display: flex; flex-direction: column; page-break-after: always; overflow: hidden }
.page:last-child { page-break-after: auto }
h1 { font: 800 21pt/1.15 Manrope; margin: 0 0 1.5mm; color: #0d6b4e; letter-spacing: -.02em }
.lead { margin: 0 0 5mm }
h2 { font: 800 11.5pt/1.25 Manrope; margin: 5mm 0 2mm }
.row { display: flex; gap: 6mm; margin-bottom: 4mm }
.f { flex: 1; display: flex; align-items: flex-end; gap: 2mm; white-space: nowrap }
.f i { flex: 1; border-bottom: .3mm solid #0e1411; height: 6mm }
table { width: 100%; border-collapse: collapse }
th, td { border: .25mm solid #7b857f; padding: 1.7mm 2mm; text-align: left; vertical-align: middle }
th { font-weight: 700; background: #eef3f0; font-size: 9.5pt }
td.c, th.c { text-align: center; width: 20mm }
.b { display: inline-block; width: 4.2mm; height: 4.2mm; border: .35mm solid #0e1411; border-radius: .7mm; vertical-align: -0.8mm }
.o { margin-right: 6mm; white-space: nowrap } .o .b { margin-right: 1.4mm }
.line { border-bottom: .3mm solid #0e1411; height: 8mm }
.q { margin-top: 4.4mm } .q b { font: 800 11.5pt/1.3 Manrope }
.q p { margin: .6mm 0 0; color: #444e49; font-size: 9.5pt }
.how { margin-top: auto; padding-top: 4mm; font-size: 9pt; line-height: 1.45; color: #2c3531 }
.how ul { margin: 0; padding-left: 4.5mm }
.foot { margin-top: 3mm; border-top: .3mm solid #0d6b4e; padding-top: 2mm; font-size: 8.5pt; display: flex; justify-content: space-between; color: #2c3531 }
'''
BOX = '<span class="b"></span>'
def f(label, w=1): return f'<span class="f" style="flex:{w}">{label}<i></i></span>'
def row(*x): return '<div class="row">' + ''.join(x) + '</div>'
def opts(*x): return ''.join(f'<span class="o">{BOX}{t}</span>' for t in x)
def lines(n): return '<div class="line"></div>' * n
def how(*x): return '<div class="how"><ul>' + ''.join(f'<li>{t}</li>' for t in x) + '</ul></div>'
FOOT = '<div class="foot"><span>Seria „Postępy bez zgadywania”</span><span>vereino.org/blog</span></div>'
def page(title, lead, *body): return f'<section class="page"><h1>{title}</h1><p class="lead">{lead}</p>' + ''.join(body) + FOOT + '</section>'

AREAS = [
    ('Piłka i decyzje', ['prowadzi piłkę i podnosi głowę', 'przyjmuje piłkę tak, żeby od razu grać dalej', 'podaje, gdy kolega jest wolny, a drybluje, gdy ma miejsce']),
    ('Ruch', ['hamuje i zmienia kierunek bez straty piłki', 'używa słabszej nogi do prowadzenia i podań', 'utrzymuje równowagę przy strzale i w kontakcie z rywalem']),
    ('Głowa', ['po stracie piłki od razu próbuje ją odebrać', 'próbuje zwodu albo strzału także po nieudanej próbie', 'słucha zadania i zaczyna grać bez ponaglania']),
    ('Drużyna', ['podaje do wolnego kolegi, a nie zawsze do tego samego', 'woła o piłkę albo podpowiada innym', 'po błędzie kolegi gra dalej i go wspiera']),
]
def p04():
    t = '<table><tr><th style="width:31mm">Obszar</th><th>Co widać na boisku</th><th class="c">jeszcze nie</th><th class="c">ćwiczy</th><th class="c">umie</th></tr>'
    for a, items in AREAS:
        for i, it in enumerate(items):
            t += '<tr>' + (f'<td rowspan="3"><b>{a}</b></td>' if i == 0 else '') + f'<td>{it}</td>' + f'<td class="c">{BOX}</td>' * 3 + '</tr>'
    return page('Karta obserwacji piłkarza, 7–10 lat', 'Zaznacz tylko to, co udało Ci się zobaczyć. Resztę zostaw pustą.',
        row(f('Zawodnik (imię albo numer)', 2), f('Data')), row(f('Grupa'), f('Obserwuje')),
        '<p style="margin:0 0 4mm">Gra: &nbsp; ' + opts('4 na 4', '5 na 5', '6 na 6', 'inna') + '</p>', t + '</table>',
        '<h2>Trzy zdania dla rodzica</h2>', row(f('Już umie:')), row(f('Teraz ćwiczy:')), row(f('W domu może poćwiczyć:')),
        how('Obserwuj w małej grze przez 10 minut, troje albo czworo dzieci na jednym treningu.',
            'Porównuj dziecko z jego poprzednią kartą. Nie sumuj punktów.',
            'Karta zostaje u trenera, a rodzic dostaje trzy zdania.',
            'Podział na obszary: The FA (Four Corner Model) i PZPN (Narodowy Model Gry). Zachowania to nasze przykłady, a nie norma dla wieku.'))

def p12():
    q = [('Co moje dziecko umie dziś, a czego nie umiało na początku?', ''), ('Nad czym teraz pracuje?', 'Jedna albo dwie umiejętności.'),
         ('Po czym poznam, że już to umie?', 'Przykład, który zauważysz sam(a).'), ('Co możemy poćwiczyć w domu, a czego lepiej nie ruszać?', ''),
         ('Jak zachowuje się w grupie i czy zajęcia sprawiają mu radość?', '')]
    b = ''.join(f'<div class="q"><b>{i}. {t}</b>' + (f'<p>{h}</p>' if h else '') + lines(3) + '</div>' for i, (t, h) in enumerate(q, 1))
    return page('Pięć pytań do trenera', 'Umów się na pięć minut rozmowy i zapisz odpowiedzi jeszcze tego samego dnia.',
        row(f('Dziecko (imię)'), f('Zajęcia'), f('Data')), b, '<h2>Co powiem dziecku</h2>', row(f('Udało się:')), row(f('Teraz pracuje nad:')),
        how('Napisz do trenera dzień wcześniej, żeby mógł się przygotować.', 'Pytaj o swoje dziecko, bez porównań z innymi.', 'Wróć do tej kartki za trzy miesiące i zobacz, co się zmieniło.'))

def quest(title, skills):
    t = '<table><tr><th>Czy dziecko…</th><th class="c">jeszcze nie</th><th class="c">czasem</th><th class="c">tak</th><th class="c">nie wiem</th></tr>'
    t += ''.join(f'<tr><td>{s}</td>' + f'<td class="c">{BOX}</td>' * 4 + '</tr>' for s in skills) + '</table>'
    return page(title, 'Wypełnia rodzic. Odpowiedzi pomogą trenerowi dobrze zacząć i dobrać grupę.',
        row(f('Dziecko (imię)', 2), f('Rok urodzenia')),
        '<h2>1. Czy dziecko chodziło już na podobne zajęcia?</h2><p style="margin:0 0 3mm">' + opts('nie', 'tak, do pół roku', 'tak, około roku', 'tak, dłużej') + '</p>', row(f('Ile razy w tygodniu?'), f('Gdzie?', 2)),
        '<h2>2. Co dziecko robi samo?</h2>', t,
        '<h2>3. Czego dziecko nie lubi albo się obawia na zajęciach?</h2>', lines(2),
        '<h2>4. Po co przychodzicie? (można zaznaczyć kilka)</h2><p style="margin:0">' + opts('dla zabawy', 'dla ruchu', 'nauka konkretnej rzeczy', 'starty w zawodach') + '</p>',
        '<h2>5. W które dni dziecko może przychodzić?</h2><p style="margin:0 0 3mm">' + opts('pn', 'wt', 'śr', 'czw', 'pt', 'sob', 'nd') + '</p>', row(f('Stałe zajęcia obok:')),
        '<h2>Co jeszcze trener powinien wiedzieć? (bez informacji o zdrowiu)</h2>', lines(2),
        how('Jeśli jest coś ważnego o zdrowiu dziecka, proszę powiedzieć to trenerowi osobiście przed pierwszymi zajęciami.',
            'Administrator danych (nazwa klubu): ______________________________ &nbsp; Kartkę usuwamy do: ______________'))
def p02():
    return quest('Kwestionariusz przy zapisie: piłka nożna', ['kopie piłkę do celu z kilku kroków?', 'prowadzi piłkę, biegnąc?', 'grało już w meczu z innymi dziećmi?', 'zna podstawowe zasady gry?']) + \
           quest('Kwestionariusz przy zapisie: pływanie', ['wchodzi do wody bez trzymania za rękę?', 'zanurza twarz i wydmuchuje powietrze do wody?', 'leży na plecach bez pomocy?', 'przepływa kawałek basenu bez deski i makaronu?'])

def p05():
    t = '<table><tr><th style="width:9mm"></th>' + ''.join(f'<th>Poziom {i}<br><span style="font-weight:400">nazwa:</span></th>' for i in (1, 2, 3)) + '</tr>'
    t += ''.join(f'<tr style="height:14.5mm"><td><b>{i}</b></td><td></td><td></td><td></td></tr>' for i in range(1, 7))
    t += ''.join('<tr style="height:10.5mm"><td></td>' + f'<td>{lab}</td>' * 3 + '</tr>' for lab in ('Grupa:', 'Dni i godziny:', 'Do przejścia trzeba: ____ z 6'))
    return page('Poziomy i grupy', 'W każdej kolumnie wpiszcie od czterech do sześciu umiejętności, które trener może zobaczyć na zajęciach.',
        row(f('Sekcja'), f('Sezon'), f('Ustalili')), t + '</table>',
        '<h2>Kiedy sprawdzamy</h2>', row(f('Termin 1:'), f('Termin 2:'), f('Termin 3:')),
        '<h2>Co mówimy rodzicowi przy zmianie grupy</h2>', row(f('Dziecko już umie:')), row(f('W nowej grupie poćwiczy:')), row(f('Wracamy do tematu:')),
        how('Pisz tak, żeby dało się to sprawdzić: „leży na plecach przez 10 sekund bez pomocy”.', 'Oceniajcie z dwóch albo trzech zajęć.', 'Przy dziecku, które wyraźnie odstaje, sprawdźcie miesiąc urodzenia.'))

DOCS = {'postepy-p04-karta-obserwacji': ('Karta obserwacji piłkarza, 7–10 lat', p04), 'postepy-p12-pytania-do-trenera': ('Pięć pytań do trenera', p12),
        'postepy-p02-kwestionariusz': ('Kwestionariusz przy zapisie', p02), 'postepy-p05-poziomy-i-grupy': ('Poziomy i grupy', p05)}
browser = next((b for b in BROWSERS if os.path.exists(b)), None) or sys.exit('Chrome or Edge not found')
OUT.mkdir(parents=True, exist_ok=True)
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
    def make(item):
        name, (title, fn) = item
        src = pathlib.Path(tmp) / f'{name}.html'
        src.write_text(f'<!doctype html><html lang="pl"><meta charset="utf-8"><title>{title}</title><style>{CSS}</style><body>{fn()}</body></html>', encoding='utf-8')
        args = [browser, '--headless', '--disable-gpu', '--allow-file-access-from-files', f'--user-data-dir={tmp}/{name}', '--no-pdf-header-footer']
        subprocess.run(args + [f'--print-to-pdf={OUT / (name + ".pdf")}', src.as_uri()], check=True, capture_output=True, timeout=90)
        if '--png' in sys.argv:
            subprocess.run(args + ['--window-size=794,' + str(1123 * fn().count('class="page"')), f'--screenshot={pathlib.Path(sys.argv[-1]) / (name + ".png")}', src.as_uri()], check=True, capture_output=True, timeout=90)
        return name, (OUT / (name + '.pdf')).stat().st_size
    with ThreadPoolExecutor(4) as pool:
        for done in pool.map(make, DOCS.items()):
            print(*done)
