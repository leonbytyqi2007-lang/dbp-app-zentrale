#!/usr/bin/env python3
"""Create a static, safe offline DBPerformance Store HTML preview from the catalog."""
import argparse
import html
import json
from pathlib import Path


def render(catalog):
    if catalog.get('schema') != 1 or catalog.get('catalogType') != 'informational-not-installable':
        raise ValueError('Only informational Store catalogs are supported')
    apps = catalog['apps']
    if not isinstance(apps, list) or not apps:
        raise ValueError('Empty Store catalog')
    cards = []
    seen = set()
    for app in apps:
        ident = app['id']
        if ident in seen or app['installable'] is not False or app['vehicleTested'] is not False:
            raise ValueError('Duplicate or unsafe Store entry')
        seen.add(ident)
        if 'ID7' not in app['mguHmi']:
            raise ValueError('Unsupported iDrive target')
        esc = lambda value: html.escape(str(value), quote=True)
        requires = ', '.join(f'{k} {v}' for k, v in sorted(app['requires'].items())) or 'None listed'
        cards.append('''<article class="app" data-app-id="{id}">
  <div class="app-icon" aria-hidden="true">DB</div>
  <div class="details"><h2>{name}</h2><p class="version">v{version} · iDrive 7</p>
  <p>{description}</p><p class="requires">Requires: {requires}</p>
  <span class="status">Preview only · Not installable</span></div>
</article>'''.format(id=esc(ident), name=esc(app['name']), version=esc(app['version']),
                     description=esc(app['description']), requires=esc(requires)))
    return '''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>DBPerformance Store · iDrive 7</title>
<style>
:root{color-scheme:dark;font-family:system-ui,-apple-system,Segoe UI,sans-serif;background:#0b1018;color:#f1f5f9}
*{box-sizing:border-box}body{margin:0}.wrap{max-width:1100px;margin:auto;padding:36px 24px 70px}
header{padding:28px 0 36px;border-bottom:1px solid #293445;margin-bottom:32px}
.brand{font-weight:800;letter-spacing:.08em;color:#73b5ff;text-transform:uppercase;font-size:13px}
h1{font-size:clamp(30px,5vw,54px);margin:12px 0}header p{color:#aab9c9;max-width:640px;line-height:1.6}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,430px),1fr));gap:18px}
.app{display:flex;gap:20px;padding:22px;background:#151d2a;border:1px solid #2d3a4b;border-radius:18px}
.app-icon{display:grid;place-items:center;flex:0 0 66px;height:66px;border-radius:16px;
background:linear-gradient(135deg,#174f99,#29265c,#aa2637);font-size:23px;font-weight:900}
h2{margin:0;font-size:20px}.version,.requires{font-size:13px;color:#aab9c9}
.details p{line-height:1.5}.status{display:inline-block;font-size:12px;color:#e3c99b;
border:1px solid #74603b;border-radius:99px;padding:6px 11px}
footer{color:#8b9aac;font-size:13px;margin-top:35px}
</style></head><body><main class="wrap"><header><div class="brand">DBPerformance · iDrive 7</div>
<h1>DBPerformance Store</h1><p>Offline preview of the app catalog. This page does not install apps,
connect to a car, or enable MHD flashing.</p></header><section class="grid" aria-label="Apps">
''' + '\n'.join(cards) + '''</section><footer>Preview only · All apps require further validation.</footer>
</main></body></html>\n'''


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--catalog', required=True)
    parser.add_argument('--output', required=True)
    args = parser.parse_args()
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(render(json.loads(Path(args.catalog).read_text(encoding='utf-8'))), encoding='utf-8')
    print('Rendered offline Store preview:', output)


if __name__ == '__main__':
    main()
