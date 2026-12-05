"""Background worker: synthesise every narration segment that is not cached yet."""
import os, sys, time, json
import soundfile as sf
from kokoro_onnx import Kokoro
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
MODEL = os.environ.get('KOKORO_DIR', '/home/claude/tts')
k = Kokoro(f'{MODEL}/kokoro-v1.0.int8.onnx', f'{MODEL}/voices-v1.0.bin')
idle = 0
while True:
    todo = []
    for sc in load_scripts():
        for (_, _, text) in segments(sc):
            h = seg_hash(text)
            if not os.path.exists(f'{ROOT}/cache/{h}.wav'): todo.append((h, text))
    if not todo:
        idle += 1
        if idle > 40: break          # nothing new for ~20 min → stop
        time.sleep(30); continue
    idle = 0
    h, text = todo[0]
    t = time.time()
    samples, sr = k.create(speech(text), voice=VOICE, speed=SPEED, lang='en-us')
    sf.write(f'{ROOT}/cache/{h}.tmp.wav', samples, sr)
    os.replace(f'{ROOT}/cache/{h}.tmp.wav', f'{ROOT}/cache/{h}.wav')
    with open(f'{ROOT}/synth.log', 'a') as log:
        log.write(f'{time.strftime("%H:%M:%S")} {h} {len(samples)/sr:.1f}s audio in {time.time()-t:.1f}s, {len(todo)-1} left\n')
