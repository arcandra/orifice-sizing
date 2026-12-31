# Copyright (C) 2026 arcandra. SPDX-License-Identifier: GPL-3.0-only
"""Builds index.html from src/. Needs: npm install, pip install -r requirements.txt, and the Liberation Sans fonts.
Set FONT_DIR if the fonts are not in the default Debian/Ubuntu folder."""
import base64, io, os, re
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont

HERE = Path(__file__).resolve().parent
FONTS = Path(os.environ.get('FONT_DIR', '/usr/share/fonts/truetype/liberation'))
read = lambda f: (HERE / 'src' / f).read_text(encoding='utf8')
CHARS = [*range(0x20, 0x250), *range(0x391, 0x3CA), *range(0x2010, 0x2027), *range(0x2080, 0x208A), 0x2264, 0x2265]


def font(style):
    """Subset of Liberation Sans for the PDF, renamed because the original name is reserved by its licence."""
    f = TTFont(FONTS / f'LiberationSans-{style}.ttf')
    o = subset.Options(hinting=False, layout_features=[], name_IDs=['*'], glyph_names=True)
    s = subset.Subsetter(o); s.populate(unicodes=CHARS); s.subset(f)
    for n in f['name'].names:
        if n.nameID in (1, 3, 4, 6, 16):
            n.string = 'SheetSans-' + style if n.nameID in (3, 6) else 'Sheet Sans' + (' ' + style if n.nameID == 4 else '')
    b = io.BytesIO(); f.save(b)
    return base64.b64encode(b.getvalue()).decode()


js = read('engine.js').replace('/*IF97*/null', read('if97.json')) + read('draw.js') + read('pages.js')
js += read('app.js').replace('/*PIPES*/[]', read('pipes.json')).replace('/*FR*/', font('Regular')).replace('/*FB*/', font('Bold'))
js = js.replace("if (typeof module !== 'undefined') module.exports = arcandraEngine;\n", '')
lib = (HERE / 'node_modules/jspdf/dist/jspdf.umd.min.js').read_text(encoding='utf8').replace('</script', '<\\/script')
lib = re.sub(r'//# sourceMappingURL=.*', '', lib)
page = read('page.html').replace('<!--JSPDF-->', '<script>/* jsPDF 4.2.1, MIT licence. See THIRD-PARTY-NOTICES.md */\n' + lib + '\n</script>').replace('/*CODE*/', js)
(HERE / 'index.html').write_text(page, encoding='utf8')
print('index.html', len(page), 'characters')
