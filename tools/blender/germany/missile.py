"""germany missile (see soldier.py)."""
import os
import sys

sys.path.append(os.path.join(os.path.dirname(__file__), '..'))
from soldier import build  # noqa: E402

build('germany', 'missile')
