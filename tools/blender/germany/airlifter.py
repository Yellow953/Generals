"""germany airlifter (see airlifter.py)."""
import os
import sys

sys.path.append(os.path.join(os.path.dirname(__file__), '..'))
from airlifter import build  # noqa: E402

build('germany')
