"""Copy rendered videos + captions into the app (public/videos) and write manifest.json."""
import json, os, shutil, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
APP = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/devops-academy'
dest = os.path.join(APP, 'public', 'videos')
manifest, missing = [], []
for v in load_scripts():
    src = f'{ROOT}/out/{v["course"]}/{v["lesson"]}'
    if not os.path.exists(src + '.mp4'):
        missing.append(f'{v["course"]}/{v["lesson"]}'); continue
    os.makedirs(f'{dest}/{v["course"]}', exist_ok=True)
    for ext in ('mp4', 'vtt'):
        shutil.copyfile(f'{src}.{ext}', f'{dest}/{v["course"]}/{v["lesson"]}.{ext}')
    meta = json.load(open(src + '.json'))
    manifest.append({'course': v['course'], 'lesson': v['lesson'], 'title': f'Video lesson: {v["title"]}',
                     'url': f'/videos/{v["course"]}/{v["lesson"]}.mp4', 'subtitlesUrl': f'/videos/{v["course"]}/{v["lesson"]}.vtt',
                     'durationSeconds': meta['duration'], 'transcript': meta['transcript']})
json.dump(manifest, open(f'{dest}/manifest.json', 'w'), indent=1)
print(f'{len(manifest)} videos copied, {len(missing)} missing', missing[:5])
