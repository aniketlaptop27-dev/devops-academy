import re, hashlib, json, os
VOICE, SPEED = 'af_heart', 1.0
ROOT = os.environ.get('VIDEO_ROOT', os.path.dirname(os.path.abspath(__file__)))
MARK = re.compile(r'\{([^|{}]+)\|([^{}]+)\}')
def display(t): return MARK.sub(lambda m: m.group(1), t)
def speech(t): return MARK.sub(lambda m: m.group(2), t)
def seg_hash(text): return hashlib.sha1(f'{VOICE}|{SPEED}|{speech(text)}'.encode()).hexdigest()[:16]
def segments(script):
    """Yield (slide_index, reveal_count, text) in playback order."""
    out = []
    for i, s in enumerate(script['slides']):
        if s.get('say'): out.append((i, 0, s['say']))
        for k, p in enumerate(s.get('points', [])):
            if len(p) > 1 and p[1]: out.append((i, k + 1, p[1]))
            elif not s.get('say') and k == 0: pass
    return out
def load_scripts():
    res = []
    for f in sorted(os.listdir(f'{ROOT}/scripts')):
        if f.endswith('.json'):
            res.extend(json.load(open(f'{ROOT}/scripts/{f}')))
    return res
