#!/usr/bin/env python3
"""Build an offline, informational ID7 Store catalog from local manifests.

Never marks an app installable merely because source code or a tgz exists.
No networking, vehicle control, install commands, or external dependencies.
"""
import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def read_json(path):
    return json.loads(path.read_text(encoding='utf-8'))


def catalog():
    repo = read_json(ROOT / 'mgu-repo.json')
    assert repo['schema'] == 1
    apps = []
    seen = set()
    for component in repo['components']:
        assert component['kind'] == 'app'
        app_id = component['id']
        assert app_id not in seen
        seen.add(app_id)
        assert component['path'] == 'apps/' + app_id
        directory = ROOT / component['path']
        assert directory.is_dir()
        package_file = directory / 'package' / 'package.json'
        prototype_file = directory / 'app.json'
        if package_file.is_file():
            manifest = read_json(package_file)
            assert manifest['name'] == app_id
            name = manifest.get('productName', app_id)
            description = manifest.get('store', {}).get('description', manifest.get('description', ''))
            requirements = manifest.get('mguRequires', {})
            hmi = manifest.get('mguHmi', [])
            version = manifest['version']
            kind = 'source-package'
        else:
            assert prototype_file.is_file(), f'No manifest for {app_id}'
            manifest = read_json(prototype_file)
            assert manifest['id'] == app_id
            name = manifest['title']
            description = manifest['description']
            requirements = manifest.get('requires', {})
            hmi = manifest.get('mguHmi', [])
            version = manifest['version']
            kind = 'prototype'
        assert 'ID7' in hmi and isinstance(description, str)
        assert isinstance(requirements, dict)
        # Explicit readiness reasons: a source tree or prototype is not an
        # installable BMW OAP. Never infer readiness from archive existence.
        if app_id == 'dbp_mhd_plus':
            blockers = [
                'Compatible authorized BMW OAP SDK donor and compiled package missing',
                'MHD phone protocol and adapterless connection not validated',
                'Vehicle compatibility and safety tests pending',
            ]
        elif app_id == 'dbp_navigation':
            blockers = [
                'Prototype depends on separately installed upstream integration',
                'No compiled DBPerformance OAP package',
                'Vehicle compatibility tests pending',
            ]
        elif app_id == 'dbp_fault_codes':
            blockers = [
                'Experimental diagnostic prototype; no verified installable OAP',
                'Read-only diagnostic behavior and vehicle tests pending',
            ]
        else:
            blockers = [
                'Installable DBPerformance OAP package not verified',
                'Vehicle compatibility and integration tests pending',
            ]
        apps.append({
            'id': app_id,
            'name': name,
            'version': version,
            'description': description,
            'mguHmi': hmi,
            'requires': requirements,
            'kind': kind,
            'installable': False,
            'vehicleTested': False,
            'status': 'preview-only',
            'readinessBlockers': blockers,
        })
    return {'schema': 1, 'name': 'DBPerformance Store ID7 Preview',
            'catalogType': 'informational-not-installable', 'apps': apps}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--output', required=True)
    args = parser.parse_args()
    output = Path(args.output)
    output.write_text(json.dumps(catalog(), indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    print('Wrote Store catalog:', output)


if __name__ == '__main__':
    main()
