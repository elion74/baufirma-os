# Geodaten: Quellen und Lizenzen

## Postleitzahlen und Orte (Unternehmensstandorte)

- Datei: `src/shared/geo/plz-de.data.ts` (generiert mit `scripts/build-plz-de.mjs`)
- Quelle: GeoNames Postal Code Dataset, Deutschland – https://download.geonames.org/export/zip/DE.zip
  (abgerufen am 28.11.2026)
- Lizenz: Creative Commons Attribution 4.0 (CC BY 4.0), https://creativecommons.org/licenses/by/4.0/
- Namensnennung: „Postleitzahl-Koordinaten: © GeoNames (www.geonames.org), CC BY 4.0“
- Verarbeitung: nur Postleitzahl, Ortsname, Breite, Länge; Koordinaten je PLZ gemittelt und auf 0,01° gerundet;
  Ortsnamen nur, wenn eindeutig (alle Punkte innerhalb 25 km), Großkunden-PLZ (Firmen/Behörden) ausgefiltert.
- Nutzung: offline, keine externe Abfrage zur Laufzeit. Unbekannte Orte bleiben ohne Koordinate.
  Auf dem Beamer werden Standorte zusätzlich auf 0,1° (~10 km) gerundet.

Neu erzeugen:

```bash
mkdir -p /tmp/geonames && cd /tmp/geonames && curl -O https://download.geonames.org/export/zip/DE.zip
python3 -c "import zipfile; zipfile.ZipFile('DE.zip').extractall('.')"
cd - && node scripts/build-plz-de.mjs /tmp/geonames/DE.txt
```

## NUTS-Regionen (Ausschreibungsorte)

- Datei: `src/shared/geo/nuts-de.ts`
- Quelle: Eurostat GISCO, NUTS 2021, Label-Punkte (`NUTS_LB_2021_4326_LEVL_{1,2,3}`)
- Lizenz: © EuroGeographics für die Verwaltungsgrenzen; Wiederverwendung mit Quellenangabe gemäß
  Eurostat-Copyright-Hinweis.
- TED liefert nur den NUTS-Code des Ausführungsorts; der Kartenpunkt ist daher immer der Regionsmittelpunkt.
