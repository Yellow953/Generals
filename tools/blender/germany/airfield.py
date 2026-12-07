"""germany airfield: see tools/blender/arch.py."""
import os
import sys

sys.path.append(os.path.join(os.path.dirname(__file__), '..'))
from arch import build  # noqa: E402

build('germany', 'airfield')
