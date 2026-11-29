#!/usr/bin/env python3
"""Render the in-game voice lines to assets/audio/voice/*.mp3 with Piper (free, offline TTS).

Setup (Python 3.9+; needs ffmpeg on PATH):
  python3 -m venv .venv && .venv/bin/pip install piper-tts
  # voice model (en_GB-cori-medium): download the .onnx and .onnx.json from
  # https://huggingface.co/rhasspy/piper-voices/tree/main/en/en_GB/cori/medium
Usage:
  .venv/bin/python tools/make-voices.py path/to/en_GB-cori-medium.onnx

The game calls say('<line>') and loads assets/audio/voice/<slug>.mp3, where slug is the
lowercased line with non-letters turned into '-'. Keep the LINES keys in sync with say() calls
in src/game.js. Levels: calm = routine, alert = warnings, panic = base under attack.
"""
import os, re, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'audio', 'voice')

# line as used in say() -> (spoken text, level)
LINES = {
    'Our base is under attack': ('Base under attack!', 'panic'),
    'Construction complete': ('Construction complete.', 'calm'),
    'Unit ready': ('Unit ready.', 'calm'),
    'Raptor taking off': ('Raptor taking off.', 'calm'),
    'Airstrike inbound': ('Airstrike inbound!', 'alert'),
    'Paratroopers inbound': ('Paratroopers inbound!', 'alert'),
    'Enemy aircraft detected': ('Enemy aircraft detected!', 'alert'),
    'Enemy forces approaching': ('Enemy forces approaching!', 'alert'),
    'Insufficient funds': ('Insufficient funds.', 'calm'),
    'Welcome back, General': ('Welcome back, General.', 'calm'),
    'Mission accomplished': ('Mission accomplished.', 'calm'),
    'Mission failed': ('Mission failed.', 'calm'),
    'Low power': ('Warning, low power!', 'alert'),
    'Airstrike ready': ('Airstrike ready.', 'calm'),
    'Paradrop ready': ('Paradrop ready.', 'calm'),
}

# Piper: length_scale (<1 = faster), noise_scale, noise_w. Low noise keeps the timbre steady.
# Extra ffmpeg filter adds presence/punch for urgent lines.
LEVELS = {
    'calm': (0.85, 0.5, 0.6, ''),
    'alert': (0.80, 0.5, 0.6, 'equalizer=f=2500:t=q:w=1:g=3,acompressor=threshold=-22dB:ratio=3,'),
    'panic': (0.74, 0.5, 0.6, 'equalizer=f=2500:t=q:w=1:g=5,acompressor=threshold=-24dB:ratio=5,volume=1.4,'),
}
# Radio-comms look: narrow band, compressed, limited.
RADIO = 'highpass=f=350,lowpass=f=3600,acompressor=threshold=-24dB:ratio=6,volume=2.0,alimiter=limit=0.9'


def slug(t):
    return re.sub(r'[^a-z]+', '-', t.lower()).strip('-')


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    model = sys.argv[1]
    os.makedirs(OUT, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        for key, (text, level) in LINES.items():
            ls, ns, nw, extra = LEVELS[level]
            raw = os.path.join(tmp, 'raw.wav')
            subprocess.run(
                [sys.executable, '-m', 'piper', '-m', model, '--length-scale', str(ls),
                 '--noise-scale', str(ns), '--noise-w-scale', str(nw), '-f', raw],
                input=text.encode(), stderr=subprocess.DEVNULL, check=True)
            out = os.path.join(OUT, slug(key) + '.mp3')
            subprocess.run(
                ['ffmpeg', '-loglevel', 'error', '-y', '-i', raw, '-af', extra + RADIO,
                 '-ac', '1', '-ar', '22050', '-b:a', '48k', out], check=True)
            print('wrote', os.path.relpath(out, ROOT))
    # the loading screen preloads every clip listed here
    import json
    with open(os.path.join(OUT, 'manifest.json'), 'w') as f:
        json.dump([slug(k) for k in LINES], f)


if __name__ == '__main__':
    main()
