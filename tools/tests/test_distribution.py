"""Offline distribution integrity, safety and tampering regression tests."""
import importlib.util
import io
import json
import tarfile
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('distribution', ROOT / 'tools/build-store-distribution.py')
distribution = importlib.util.module_from_spec(spec)
spec.loader.exec_module(distribution)


class DistributionTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.catalog = {'catalogType': 'informational-not-installable', 'apps': [
            {'id': key, 'installable': False, 'vehicleTested': False} for key in
            ('dbp_live_data', 'dbp_ambient', 'dbp_fault_codes', 'dbp_mhd_plus', 'dbp_navigation')]}
        (self.root / 'catalog.json').write_text(json.dumps(self.catalog))
        (self.root / 'index.html').write_text(''.join(
            '<article data-app-id="' + a['id'] + '"></article>' for a in self.catalog['apps']))
        with tarfile.open(self.root / 'mhd-plus-source.tgz', 'w:gz') as archive:
            for name in ('mgu-app.json', 'src/main.js', 'package/package.json'):
                data = b'{}'
                info = tarfile.TarInfo(name)
                info.size = len(data)
                archive.addfile(info, io.BytesIO(data))
        self.manifest = {'schema': 1, 'installable': False, 'vehicleTested': False,
                         'mhdFlashing': False, 'files': {}}
        self.rehash()

    def rehash(self):
        for key, name in distribution.FILES.items():
            file = self.root / name
            self.manifest['files'][key] = {'path': name, 'bytes': file.stat().st_size,
                                           'sha256': distribution.digest(file)}
        (self.root / 'distribution.json').write_text(json.dumps(self.manifest))

    def test_valid_distribution(self):
        self.assertEqual(distribution.verify(self.root)['schema'], 1)

    def test_six_app_distribution(self):
        self.catalog['apps'].append({'id': 'dbp_service', 'installable': False, 'vehicleTested': False})
        (self.root / 'catalog.json').write_text(json.dumps(self.catalog))
        (self.root / 'index.html').write_text(''.join(
            '<article data-app-id="' + a['id'] + '"></article>' for a in self.catalog['apps']))
        self.rehash()
        self.assertEqual(distribution.verify(self.root)['schema'], 1)

    def test_empty_catalog_rejected(self):
        self.catalog['apps'] = []
        (self.root / 'catalog.json').write_text(json.dumps(self.catalog))
        (self.root / 'index.html').write_text('')
        self.rehash()
        with self.assertRaisesRegex(ValueError, 'readiness'):
            distribution.verify(self.root)

    def test_tampered_file_rejected(self):
        (self.root / 'index.html').write_text('tampered')
        with self.assertRaisesRegex(ValueError, 'checksum'):
            distribution.verify(self.root)

    def test_catalog_html_mismatch_even_with_updated_hash(self):
        (self.root / 'index.html').write_text('<article data-app-id="fake"></article>')
        self.rehash()
        with self.assertRaisesRegex(ValueError, 'identifiers'):
            distribution.verify(self.root)

    def test_flashing_metadata_rejected(self):
        self.manifest['mhdFlashing'] = True
        (self.root / 'distribution.json').write_text(json.dumps(self.manifest))
        with self.assertRaisesRegex(ValueError, 'safety'):
            distribution.verify(self.root)

    def test_missing_source_files_rejected(self):
        with tarfile.open(self.root / 'mhd-plus-source.tgz', 'w:gz') as archive:
            data = b'{}'
            info = tarfile.TarInfo('mgu-app.json')
            info.size = len(data)
            archive.addfile(info, io.BytesIO(data))
        self.rehash()
        with self.assertRaisesRegex(ValueError, 'missing required'):
            distribution.verify(self.root)


if __name__ == '__main__':
    unittest.main()
