"""Exercise the frontend's rating and contact rendering with Node.js."""

import shutil
import subprocess
from pathlib import Path

import pytest


def test_frontend_rendering():
    node = shutil.which("node")
    if node is None:
        pytest.skip("Node.js is not available")
    subprocess.run(
        [node, "--test", "tests/frontend.test.cjs"],
        cwd=Path(__file__).resolve().parents[1],
        check=True,
        capture_output=True,
        text=True,
    )
