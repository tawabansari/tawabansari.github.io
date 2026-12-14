#!/usr/bin/env python3
"""Build/query/serve the private, local verse citation index (no site build needed)."""
import argparse
import functools
import json
from pathlib import Path
import shutil
import tempfile
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from verse_research.indexer import build, ref_key
from verse_research.live import LiveIndex, source_signature, write_json

ROOT = Path(__file__).resolve().parent.parent
DEFAULT = Path(tempfile.gettempdir()) / 'forqan-verse-research'


def output_directory(value):
    path = Path(value).expanduser().resolve()
    # A hidden link/noindex is not privacy. Never write into the published repo.
    if path == ROOT or path.is_relative_to(ROOT):
        raise ValueError('Research output must be outside the repository and its site output.')
    return path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', default=str(DEFAULT), help='Local output directory outside the repository')
    parser.add_argument('--verse', help='Print incoming/outgoing evidence as JSON, e.g. 3:13 or ۳:۱۳')
    parser.add_argument('--language', choices=['fa', 'en'], help='Filter query evidence language')
    parser.add_argument('--serve', action='store_true', help='Serve the freshly rebuilt research page on localhost')
    parser.add_argument('--port', type=int, default=4072)
    args = parser.parse_args()
    output = output_directory(args.output)
    signature = source_signature(ROOT) if args.serve else None
    data = build(ROOT)
    if args.verse:
        verse = ':'.join(map(str, ref_key(args.verse)))
        if verse not in data['nodes']:
            parser.error('Verse is not installed: ' + verse)
        results = {'verse':verse, 'source_fingerprint':data['source_fingerprint']}
        for direction, key in [('incoming', 'target'), ('outgoing', 'source')]:
            results[direction] = []
            for edge in data['edges']:
                evidence = [e for e in edge['evidence'] if not args.language or e['language'] == args.language]
                if edge[key] == verse and evidence:
                    row = {**edge, 'evidence':evidence}
                    if args.language and 'returns' in row:
                        row['returns'] = {k:v for k,v in row['returns'].items() if k == args.language}
                    results[direction].append(row)
        print(json.dumps(results, ensure_ascii=False, indent=2))
        return
    output.mkdir(parents=True, exist_ok=True)
    write_json(output / 'index.json', data)
    write_json(output / 'review.json', {'stats':data['stats'], 'review':data['review'], 'language_differences':data['language_differences']})
    for name in ['index.html', 'app.js', 'style.css']:
        shutil.copyfile(ROOT / 'scripts/verse_research' / name, output / name)
    shutil.copyfile(ROOT / 'assets/fonts/Vazirmatn-Regular.woff2', output / 'font.woff2')
    print(json.dumps(data['stats'], ensure_ascii=False))
    print('Private research output:', output)
    if args.serve:
        live = LiveIndex(ROOT, output, data, signature)
        class Handler(SimpleHTTPRequestHandler):
            def end_headers(self):
                self.send_header('Cache-Control', 'no-store')
                self.send_header('X-Robots-Tag', 'noindex, nofollow')
                self.send_header('Content-Security-Policy', "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'")
                super().end_headers()

            def do_GET(self):
                if self.headers.get('Host') not in {f'127.0.0.1:{self.server.server_port}', f'localhost:{self.server.server_port}'}:
                    self.send_error(403)
                    return
                if self.path.split('?', 1)[0] == '/status.json':
                    payload = json.dumps(live.status(), ensure_ascii=False).encode()
                    self.send_response(200)
                    self.send_header('Content-Type', 'application/json; charset=utf-8')
                    self.send_header('Content-Length', str(len(payload)))
                    self.end_headers()
                    self.wfile.write(payload)
                    return
                # Only serve generated research artifacts, never arbitrary source files.
                if self.path.split('?', 1)[0] not in {'/', '/index.html', '/index.json', '/review.json', '/app.js', '/style.css', '/font.woff2'}:
                    self.send_error(404)
                    return
                super().do_GET()
        try:
            server = ThreadingHTTPServer(('127.0.0.1', args.port), functools.partial(Handler, directory=str(output)))
        except OSError as exc:
            parser.exit(1, f'Cannot start localhost port {args.port}: {exc}. Try another --port. The generated index is saved.\n')
        live.start()
        print(f'http://127.0.0.1:{args.port}/ (automatic refresh enabled; Ctrl+C to stop)', flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
        finally:
            live.close()
            server.server_close()


if __name__ == '__main__':
    main()
