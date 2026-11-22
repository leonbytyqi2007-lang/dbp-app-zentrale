"""Offline DBPerformance Store catalog and HTML preview regression checks."""
import copy
import importlib.util
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def load(name, file):
    spec = importlib.util.spec_from_file_location(name, ROOT / file)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


catalog_module = load('dbp_catalog', 'tools/build-store-catalog.py')
preview_module = load('dbp_preview', 'tools/render-store-preview.py')


class StoreTests(unittest.TestCase):
    def setUp(self):
        self.catalog = catalog_module.catalog()

    def test_all_registered_apps_are_preview_only(self):
        self.assertEqual(len(self.catalog['apps']), len(json.loads((ROOT / 'mgu-repo.json').read_text())['components']))
        self.assertEqual({a['id'] for a in self.catalog['apps']},
                         {'dbp_live_data', 'dbp_ambient', 'dbp_fault_codes',
                          'dbp_mhd_plus', 'dbp_navigation', 'dbp_service', 'dbp_seats',
              'dbp_drive_recorder'})
        self.assertTrue(all(a['installable'] is False and a['vehicleTested'] is False
                            for a in self.catalog['apps']))

    def test_each_app_has_explicit_readiness_blockers(self):
        for app in self.catalog['apps']:
            with self.subTest(app=app['id']):
                self.assertGreater(len(app['readinessBlockers']), 0)
                self.assertFalse(app['installable'])
        page = preview_module.render(self.catalog)
        self.assertEqual(page.count('What is missing?'), len(self.catalog['apps']))
        self.assertIn('MHD phone protocol', page)

    def test_rejects_missing_readiness_blockers(self):
        modified = copy.deepcopy(self.catalog)
        modified['apps'][0]['readinessBlockers'] = []
        with self.assertRaises(ValueError):
            preview_module.render(modified)

    def test_html_has_unique_searchable_cards(self):
        page = preview_module.render(self.catalog)
        self.assertEqual(page.count('data-app-id='), len(self.catalog['apps']))
        self.assertEqual(page.count('data-search='), len(self.catalog['apps']))
        self.assertIn('id="search"', page)
        self.assertIn('card.hidden = !match', page)
        self.assertIn('Preview only', page)
        self.assertNotIn('Install now', page)

    def test_rejects_installable_or_vehicle_tested_apps(self):
        for field in ('installable', 'vehicleTested'):
            with self.subTest(field=field):
                modified = copy.deepcopy(self.catalog)
                modified['apps'][0][field] = True
                with self.assertRaises(ValueError):
                    preview_module.render(modified)

    def test_rejects_duplicate_ids_and_non_id7(self):
        modified = copy.deepcopy(self.catalog)
        modified['apps'].append(copy.deepcopy(modified['apps'][0]))
        with self.assertRaises(ValueError):
            preview_module.render(modified)
        modified = copy.deepcopy(self.catalog)
        modified['apps'][0]['mguHmi'] = ['ID8']
        with self.assertRaises(ValueError):
            preview_module.render(modified)

    def test_escapes_untrusted_app_text(self):
        modified = copy.deepcopy(self.catalog)
        modified['apps'][0]['name'] = '<script>alert(1)</script>'
        modified['apps'][0]['description'] = '" onmouseover="alert(1)'
        page = preview_module.render(modified)
        self.assertNotIn('<script>alert(1)</script>', page)
        self.assertIn('&lt;script&gt;alert(1)&lt;/script&gt;', page)
        self.assertIn('&quot; onmouseover=&quot;', page)

    def test_cli_generates_valid_json_and_html(self):
        with tempfile.TemporaryDirectory() as directory:
            json_file = Path(directory) / 'catalog.json'
            html_file = Path(directory) / 'index.html'
            subprocess.run([sys.executable, str(ROOT / 'tools/build-store-catalog.py'),
                            '--output', str(json_file)], check=True, capture_output=True)
            parsed = json.loads(json_file.read_text(encoding='utf-8'))
            self.assertEqual(len(parsed['apps']), len(self.catalog['apps']))
            subprocess.run([sys.executable, str(ROOT / 'tools/render-store-preview.py'),
                            '--catalog', str(json_file), '--output', str(html_file)],
                           check=True, capture_output=True)
            self.assertEqual(html_file.read_text(encoding='utf-8').count('data-app-id='), len(self.catalog['apps']))


if __name__ == '__main__':
    unittest.main()
