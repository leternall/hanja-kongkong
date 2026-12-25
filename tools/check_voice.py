"""녹음을 받아써서 원래 문장과 많이 다른 것만 골라 보여 준다. python tools/check_voice.py f [몇 번째/전체]"""
import re, sys
from difflib import SequenceMatcher
from unicodedata import normalize

import numpy as np
from faster_whisper import WhisperModel
from faster_whisper.audio import decode_audio

from make_voice import clip, phrases

v, part = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else "1/1").split("/")
clean = lambda t: normalize("NFD", re.sub(r"[^가-힣0-9]", "", t))
items = [x for g in phrases().values() for x in g][int(part[0]) - 1:: int(part[1])]
m = WhisperModel("small", device="cpu", compute_type="int8", cpu_threads=2, local_files_only=True)
gap, bad = np.zeros(9600, np.float32), 0


def flush(group):
    global bad
    audio = np.concatenate([y for _, w in group for y in (w, gap)])
    heard = " ".join(s.text for s in m.transcribe(audio, language="ko", beam_size=1, condition_on_previous_text=False)[0])
    h = clean(heard)
    for t, w in group:
        c = clean(t)
        score = sum(b.size for b in SequenceMatcher(None, c, h, False).get_matching_blocks() if b.size > 2) / len(c)
        if score < 0.8:
            bad += 1
            print(f"{score:.2f} {len(w) / 16000:.1f}초 | {t} | {heard.strip()}", flush=True)


group, total = [], 0
for t in items:
    w = decode_audio(str(clip(v, t)))
    if group and total + len(w) + 9600 > 27 * 16000:
        flush(group)
        group, total = [], 0
    group.append((t, w))
    total += len(w) + 9600
flush(group)
print(v, "검사", len(items), "의심", bad)
