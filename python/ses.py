"""Yerel seslendirme ve kelime zamanlaması.

stdin: {"voice": "M1", "jobs": [{"text": ..., "wavs": [...], "synth": true, "speed": 1.05}]}
Bir işin birden çok dosyası varsa cümle o kadar kez okunur; her okuma öncekinden biraz farklı tonlanır.
stdout (son satır): iş başına okumalar: [[{"wav": ..., "heard": ..., "words": [[kelime, başlangıç, bitiş], ...], "pitch": Hz, "range": yarım ses}]]
"""
import json
import os
import subprocess
import sys
import wave

import numpy as np

req = json.load(sys.stdin)
models = os.environ["OTOMASYON_MODELLER"]



def trim(path):
    """Model her cümlenin başına ve sonuna yarım saniyeye yakın sessizlik koyar; kısa bir pay bırakılıp kırpılır."""
    with wave.open(path) as w:
        p, a = w.getparams(), np.frombuffer(w.readframes(w.getnframes()), dtype="<i2")
    loud = np.flatnonzero(np.abs(a) > 327)
    if p.sampwidth != 2 or p.nchannels != 1 or not len(loud):
        return
    a = a[max(0, loud[0] - int(0.05 * p.framerate)):loud[-1] + int(0.12 * p.framerate)].copy()
    n = int(0.01 * p.framerate)
    a[:n] = a[:n] * np.linspace(0, 1, n)
    a[-n:] = a[-n:] * np.linspace(1, 0, n)
    with wave.open(path, "wb") as w:
        w.setparams(p)
        w.writeframes(a.astype("<i2").tobytes())


if any(j["synth"] for j in req["jobs"]):
    from supertonic import TTS

    tts = TTS(auto_download=True)
    style = tts.get_voice_style(voice_name=req["voice"])
    for j in req["jobs"]:
        for file in j["wavs"] if j["synth"] else []:
            wav, _ = tts.synthesize(j["text"], voice_style=style, lang="tr", speed=j["speed"])
            # Yarıda kesilirse eksik ses dosyası bitmiş sanılmasın.
            tts.save_audio(wav, file + ".part.wav")
            trim(file + ".part.wav")
            os.replace(file + ".part.wav", file)

from faster_whisper import WhisperModel

model = WhisperModel("small", device="cpu", compute_type="int8", download_root=os.path.join(models, "whisper"))


def read_audio(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], check=True, stdout=subprocess.PIPE).stdout
    return np.frombuffer(raw, dtype=np.float32)


def melody(x, sr=16000):
    """Konuşmanın ortanca perdesi (Hz) ve perde oynaklığı (yarım ses). Tekdüze okuma düşük, canlı okuma yüksek çıkar."""
    n, tones = int(0.04 * sr), []
    for i in range(0, len(x) - n, int(0.01 * sr)):
        w = x[i : i + n]
        if np.sqrt((w**2).mean()) < 0.02:
            continue
        w = (w - w.mean()) * np.hanning(n)
        a = np.fft.irfft(np.abs(np.fft.rfft(w, 2 * n)) ** 2)[:n]
        lo, hi = int(sr / 320), int(sr / 65)
        k = lo + int(a[lo:hi].argmax())
        if a[k] > 0.4 * a[0]:
            tones.append(12 * np.log2(sr / k / 100))
    return (round(float(100 * 2 ** (np.median(tones) / 12)), 1), round(float(np.std(tones)), 2)) if len(tones) > 10 else (0, 0)


out = []
for j in req["jobs"]:
    reads = []
    for file in j["wavs"]:
        audio = read_audio(file)
        segments, _ = model.transcribe(audio, language="tr", word_timestamps=True, beam_size=5, condition_on_previous_text=False)
        words = [w for s in segments for w in (s.words or [])]
        pitch, spread = melody(audio)
        reads.append({"wav": file, "heard": "".join(w.word for w in words).strip(), "words": [[w.word.strip(), w.start, w.end] for w in words], "pitch": pitch, "range": spread})
    out.append(reads)
print(json.dumps(out, ensure_ascii=False))
