"""CI regression checks for previously observed malformed workflow scripts."""
import importlib.util
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('ci_guard', ROOT / 'tools/check-ci-workflow.py')
ci_guard = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ci_guard)


class WorkflowGuardTests(unittest.TestCase):
    def test_checked_in_workflow(self):
        ci_guard.check((ROOT / '.github/workflows/noah-bridge-build.yml').read_text())

    def test_rejects_escaped_python_newline(self):
        with self.assertRaisesRegex(ValueError, 'escaped newline'):
            ci_guard.check(chr(92) + 'n          assert x')

    def test_rejects_double_shell_backslash(self):
        with self.assertRaisesRegex(ValueError, 'Double-backslash'):
            ci_guard.check('          python command ' + chr(92) * 2 + chr(10) + chr(10) + ' next')


if __name__ == '__main__':
    unittest.main()
