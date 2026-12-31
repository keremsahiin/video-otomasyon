"""Yerel seslendirme ve kelime zamanlaması.

stdin: {"voice": "M1", "speed": 1.05, "jobs": [{"text": ..., "wav": ..., "synth": true}]}
stdout (son satır): [{"wav": ..., "heard": ..., "words": [[kelime, başlangıç, bitiş], ...]}]
"""
import json
import os
import subprocess
import sys

import numpy as np

req = json.load(sys.stdin)
models = os.environ["OTOMASYON_MODELLER"]

if any(j["synth"] for j in req["jobs"]):
    from supertonic import TTS

    tts = TTS(auto_download=True)
    style = tts.get_voice_style(voice_name=req["voice"])
    for j in req["jobs"]:
        if j["synth"]:
            wav, _ = tts.synthesize(j["text"], voice_style=style, lang="tr", speed=req["speed"])
            # Yarıda kesilirse eksik ses dosyası bitmiş sanılmasın.
            tts.save_audio(wav, j["wav"] + ".part.wav")
            os.replace(j["wav"] + ".part.wav", j["wav"])

from faster_whisper import WhisperModel

model = WhisperModel("small", device="cpu", compute_type="int8", download_root=os.path.join(models, "whisper"))


def read_audio(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], check=True, stdout=subprocess.PIPE).stdout
    return np.frombuffer(raw, dtype=np.float32)


out = []
for j in req["jobs"]:
    segments, _ = model.transcribe(read_audio(j["wav"]), language="tr", word_timestamps=True, beam_size=5, condition_on_previous_text=False)
    words = [w for s in segments for w in (s.words or [])]
    out.append({"wav": j["wav"], "heard": "".join(w.word for w in words).strip(), "words": [[w.word.strip(), w.start, w.end] for w in words]})
print(json.dumps(out, ensure_ascii=False))
