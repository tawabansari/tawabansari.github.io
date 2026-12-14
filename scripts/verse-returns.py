#!/usr/bin/env python3
"""Check coverage or install missing bilingual return notes from reviewed JSON."""
import argparse
import json
from pathlib import Path

from verse_research.indexer import build
from verse_research.returns import install, missing

root = Path(__file__).resolve().parent.parent
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--install', type=Path, help='JSON mapping "source>target" to fa and en notes')
args = parser.parse_args()
data = build(root)
if args.install:
    print('Updated files:', install(root, data, json.loads(args.install.read_text())))
    data = build(root)
gaps = list(missing(data))
for key, lang in gaps:
    print(key, lang)
print('Return links:', data['stats']['return_links'], 'Missing:', len(gaps))
if gaps:
    raise SystemExit(1)
