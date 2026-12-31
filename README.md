# Orifice Plate Sizing Sheet

A calculator for flow orifices and restriction orifices in one HTML file. It runs in the browser, needs no installation or internet connection, and keeps your data on your own computer.

![Flow orifice sheet](docs/flow-orifice.png)

## Use it

Download `index.html` and open it in a browser. You can also turn on GitHub Pages for this repository to use it online.

## Features

- **Flow orifice:** ISO 5167-2, or AGA Report No. 3 (API MPMS 14.3).
- **Restriction orifice:** thin or thick plate, with cavitation, flashing, choked flow and downstream velocity checks.
- **Fluids:** liquid, gas or vapour, and steam with built-in IAPWS-IF97 properties.
- **Finds** the bore, the flow, or the pressure, and updates as you type.
- **Drain or vent hole** correction to ISO/TR 15377:2018.
- **Drawing** to the calculated beta ratio, with the text stamped on the tab handle.
- **Pressure curve** along the pipe: upstream, lowest and recovered pressure.
- **Save and open** calculations as `.json` files, with a history in the browser.
- **Print to PDF** on one A4 page with notes and approval boxes.
- SI and US units.

![Restriction orifice sheet](docs/restriction-orifice.png)

## Methods

| Case | Method |
|---|---|
| Flow orifice, ISO | Reader-Harris/Gallagher coefficient and expansibility factor of ISO 5167-2 |
| Flow orifice, AGA | API MPMS 14.3.1 coefficient, with the 2012 or the 1990 Buckingham expansion factor |
| Restriction orifice, thin plate | ISO 5167-2 coefficient and pressure loss. ASME expansion factor, and Cunningham (1951) below a pressure ratio of 0.63 |
| Restriction orifice, thick plate | Gas and steam: nozzle equation with Cd = 0.83932 (Ward-Smith). Liquid: thick-edged orifice (Idelchik) |

The Standards page in the calculator lists the equations and limits.

## Checks

| Test | Compared with |
|---|---|
| `test/test_iso_steam.py` | ISO 5167-2 results from the `fluids` package, steam from the `iapws` package |
| `test/test_hole.py` | A second implementation of the hole correction |
| `test/test_restriction.py` | A second implementation of the restriction orifice equations |

The second implementations test the code, not the methods. The restriction orifice results have not been compared with a published worked example. The coefficients for that part come from secondary sources.

## Not covered

Straight lengths, pipe roughness, plate bending, flange pressure rating, noise, two-phase flow, and multi-hole or multi-stage plates.

## Build

`index.html` is ready to use. To rebuild it from `src/`:

```
npm install
pip install -r requirements.txt
python3 build.py
```

The build needs the Liberation Sans fonts. Set `FONT_DIR` if they are not in `/usr/share/fonts/truetype/liberation`. The tests also need Node.js.

## Names in the code

The program's own functions and objects start with `arcandra`, such as `arcandraEngine` and `arcandraCompute`. Engineering symbols (`D`, `d`, `beta`, `C`) keep their usual names. Do not rename the field names inside saved `.json` files, such as `qmax` or `bore`, because older files would no longer open correctly.

## Disclaimer

This is an engineering aid with no warranty. Check every result against the current edition of the standard before you buy or install a plate. This project is not affiliated with or endorsed by ISO, AGA, API or any other standards body.

## Licence

Copyright (C) 2026 arcandra

This program is free software under the [GNU General Public License, version 3](LICENSE) (SPDX: GPL-3.0-only). You can use, change and share it. If you share a changed version, you must share its source code under the same licence.

The bundled PDF library (MIT) and font (SIL Open Font License 1.1) keep their own licences. See [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
