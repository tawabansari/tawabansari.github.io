#!/usr/bin/env python3
"""Publish a read-only verse research snapshot as part of the normal site build."""
import json
import shutil
import sys
from pathlib import Path
from verse_research.indexer import build
from verse_research.live import write_json

ROOT = Path(__file__).resolve().parent.parent
ROUTE = 'research/verse-links'


def publish(site, root=ROOT):
    site, root = Path(site).resolve(), Path(root).resolve()
    if site == root or not (site / 'index.html').is_file():
        raise ValueError('Build Jekyll before publishing verse research.')
    data = build(root)
    # Local integrity manifest is unnecessary in the public downloadable snapshot.
    data.pop('manifest', None)
    data['publication'] = 'public'
    output = site / ROUTE
    output.mkdir(parents=True, exist_ok=True)
    # Compact JSON reduces download size while preserving complete source evidence.
    (output / 'index.json').write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    write_json(output / 'review.json', {'stats':data['stats'], 'review':data['review'], 'language_differences':data['language_differences']})
    write_json(output / 'status.json', {'status':'ready', 'fingerprint':data['source_fingerprint'], 'generated_at':data['generated_at']})
    page = (root / 'scripts/verse_research/index.html').read_text()
    page = page.replace('<html lang="fa" dir="rtl">', '<html lang="fa" dir="rtl" data-research-mode="public">')
    page = page.replace('فرقان · میز پژوهش محلی', 'فرقان · پژوهش آیه‌به‌آیه')
    page = page.replace('<header><div>', '<header><div><p><a href="/fa/">بازگشت به فرقان</a></p>')
    page = page.replace('در حال بررسی اتصال زنده…', 'در حال بررسی آخرین نسخهٔ منتشرشده…')
    page = page.replace('نسخهٔ محلی و مستقل از سایت عمومی. تا وقتی سرور محلی اجراست، تغییر فایل‌های آیات به‌طور خودکار وارد نمایه می‌شود.',
                        'این نمایه با هر انتشار موفق سایت از ارجاع‌های آیات بازسازی می‌شود. صفحهٔ باز نیز نسخهٔ جدید را خودکار دریافت می‌کند.')
    (output / 'index.html').write_text(page, encoding='utf-8')
    for name in ('app.js', 'style.css'):
        shutil.copyfile(root / 'scripts/verse_research' / name, output / name)
    shutil.copyfile(root / 'assets/fonts/Vazirmatn-Regular.woff2', output / 'font.woff2')
    print('Published verse research:', data['stats']['edges'], 'edges;', data['stats']['evidence'], 'evidence records')
    return data


if __name__ == '__main__':
    publish(sys.argv[1] if len(sys.argv)>1 else '_site')
