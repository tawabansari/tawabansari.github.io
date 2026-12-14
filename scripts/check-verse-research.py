#!/usr/bin/env python3
"""Check the deployed research snapshot, assets and installed verse destinations."""
import html
import json
from collections import Counter
from urllib.parse import urljoin
from verse_research.returns import missing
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
    gaps = list(missing(data))
    assert not gaps, f'Missing bilingual returns: {len(gaps)}. First: {gaps[:8]}'
    expected = Counter()
    actual = Counter()
    primary = set()
    anchors = {}
    for node in data['nodes'].values():
        for url in node['urls'].values():
            target = urlsplit(url)
            if target.path not in anchors:
                text = (site / target.path.strip('/') / 'index.html').read_text()
                for section in re.finditer(r'<section class="ayah-block" id="(ayah-\d+)"[^>]*>(.*?)</section>', text, re.S):
                    origin = target.path + '#' + section[1]
                    for panel in re.findall(r'<details[^>]*data-type="cross-reference".*?</details>', section[2], re.S):
                        def collect(match):
                            hrefs = re.findall(r'<a\b[^>]*href="([^"]+)"', match[2])
                            assert len(hrefs) == 1 and '<span>' in match[2], origin
                            actual[origin, html.unescape(match[1]), hrefs[0]] += 1
                            return ''
                        authored = re.sub(r'<li data-return-for="([^"]+)"[^>]*>(.*?)</li>', collect, panel, flags=re.S)
                        for href in re.findall(r'<a\b[^>]*href="([^"]+)"', authored):
                            url = urlsplit(urljoin(origin, href))
                            primary.add((origin, url.path + '#' + url.fragment))
                anchors[target.path] = set(re.findall(r'\bid=["\x27]([^"\x27]+)',text))
            assert target.fragment in anchors[target.path], f'Missing built verse: {url}'
    for edge in data['edges']:
        assert edge['source'] in data['nodes'] and edge['target'] in data['nodes']
        assert edge['id'] in data['outgoing'][edge['source']]
        assert edge['id'] in data['incoming'][edge['target']]
        for item in edge['evidence']:
            if item['kind'] == 'cross-reference':
                pair = (item['source_url'], item['target_url'])
                assert pair in primary, f'Primary link missing in build: {pair}'
        for item in edge.get('returns', {}).values():
            expected[item['source_url'], edge['id'], item['href']] += 1
    assert actual == expected, (list((expected - actual).keys())[:3], list((actual - expected).keys())[:3])
    assert sum(actual.values()) == data['stats']['return_links']
    print('Verified return links in built panels:', sum(actual.values()))
    assert data['stats']['edges'] == len(data['edges'])
    assert data['stats']['evidence'] == sum(len(e['evidence']) for e in data['edges'])
    print('Public verse research validated:',len(data['edges']),'edges; all installed destinations checked.')


if __name__ == '__main__':
    check(sys.argv[1] if len(sys.argv)>1 else '_site')
