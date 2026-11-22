"""Check static ID7 screen geometry and fail-closed UI for new prototype apps."""
import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
APPS = ('dbp_seats', 'dbp_drive_recorder')
COLORS = ('#69C9F0', '#253B8E', '#E33136')

class PrototypeScreenTests(unittest.TestCase):
    def test_layout_and_no_unverified_controls(self):
        for app in APPS:
            with self.subTest(app=app):
                path = ROOT / 'apps' / app / 'renderer/screens.json'
                data = json.loads(path.read_text(encoding='utf-8'))
                self.assertEqual(data['design'], {'w': 2880, 'h': 960})
                self.assertEqual(len(data['screens']), 1)
                screen = data['screens'][0]
                self.assertTrue(screen['entry'])
                self.assertEqual(screen['kind'], 'gpu')
                self.assertEqual(screen['bg'], '#050607')
                components = screen['components']
                self.assertEqual(len({c['name'] for c in components}), len(components))
                self.assertEqual([c['opts']['color'] for c in components if c['name'].startswith('accent')], list(COLORS))
                notice = next(c for c in components if c['name'] == 'notice')['opts']['text']
                expected_notice = 'Keine bestätigten Fahrzeugdaten · nur lesend' if app == 'dbp_seats' else 'No verified vehicle data · Read-only'
                self.assertEqual(notice, expected_notice)
                self.assertTrue(all(c['gpu'] not in ('teleSeg', 'button') for c in components))
                self.assertEqual([c['opts']['text'] for c in components if c['name'].startswith('value')], ['--'] * 3)
                for component in components:
                    self.assertGreaterEqual(component['x'], 0)
                    self.assertGreaterEqual(component['y'], 0)
                    self.assertLessEqual(component['x'] + component['w'], data['design']['w'])
                    self.assertLessEqual(component['y'] + component['h'], data['design']['h'])

if __name__ == '__main__':
    unittest.main()
