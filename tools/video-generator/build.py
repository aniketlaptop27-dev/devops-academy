"""Render slides with Playwright, assemble narration + frames into MP4 with ffmpeg, write VTT + transcript."""
import html, json, os, re, subprocess, sys
import numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from playwright.sync_api import sync_playwright

W, H = 1280, 720
PAD, SLIDE_PAD, TAIL = 0.35, 0.45, 1.2
import base64
def _f(n): return 'data:font/woff2;base64,' + base64.b64encode(open(os.path.join(ROOT, 'fonts', n), 'rb').read()).decode()
FONT = None
CSS = f"""
@font-face {{ font-family: G; src: url({_f('Geist-Regular.woff2')}); font-weight: 400 }}
@font-face {{ font-family: G; src: url({_f('Geist-Medium.woff2')}); font-weight: 500 }}
@font-face {{ font-family: G; src: url({_f('Geist-SemiBold.woff2')}); font-weight: 600 }}
@font-face {{ font-family: M; src: url({_f('GeistMono-Regular.woff2')}) }}
* {{ box-sizing: border-box; margin: 0 }}
body {{ width: {W}px; height: {H}px; background: #0b0f14; color: #e6edf3; font-family: G, sans-serif; overflow: hidden; position: relative }}
.glow {{ position: absolute; inset: 0; background: radial-gradient(900px 500px at 85% -10%, rgba(110,168,254,.16), transparent 60%), radial-gradient(700px 400px at -10% 110%, rgba(242,180,90,.08), transparent 60%) }}
.top {{ position: absolute; top: 34px; left: 64px; right: 64px; display: flex; justify-content: space-between; font-size: 17px; color: #8b98a5; letter-spacing: .02em }}
.brand {{ display: flex; gap: 10px; align-items: center; color: #c9d3dd; font-weight: 500 }}
.logo {{ width: 22px; height: 22px; border-radius: 6px; background: #6ea8fe; display: grid; place-items: center; color: #0b0f14; font-size: 14px; font-weight: 600 }}
.main {{ position: absolute; top: 110px; left: 64px; right: 64px; bottom: 90px; display: flex; flex-direction: column }}
h1 {{ font-size: 46px; font-weight: 600; letter-spacing: -.02em; line-height: 1.15; margin-bottom: 34px }}
.title-slide {{ justify-content: center }}
.title-slide h1 {{ font-size: 64px; margin-bottom: 18px; max-width: 1000px }}
.eyebrow {{ font-family: M; color: #f2b45a; font-size: 20px; margin-bottom: 22px }}
.sub {{ font-size: 28px; color: #9aa7b4; max-width: 980px; line-height: 1.35 }}
ul {{ list-style: none; padding: 0; display: flex; flex-direction: column; gap: 22px }}
li {{ display: flex; gap: 20px; align-items: flex-start; font-size: 33px; line-height: 1.3; transition: none }}
li .n {{ flex: none; width: 42px; height: 42px; border-radius: 10px; border: 2px solid #6ea8fe; color: #6ea8fe; font-family: M; font-size: 20px; display: grid; place-items: center; margin-top: 1px }}
li.dim {{ opacity: .5 }}
li.hide {{ opacity: .16 }}
li.cur .n {{ background: #6ea8fe; color: #0b0f14 }}
.recap li .n {{ border-color: #4cc38a; color: #4cc38a }}
pre {{ flex: 0 1 auto; min-height: 0; font-family: M; font-size: 25px; line-height: 1.5; background: #0f141b; border: 1px solid #232c38; border-radius: 14px; padding: 28px 32px; color: #d6dde5; white-space: pre; overflow: hidden }}
.cm {{ color: #64717f }} .kw {{ color: #c792ea }} .st {{ color: #9ece6a }} .pr {{ color: #4cc38a }}
.note {{ margin-top: 18px; font-size: 22px; color: #8b98a5 }}
.bar {{ position: absolute; left: 64px; right: 64px; bottom: 44px; height: 4px; background: #1a222c; border-radius: 4px }}
.bar i {{ display: block; height: 100%; background: #6ea8fe; border-radius: 4px }}
.foot {{ position: absolute; left: 64px; right: 64px; bottom: 16px; display: flex; justify-content: space-between; font-size: 14px; color: #64717f }}
"""

def code_html(code, lang):
    out = []
    for line in code.split('\n'):
        esc = html.escape(line)
        m = re.match(r'^(.*?)(\s#.*|^#.*)$', esc) if lang in ('bash', 'text', 'yaml', 'powershell', 'dockerfile', 'hcl', 'ini', 'python', 'promql') else None
        if lang == 'text': m = None
        body, comment = (m.group(1), m.group(2)) if m and not esc.startswith('#!') else (esc, '')
        body = re.sub(r'(&quot;.*?&quot;|&#x27;.*?&#x27;)', r'<span class="st">\1</span>', body)
        if lang in ('yaml', 'hcl'): body = re.sub(r'^(\s*-?\s*)([\w.\-/]+)(:|\s=)', r'\1<span class="kw">\2</span>\3', body)
        if lang == 'bash': body = re.sub(r'^(\$ )', r'<span class="pr">\1</span>', body)
        out.append(body + (f'<span class="cm">{comment}</span>' if comment else ''))
    return '\n'.join(out)

def slide_html(v, i, reveal, total):
    s = v['slides'][i]
    t = html.escape(display(s['title']))
    if s['type'] == 'title':
        inner = f'<div class="main title-slide"><div class="eyebrow">{html.escape(v["courseTitle"])}</div><h1>{t}</h1><div class="sub">{html.escape(display(s["subtitle"]))}</div></div>'
    elif s['type'] == 'code':
        note = f'<div class="note">{html.escape(s["note"])}</div>' if s.get('note') else ''
        inner = f'<div class="main"><h1>{t}</h1><pre>{code_html(s["code"], s["lang"])}</pre>{note}</div>'
    else:
        recap = s['type'] == 'recap'
        items = []
        for k, p in enumerate(s['points']):
            cls = '' if recap else ('hide' if k + 1 > reveal else ('cur' if k + 1 == reveal else 'dim'))
            mark = '✓' if recap else str(k + 1)
            items.append(f'<li class="{cls}"><span class="n">{mark}</span><span>{html.escape(display(p[0]))}</span></li>')
        inner = f'<div class="main {"recap" if recap else ""}"><h1>{t}</h1><ul>{"".join(items)}</ul></div>'
    pct = (i + 1) / len(v['slides']) * 100
    return f'''<!doctype html><html><head><meta charset="utf-8"><style>{CSS}</style></head><body><div class="glow"></div>
<div class="top"><div class="brand"><span class="logo">∞</span>DevOps Academy</div><div>{html.escape(v["courseTitle"])}</div></div>
{inner}<div class="bar"><i style="width:{pct:.1f}%"></i></div>
<div class="foot"><span>{html.escape(v["title"])}</span><span>AI-generated video · narration by an AI voice</span></div></body></html>'''

def vtt_time(t):
    h, rem = divmod(t, 3600); m, s = divmod(rem, 60)
    return f'{int(h):02d}:{int(m):02d}:{s:06.3f}'

def sentences(text):
    parts = re.split(r'(?<=[.!?])\s+', text.strip())
    return [p for p in parts if p]

def build(v, page, force=False):
    key = f'{v["course"]}__{v["lesson"]}'
    outdir = f'{ROOT}/out/{v["course"]}'
    os.makedirs(outdir, exist_ok=True)
    mp4 = f'{outdir}/{v["lesson"]}.mp4'
    if os.path.exists(mp4) and not force: return 'exists'
    segs = segments(v)
    wavs = [f'{ROOT}/cache/{seg_hash(t)}.wav' for (_, _, t) in segs]
    if not all(os.path.exists(w) for w in wavs): return 'waiting'
    fdir = f'{ROOT}/frames/{key}'; os.makedirs(fdir, exist_ok=True)
    audio, sr = [], 24000
    concat, cues, t = [], [], 0.0
    for n, ((i, reveal, text), w) in enumerate(zip(segs, wavs)):
        data, sr = sf.read(w, dtype='float32')
        nxt = segs[n + 1] if n + 1 < len(segs) else None
        pad = TAIL if nxt is None else (SLIDE_PAD if nxt[0] != i else PAD)
        lead = 0.25 if n == 0 else 0.0
        dur = lead + len(data) / sr + pad
        audio.append(np.zeros(int(lead * sr), dtype='float32')); audio.append(data); audio.append(np.zeros(int(pad * sr), dtype='float32'))
        png = f'{fdir}/{n:03d}.png'
        page.set_content(slide_html(v, i, reveal, len(v['slides'])), wait_until='load')
        page.evaluate('document.fonts.ready')
        # Shrink code or bullet text until it fits inside the slide (long YAML, four bullets…)
        page.evaluate('''() => {
          const main = document.querySelector('.main'); const pre = document.querySelector('pre');
          const over = () => main.scrollHeight > main.clientHeight + 1 || (pre && pre.scrollHeight > pre.clientHeight + 1);
          let size = pre ? 25 : 33;
          while (over() && size > 13) { size--; (pre ? [pre] : document.querySelectorAll('li')).forEach((el) => (el.style.fontSize = size + 'px')) }
          if (pre) pre.style.lineHeight = size < 20 ? '1.4' : '1.5'
        }''')
        page.screenshot(path=png)
        concat.append(f"file '{png}'\nduration {dur:.3f}")
        # captions: split the segment into sentences, timed by length
        st = t + lead; spoken = len(data) / sr
        ss = sentences(display(text)); total = sum(len(s) for s in ss) or 1
        for s in ss:
            d = spoken * len(s) / total
            cues.append((st, st + d, s)); st += d
        t += dur
    concat.append(f"file '{fdir}/{len(segs)-1:03d}.png'")
    open(f'{fdir}/list.txt', 'w').write('\n'.join(concat) + '\n')
    sf.write(f'{fdir}/audio.wav', np.concatenate(audio), sr)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', f'{fdir}/list.txt', '-i', f'{fdir}/audio.wav',
                    '-vf', 'fps=24,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'stillimage', '-crf', '27',
                    '-c:a', 'aac', '-b:a', '64k', '-ac', '1', '-movflags', '+faststart', '-shortest', '-f', 'mp4', mp4 + '.part'], check=True)
    os.replace(mp4 + '.part', mp4)
    with open(f'{outdir}/{v["lesson"]}.vtt', 'w') as f:
        f.write('WEBVTT\n\n')
        for k, (a, b, s) in enumerate(cues, 1): f.write(f'{k}\n{vtt_time(a)} --> {vtt_time(b)}\n{s}\n\n')
    transcript = ' '.join(display(x[2]) for x in segs)
    json.dump({'title': v['title'], 'duration': round(t, 1), 'transcript': transcript}, open(f'{outdir}/{v["lesson"]}.json', 'w'))
    return f'built {t:.0f}s'

if __name__ == '__main__':
    only = sys.argv[1:]
    with sync_playwright() as p:
        b = p.chromium.launch(); page = b.new_page(viewport={'width': W, 'height': H})
        for v in load_scripts():
            if only and v['lesson'] not in only: continue
            r = build(v, page, force=bool(only))
            print(v['course'], v['lesson'], r, flush=True)
        b.close()
