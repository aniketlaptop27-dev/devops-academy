import json, sys
def T(title, subtitle, say): return {'type': 'title', 'title': title, 'subtitle': subtitle, 'say': say}
def B(title, points, say=None): return {'type': 'bullets', 'title': title, 'say': say, 'points': [list(p) for p in points]}
def C(title, lang, code, say, note=None): return {'type': 'code', 'title': title, 'lang': lang, 'code': code.strip('\n'), 'say': say, 'note': note}
def R(points, say): return {'type': 'recap', 'title': 'Recap', 'say': say, 'points': [[p, ''] for p in points]}
def V(course, course_title, lesson, title, slides): return {'course': course, 'courseTitle': course_title, 'lesson': lesson, 'title': title, 'slides': slides}
def save(name, videos):
    import os; json.dump(videos, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'scripts', f'{name}.json'), 'w'), indent=1)
    words = sum(len((s.get('say') or '').split()) + sum(len(p[1].split()) for p in s.get('points', [])) for v in videos for s in v['slides'])
    print(name, len(videos), 'videos,', words, 'words ≈', round(words / 150, 1), 'min')
