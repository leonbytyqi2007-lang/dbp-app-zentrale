import io
import json
import pathlib
import sys
import tarfile
import tempfile
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / "scripts"))
from validate_oap_archive import inspect_archive


class ArchiveTests(unittest.TestCase):
    def make(self, files):
        handle = tempfile.NamedTemporaryFile(suffix=".tgz", delete=False)
        handle.close()
        with tarfile.open(handle.name, "w:gz") as tar:
            for name, content in files.items():
                data = content.encode()
                info = tarfile.TarInfo(name)
                info.size = len(data)
                tar.addfile(info, io.BytesIO(data))
        self.addCleanup(lambda: pathlib.Path(handle.name).unlink(missing_ok=True))
        return handle.name

    def fixture(self):
        return {
            "package.json": json.dumps({"name": "dbp_mhd_plus",
                "main": "javascript/runner.js", "mguHmi": ["ID7"]}),
            "javascript/runner.js": "'use strict';",
            "manifest.json": "{}", "permissions.json": "{}",
            "icon.png": "icon", "npm-shrinkwrap.json": "{}",
            "renderer/screens.json": "{}", "rhmiData/application.json": "{}",
        }

    def test_valid_structure(self):
        self.assertEqual(inspect_archive(self.make(self.fixture())), [])

    def test_missing_entrypoint(self):
        files = self.fixture()
        del files["javascript/runner.js"]
        self.assertTrue(any("entrypoint missing" in x for x in
                            inspect_archive(self.make(files))))

    def test_wrong_app(self):
        files = self.fixture()
        files["package.json"] = '{"name":"other","main":"javascript/runner.js","mguHmi":["ID7"]}'
        self.assertIn("Unexpected app ID", inspect_archive(self.make(files)))

    def test_path_traversal(self):
        files = self.fixture()
        files["../escape"] = "bad"
        self.assertIn("Unsafe archive path", inspect_archive(self.make(files)))


if __name__ == "__main__":
    unittest.main()
