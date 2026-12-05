# Video generator

Builds the narrated lesson videos in `public/videos/` — slides with point-by-point reveals, an offline AI voice and English captions. Everything runs locally; no cloud TTS.

**These are AI-generated videos** (rendered slides + synthetic narration). The app labels them that way.

## Pipeline
1. `sc*.py` — one file per course: slides and narration for every lesson. `{text|spoken}` lets captions show `nginx` while the voice says "engine X".
2. `python sc01.py` … writes `scripts/*.json`.
3. `python synth.py` — synthesises every narration segment with [Kokoro](https://github.com/thewh1teagle/kokoro-onnx) (voice `af_heart`) into `cache/` (resumable; skips cached segments). Needs `kokoro-v1.0.int8.onnx` and `voices-v1.0.bin` from the kokoro-onnx GitHub releases in `$KOKORO_DIR`.
4. `python build.py [lesson-slug …]` — renders 1280×720 slides with Playwright (Chromium), assembles audio + frames with FFmpeg (H.264/AAC, faststart), writes `.vtt` captions and a transcript.
5. `python collect.py /path/to/devops-academy` — copies MP4 + VTT to `public/videos/<course>/` and writes `manifest.json`. `npm run setup` (or `db:seed`) then attaches them to lessons and challenge days (`content/challenge/day-videos.json`).

## Requirements
Python 3.10+, `pip install -r requirements.txt`, `playwright install chromium`, FFmpeg on PATH.

Fonts: Geist (SIL Open Font License).
