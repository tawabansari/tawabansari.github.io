#!/usr/bin/env python3
"""Apply/check the approved shared nas box without altering Arabic or translations."""
import argparse, html, json, re, subprocess, unicodedata
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
DATA = json.loads((ROOT / '_data/nas-word-box.json').read_text())
FORMS = {'ناس', 'الناس', 'والناس', 'فالناس', 'بالناس', 'للناس', 'وبالناس', 'وللناس', 'فللناس'}
def normalize(word):
    return ''.join(c for c in word if not unicodedata.category(c).startswith('M')).replace('ـ', '').replace('ٱ', 'ا')
def update(source, lang):
    count = 0
    def replace(match):
        nonlocal count
        tag = match[0]
        word = re.search(r'data-word="([^"]+)"', tag)
        if not word or normalize(html.unescape(word[1])) not in FORMS:
            return tag
        count += 1
        attrs = dict(DATA[lang], **{'data-root-note-position': 'after-root'})
        for key, value in attrs.items():
            tag = re.sub(r' '+re.escape(key)+r'="[^"]*"', '', tag)
            tag = tag[:-1] + ' '+key+'="'+html.escape(value, quote=True)+'">'
        return tag
    return re.sub(r'<button\b[^>]*>', replace, source), count
if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write', action='store_true')
    args = parser.parse_args()
    total = changed = 0
    paths = subprocess.check_output(['git','ls-files','*.html','*.md'], cwd=ROOT, text=True).splitlines()
    for name in paths:
        parts = Path(name).parts
        lang = next((p for p in parts if p in DATA), None)
        if not lang: continue
        path = ROOT / name
        old = path.read_bytes().decode('utf-8'); new, count = update(old, lang); total += count
        if old != new:
            changed += 1
            if args.write: path.write_bytes(new.encode('utf-8'))
            else: print('Needs synchronization:', name)
    print(f'{total} nas boxes; {changed} files '+('updated' if args.write else 'out of sync'))
    raise SystemExit(1 if changed and not args.write else 0)
