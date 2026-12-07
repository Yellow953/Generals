"""france fighter: see tools/blender/air.py."""
import os
import sys

sys.path.append(os.path.join(os.path.dirname(__file__), '..'))
from air import build  # noqa: E402

build('france', 'fighter')
