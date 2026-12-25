"""Supertonic 3(이 PC 안에서만 실행)으로 한국어 음성을 만든다. 모델 위치: ~/kongdac-tools/models/supertonic-3"""
import json
import re
from pathlib import Path
from unicodedata import normalize

import numpy as np
import onnxruntime as ort

MODEL = Path.home() / "kongdac-tools/models/supertonic-3"


class TTS:
    def __init__(self, threads=4):
        o = ort.SessionOptions()
        o.intra_op_num_threads = threads
        load = lambda n: ort.InferenceSession(str(MODEL / f"onnx/{n}.onnx"), o, providers=["CPUExecutionProvider"])
        self.dp, self.enc, self.est, self.voc = map(load, ["duration_predictor", "text_encoder", "vector_estimator", "vocoder"])
        cfg = json.loads((MODEL / "onnx/tts.json").read_text("utf-8"))
        self.index = json.loads((MODEL / "onnx/unicode_indexer.json").read_text("utf-8"))
        self.rate = cfg["ae"]["sample_rate"]
        self.dim = cfg["ttl"]["latent_dim"] * cfg["ttl"]["chunk_compress_factor"]
        self.chunk = cfg["ae"]["base_chunk_size"] * cfg["ttl"]["chunk_compress_factor"]
        self.styles = {}

    def style(self, voice):
        if voice not in self.styles:
            j = json.loads((MODEL / f"voice_styles/{voice}.json").read_text("utf-8"))
            self.styles[voice] = [np.array(j[k]["data"], np.float32).reshape(j[k]["dims"]) for k in ("style_ttl", "style_dp")]
        return self.styles[voice]

    def say(self, text, voice, speed=0.95, steps=12, seed=0):
        text = re.sub(r"\s+", " ", re.sub("[‘’]", "'", text)).strip()
        if text[-1] not in ".!?":
            text += "."
        ids = np.array([[self.index[ord(c)] for c in "<ko>" + normalize("NFKD", text) + "</ko>"]], np.int64)
        assert (ids >= 0).all(), f"읽을 수 없는 글자: {text}"
        mask = np.ones((1, 1, ids.shape[1]), np.float32)
        ttl, dp = self.style(voice)
        dur = float(self.dp.run(None, {"text_ids": ids, "style_dp": dp, "text_mask": mask})[0].ravel()[0]) / speed
        n = -(-int(dur * self.rate) // self.chunk)
        emb = self.enc.run(None, {"text_ids": ids, "style_ttl": ttl, "text_mask": mask})[0]
        x = np.random.default_rng(seed).standard_normal((1, self.dim, n)).astype(np.float32)
        lm = np.ones((1, 1, n), np.float32)
        for i in range(steps):
            x = self.est.run(None, {"noisy_latent": x, "text_emb": emb, "style_ttl": ttl, "text_mask": mask, "latent_mask": lm,
                                    "current_step": np.array([i], np.float32), "total_step": np.array([steps], np.float32)})[0]
        return self.trim(self.voc.run(None, {"latent": x})[0].ravel()[: int(dur * self.rate)])

    def trim(self, w, pad=0.06):
        """앞뒤 무음을 줄이고 크기를 맞춘다."""
        loud = np.flatnonzero(np.abs(w) > 0.012)
        if len(loud):
            p = int(pad * self.rate)
            w = w[max(0, loud[0] - p): loud[-1] + 2 * p]
        w = w * min(0.9 / max(np.abs(w).max(), 1e-6), 0.09 / max(np.sqrt((w ** 2).mean()), 1e-6))
        f = int(0.01 * self.rate)
        w[:f] *= np.linspace(0, 1, f)
        w[-f:] *= np.linspace(1, 0, f)
        return w.astype(np.float32)
