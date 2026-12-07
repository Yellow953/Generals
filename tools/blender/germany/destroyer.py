"""germany destroyer: see tools/blender/sea.py."""
import os
import sys

sys.path.append(os.path.join(os.path.dirname(__file__), '..'))
from sea import build  # noqa: E402

build('germany', 'destroyer')
