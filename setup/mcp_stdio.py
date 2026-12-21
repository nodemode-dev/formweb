#!/usr/bin/env python3
import logging
import subprocess
import sys
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1] / 'backend'
sys.path.insert(0, str(BACKEND))

if __name__ == '__main__':
    logging.basicConfig(stream=sys.stderr, level=logging.WARNING)
    if sys.argv[1:2] == ['--check']:
        raise SystemExit(subprocess.call([sys.executable, str(BACKEND / 'formweb_engine.py'), 'run', 'mcp', '--check']))
    from app import stdio_mcp

    raise SystemExit(stdio_mcp.main())
