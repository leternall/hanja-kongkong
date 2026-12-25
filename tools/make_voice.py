"""앱이 읽을 문장을 녹음해 voice/ 폴더에 묶는다. 이미 녹음한 문장은 건너뛴다.
  python tools/make_voice.py make                  없는 문장 녹음(두 목소리)
  python tools/make_voice.py pack                  voice/ 만들기
"""
import glob, hashlib, json, os, shutil, subprocess, sys, time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
APP = Path(__file__).resolve().parent.parent
WORK = Path.home() / "kongdac-tools/hanja-voice"
SPEAKER = {"f": "F1", "m": "M1"}
FF = shutil.which("ffmpeg") or glob.glob(os.path.expandvars(r"%LOCALAPPDATA%\Microsoft\WinGet\Packages\Gyan.FFmpeg*\**\ffmpeg.exe"), recursive=True)[0]


def phrases():
    return json.loads(subprocess.run(["node", str(APP / "tools/phrases.mjs")], capture_output=True, check=True).stdout.decode("utf-8"))


def clip(v, text):
    return WORK / v / (hashlib.sha1(text.encode()).hexdigest()[:16] + ".mp3")


def record(t, v, text, seed=0):
    p = clip(v, text)
    p.parent.mkdir(parents=True, exist_ok=True)
    tmp = p.with_suffix(".tmp")
    subprocess.run([FF, "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(t.rate), "-ac", "1", "-i", "-", "-ar", "24000", "-b:a", "48k",
                    "-write_xing", "0", "-id3v2_version", "0", "-map_metadata", "-1", "-f", "mp3", str(tmp)],
                   input=t.say(text, SPEAKER[v], seed=seed, speed=0.75 if len(text) < 8 else 0.95).tobytes(), check=True)
    os.replace(tmp, p)


def make(limit=540):
    """두 목소리의 없는 문장을 녹음한다. limit초가 지나면 멈추고, 다시 실행하면 이어서 한다."""
    from tts import TTS
    todo = [(v, x) for g in phrases().values() for x in g for v in SPEAKER if not clip(v, x).exists()]
    t, end = TTS(), time.time() + limit
    for n, (v, x) in enumerate(todo):
        if time.time() > end:
            return print("남은 문장", len(todo) - n)
        record(t, v, x)
    print("모두 녹음함")


def pack():
    out, groups, index = APP / "voice", phrases(), {}
    out.mkdir(exist_ok=True)
    for v in SPEAKER:
        packs, clips = [], {}
        for n, texts in enumerate(groups.values()):
            data = b""
            for x in texts:
                b = clip(v, x).read_bytes()
                clips[x] = [n, len(data), len(b)]
                data += b
            f = f"{v}{n:02d}-{hashlib.sha1(data).hexdigest()[:8]}.mp3"
            (out / f).write_bytes(data)
            packs.append(f)
        index[v] = {"packs": packs, "clips": clips}
    live = {f for x in index.values() for f in x["packs"]}
    for p in out.glob("*.mp3"):
        if p.name not in live:
            p.unlink()
    (out / "index.json").write_bytes(json.dumps(index, ensure_ascii=False, separators=(",", ":")).encode())
    print({v: len(x["clips"]) for v, x in index.items()}, round(sum(p.stat().st_size for p in out.glob("*")) / 1e6, 1), "MB")


if __name__ == "__main__":
    pack() if sys.argv[1] == "pack" else make()
