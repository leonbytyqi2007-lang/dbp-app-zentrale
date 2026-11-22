#!/usr/bin/env python3
"""Bundle the DBPerformance Store preview with a verifiable offline manifest.

This is NOT an MGU installer or compiled OAP. No car or network access.
"""
import argparse
import hashlib
import json
import shutil
import re
import tarfile
from pathlib import Path

FILES = {'catalog': 'catalog.json', 'preview': 'index.html', 'mhdSource': 'mhd-plus-source.tgz'}


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def verify(directory):
    root = Path(directory)
    manifest = json.loads((root / 'distribution.json').read_text(encoding='utf-8'))
    if (manifest.get('schema') != 1 or manifest.get('installable') is not False
            or manifest.get('vehicleTested') is not False or manifest.get('mhdFlashing') is not False):
        raise ValueError('Invalid distribution safety metadata')
    if set(manifest['files']) != set(FILES):
        raise ValueError('Unexpected distribution entries')
    for key, filename in FILES.items():
        info = manifest['files'][key]
        if info['path'] != filename or digest(root / filename) != info['sha256']:
            raise ValueError('Distribution checksum mismatch: ' + key)
        if (root / filename).stat().st_size != info['bytes']:
            raise ValueError('Distribution size mismatch: ' + key)
    catalog = json.loads((root / FILES['catalog']).read_text(encoding='utf-8'))
    if catalog['catalogType'] != 'informational-not-installable':
        raise ValueError('Distribution is not a preview catalog')
    if (not isinstance(catalog.get('apps'), list) or not catalog['apps'] or any(app['installable'] is not False
            or app['vehicleTested'] is not False for app in catalog['apps'])):
        raise ValueError('Unsafe app readiness metadata')
    html = (root / FILES['preview']).read_text(encoding='utf-8')
    ids = re.findall(r'data-app-id="([a-z0-9_]+)"', html)
    catalog_ids = [app['id'] for app in catalog['apps']]
    if ids != catalog_ids or len(set(ids)) != len(ids):
        raise ValueError('HTML app identifiers differ from catalog')
    with tarfile.open(root / FILES['mhdSource'], 'r:gz') as archive:
        names = {item.name for item in archive.getmembers()}
    if not {'mgu-app.json', 'src/main.js', 'package/package.json'} <= names:
        raise ValueError('MHD source archive missing required source files')
    if 'package/javascript/app.js' in names:
        raise ValueError('Unexpected compiled OAP in source distribution')
    return manifest


def build(args):
    output = Path(args.output)
    if output.exists():
        raise ValueError('Refusing to overwrite an existing distribution')
    sources = {'catalog': Path(args.catalog), 'preview': Path(args.html), 'mhdSource': Path(args.source)}
    for source in sources.values():
        if not source.is_file():
            raise ValueError('Missing source file: ' + str(source))
    output.mkdir(parents=True)
    entries = {}
    for key, filename in FILES.items():
        destination = output / filename
        shutil.copyfile(sources[key], destination)
        entries[key] = {'path': filename, 'bytes': destination.stat().st_size, 'sha256': digest(destination)}
    manifest = {'schema': 1, 'name': 'DBPerformance Store ID7 offline preview',
                'installable': False, 'vehicleTested': False, 'mhdFlashing': False,
                'note': 'Source package and HTML preview only; no compiled OAP or installer',
                'files': entries}
    (output / 'distribution.json').write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')
    verify(output)
    print('Verified preview distribution:', output)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--catalog')
    parser.add_argument('--html')
    parser.add_argument('--source')
    parser.add_argument('--output')
    parser.add_argument('--verify')
    args = parser.parse_args()
    if args.verify:
        if any((args.catalog, args.html, args.source, args.output)):
            parser.error('--verify cannot be combined with build arguments')
        verify(args.verify)
        print('PASS: distribution hashes and app safety metadata')
    else:
        if not all((args.catalog, args.html, args.source, args.output)):
            parser.error('Build requires --catalog --html --source --output')
        build(args)


if __name__ == '__main__':
    main()
