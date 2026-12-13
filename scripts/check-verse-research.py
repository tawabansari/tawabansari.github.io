#!/usr/bin/env python3
"""Check the deployed research snapshot, assets and installed verse destinations."""
import json
import re
import sys
from pathlib import Path
from urllib.parse import urlsplit


def check(site):
    site = Path(site)
    output = site / 'research/verse-links'
    for name in ('index.html','index.json','status.json','review.json','app.js','style.css','font.woff2'):
        assert (output / name).is_file(), f'Missing public research asset: {name}'
    page = (output / 'index.html').read_text()
    assert 'data-research-mode="public"' in page
    assert 'میز پژوهش محلی' not in page
    data = json.loads((output / 'index.json').read_text())
    status = json.loads((output / 'status.json').read_text())
    assert status['fingerprint'] == data['source_fingerprint']
    assert data['publication'] == 'public' and 'manifest' not in data
    anchors = {}
    for node in data['nodes'].values():
        for url in node['urls'].values():
            target = urlsplit(url)
            if target.path not in anchors:
                text = (site / target.path.strip('/') / 'index.html').read_text()
                anchors[target.path] = set(re.findall(r'\bid=["\x27]([^"\x27]+)',text))
            assert target.fragment in anchors[target.path], f'Missing built verse: {url}'
    for edge in data['edges']:
        assert edge['source'] in data['nodes'] and edge['target'] in data['nodes']
        assert edge['id'] in data['outgoing'][edge['source']]
        assert edge['id'] in data['incoming'][edge['target']]
    assert data['stats']['edges'] == len(data['edges'])
    assert data['stats']['evidence'] == sum(len(e['evidence']) for e in data['edges'])
    print('Public verse research validated:',len(data['edges']),'edges; all installed destinations checked.')


if __name__ == '__main__':
    check(sys.argv[1] if len(sys.argv)>1 else '_site')
