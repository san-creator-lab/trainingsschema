# Trainingsschema Sander (PWA)

Een installeerbare, offline-first web-app (PWA) voor je eigen A/B-split trainingsschema.

## Functies
- **Training A & B**: Overzichtelijke oefenkaarten met je gewichten, notities, supersets, weekoverzicht, automatische verhogingsadviezen (*Omhoog: +2,5 kg*) en live PR-detectie tijdens het trainen.
- **Slimme rusttimer**: Start automatisch na het afvinken van een set (2:30 voor compound, 1:30 voor isolatie), met pauzeren, `+30s`, stop, geluidssignaal, trillen en optionele melding — blijft nauwkeurig doorlopen op de achtergrond.
- **Voortgang & PR's**: Interactieve grafieken per oefening (Topgewicht, geschatte 1RM en sessievolume) en een compleet PR-overzicht.
- **Volledig bewerkbaar schema**: Pas oefeningen, sets, rep-ranges, rusttijden, notities, volgorde en je weekindeling aan.
- **Logboek & Back-up**: Al je trainingen op één plek, plus JSON-export en -import zodat je gegevens altijd veilig zijn.

## Lokaal starten op je Mac
```bash
cd trainingsschema
python3 -m http.server 8080
```
Open daarna [http://localhost:8080](http://localhost:8080) in Safari of Chrome.

## Op je iPhone / Android installeren als echte app
Omdat een PWA op iPhone HTTPS nodig heeft om volledig offline te werken, kun je de map `trainingsschema` gratis hosten via bijvoorbeeld **GitHub Pages**, **Netlify Drop** (`app.netlify.com/drop` — sleep de map erin) of **Cloudflare Pages**.

1. Open de HTTPS-link op je **iPhone in Safari**.
2. Tik onderaan op **Deel** (vierkantje met pijltje omhoog).
3. Kies **Zet op beginscherm** → **Voeg toe**.
4. De app staat nu met eigen icoon op je beginscherm en werkt ook zonder internet in de sportschool.
