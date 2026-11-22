"""Cross-check offline renderer state names against RHMI host descriptors."""
import json
import unittest
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
class ID7HostContracts(unittest.TestCase):
    def test_host_state_matches_renderer(self):
        for app in ('dbp_seats', 'dbp_drive_recorder'):
            with self.subTest(app=app):
                root = ROOT / 'apps' / app
                renderer = json.loads((root / 'renderer/screens.json').read_text(encoding='utf-8'))
                rhmi = json.loads((root / 'rhmiData/uiDescriptions/ID7/uiDescription.json').read_text(encoding='utf-8'))
                names = [c['name'] for c in rhmi['containers'].values() if c['type'] == 'state']
                self.assertEqual(names, [s['name'] for s in renderer['screens']])
                self.assertEqual(sum(bool(s.get('entry')) for s in renderer['screens']), 1)
                self.assertEqual(rhmi['schemaVersion'], '1.3.0')
                self.assertTrue(any(c['type'] == 'logical' for c in rhmi['containers'].values()))
if __name__ == '__main__':
    unittest.main()
