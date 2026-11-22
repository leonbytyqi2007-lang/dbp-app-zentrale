#!/usr/bin/env python3
"""Detect malformed shell and inline Python in the Store build workflow."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WORKFLOW = ROOT / '.github/workflows/noah-bridge-build.yml'


def check(content):
    if chr(92) + 'n          assert ' in content:
        raise ValueError('Literal escaped newline inside Python assertion')
    # Check shell continuation only at the end of an indented command line.
    # Literal backslashes inside embedded source strings are not shell syntax.
    for line in content.splitlines():
        if line.startswith('          ') and line.rstrip().endswith(chr(92) * 2):
            raise ValueError('Double-backslash line continuation in shell script')
    for required in ('python3 tools/build-store-catalog.py',
                     'python3 tools/render-store-preview.py',
                     'python3 tools/build-store-distribution.py',
                     'python3 -m unittest discover'):
        if required not in content:
            raise ValueError('Missing Store pipeline step: ' + required)


if __name__ == '__main__':
    check(WORKFLOW.read_text(encoding='utf-8'))
    print('PASS: Store workflow static checks')
