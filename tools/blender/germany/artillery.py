"""germany artillery: see tools/blender/land.py."""
import os
import sys

sys.path.append(os.path.join(os.path.dirname(__file__), '..'))
from land import build  # noqa: E402

build('germany', 'artillery')
