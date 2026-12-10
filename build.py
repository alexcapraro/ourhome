#!/usr/bin/env python3
"""Bundle src/ into a single index.html (inline CSS + JS) plus the PWA files.
Usage: python3 build.py            -> writes next to this file (the repo root)
       python3 build.py --out DIR  -> writes into DIR
Only needed if you edit files in src/. No dependencies beyond Python 3."""
import json, pathlib, re, shutil, sys
root = pathlib.Path(__file__).resolve().parent
src = root / 'src'
out = pathlib.Path(sys.argv[sys.argv.index('--out') + 1]).resolve() if '--out' in sys.argv else root
out.mkdir(parents=True, exist_ok=True)
cols = json.loads((src / 'cols.json').read_text())
js = '\n'.join((src / f).read_text() for f in ['core.js', 'domain.js', 'ui.js', 'views1.js', 'views2.js', 'views3.js'])
js = js.replace('/*COLS_JSON*/{}', json.dumps(cols, separators=(',', ':')))
version = re.search(r"APP_VERSION = '([^']+)'", js).group(1)
html = (src / 'index.template.html').read_text()
html = html.replace('/*STYLES*/', (src / 'styles.css').read_text()).replace('/*SCRIPT*/', js.replace('</script', '<\\/script'))
(out / 'index.html').write_text(html)
shutil.copy(src / 'manifest.webmanifest', out / 'manifest.webmanifest')
(out / 'sw.js').write_text((src / 'sw.js').read_text().replace('__VERSION__', version))
print('built', version, len(html), 'bytes ->', out)
