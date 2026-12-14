"""Reciprocal links are annotations of authored cross-references, never citations."""
from collections import defaultdict
from html import escape
from pathlib import Path
import re

from .indexer import ref_key

LANGS = ('fa', 'en')


def missing(data):
    primary = {}
    for edge in data['edges']:
        refs = [ev for ev in edge['evidence'] if ev['kind'] == 'cross-reference']
        if not refs:
            continue
        if {ev['language'] for ev in refs} != set(LANGS) or any(
                ev['target_language'] != ev['language'] for ev in refs):
            raise ValueError('Align primary translations for ' + edge['id'])
        primary[edge['id']] = edge
    for key, edge in primary.items():
        if edge['target'] + '>' + edge['source'] in primary:
            continue
        for lang in LANGS:
            if lang not in edge.get('returns', {}):
                yield key, lang


def insert(unit, rows, lang):
    """Only add rows. Leave prose, study lists and existing notes in place."""
    block = '<ul class="verse-returns">\n' + rows + '</ul>'
    panel = re.search(r'<details\b[^>]*data-type="cross-reference".*?</details>', unit, re.S)
    if not panel:
        title = 'ارجاعات متقابل' if lang == 'fa' else 'Cross-references'
        html = (f'<details data-type="cross-reference"><summary>{title}</summary>'
                f'<div class="details-content">{block}</div></details>\n')
        return unit.removesuffix('</section>') + html + '</section>'
    content = panel[0]
    existing = re.search(r'<ul class="verse-returns">.*?</ul>', content, re.S)
    if existing:
        at = existing.end() - len('</ul>')
        addition = rows
    else:
        body = re.search(r'<div class="details-content">', content)
        if not body:
            raise ValueError('Missing details-content')
        first = re.search(r'<ul\b.*?</ul>', content, re.S)
        # Keep verse references together, above related studies.
        at = first.end() if first and ('#ayah-' in first[0]) else body.end()
        title = 'این آیه در تأویل‌های دیگر' if lang == 'fa' else 'This verse in other reflections'
        addition = f'\n<h3>{title}</h3>{block}\n'
    pos = panel.start() + at
    return unit[:pos] + addition + unit[pos:]


def install(root, data, notes):
    """Notes keyed by source>destination, each with fa and en editorial text."""
    grouped = defaultdict(lambda: defaultdict(list))
    for key, lang in missing(data):
        source, target = key.split('>')
        note = notes.get(key, {}).get(lang, '').strip()
        if not note or (lang == 'fa' and re.search('[a-zA-Z]', note)):
            raise ValueError(f'Missing or invalid note for {key} ({lang})')
        node = data['nodes'][source]
        label = node['labels'][lang]
        if lang == 'fa':
            label = label.translate(str.maketrans('0123456789','۰۱۲۳۴۵۶۷۸۹'))
        href = node['urls'][lang]
        row = (f'<li data-return-for="{escape(key)}"><a href="{escape(href)}">'
               f'{escape(label)}</a> — <span>{escape(note)}</span></li>\n')
        url, anchor = data['nodes'][target]['urls'][lang].split('#')
        folder = Path(root) / url.strip('/')
        path = folder / 'units' / (anchor[5:] + '.html')
        if not path.exists():
            path = folder / 'index.html'
        grouped[path][anchor].append((ref_key(source), row, lang))
    writes = {}
    for path, sections in grouped.items():
        original = path.read_text()
        result = original
        for anchor, items in sections.items():
            matches = list(re.finditer(r'<section class="ayah-block" id="' + anchor + r'"[^>]*>.*?</section>', result, re.S))
            if len(matches) != 1:
                raise ValueError(f'Inspect verse structure in {path}#{anchor}')
            m = matches[0]
            rows = ''.join(row for _, row, _ in sorted(items))
            try:
                content = insert(m[0], rows, items[0][2])
            except ValueError as exc:
                raise ValueError(f'{path}#{anchor}: {exc}') from exc
            result = result[:m.start()] + content + result[m.end():]
        writes[path] = (original, result)
    for path, (original, result) in writes.items():
        if path.read_text() != original:
            raise ValueError(f'Concurrent change in {path}')
        path.write_text(result)
    return len(writes)
