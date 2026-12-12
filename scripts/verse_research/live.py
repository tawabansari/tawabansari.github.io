"""Local-only source watcher; publish complete snapshots and keep last good data."""
import hashlib
import json
import os
from pathlib import Path
import threading
import time
from .indexer import build


def write_json(path, data):
    temporary = path.with_suffix('.tmp')
    temporary.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    os.replace(temporary, path)


def source_signature(root):
    paths = [root / 'assets/js/quran-navigation-data.js']
    paths.extend(sorted((root / 'quran-reflection').rglob('*.html')))
    records = []
    for path in paths:
        try:
            stat = path.stat()
            records.append((str(path.relative_to(root)), stat.st_mtime_ns, stat.st_size))
        except FileNotFoundError:
            records.append((str(path.relative_to(root)), None, None))
    return hashlib.sha256(json.dumps(records).encode()).hexdigest()


class LiveIndex:
    def __init__(self, root, output, data, signature, builder=build):
        self.root, self.output, self.builder = Path(root), Path(output), builder
        self.signature = signature
        self.pending = None
        self.lock = threading.Lock()
        self.stop = threading.Event()
        self.thread = None
        self.retry_at = 0
        self.state = dict(status='ready', fingerprint=data['source_fingerprint'], generated_at=data['generated_at'], error=None)

    def status(self):
        with self.lock:
            return dict(self.state)

    def update_state(self, **values):
        with self.lock:
            self.state.update(values)

    def check(self):
        signature = source_signature(self.root)
        if signature == self.signature:
            self.pending = None
            self.update_state(status='ready', error=None)
            return
        if signature != self.pending:
            self.pending = signature
            self.retry_at = 0
            self.update_state(status='waiting', error=None)
            return  # require two stable scans so an editor can finish saving
        if time.monotonic() < self.retry_at:
            return
        self.update_state(status='updating', error=None)
        try:
            data = self.builder(self.root)
            if source_signature(self.root) != signature:
                raise ValueError('Source changed during refresh; waiting for saves to finish.')
            # Data files are replaced atomically; browser never reads half-written JSON.
            write_json(self.output / 'review.json', {'stats':data['stats'], 'review':data['review'], 'language_differences':data['language_differences']})
            write_json(self.output / 'index.json', data)
            self.signature = signature
            self.pending = None
            self.update_state(status='ready', fingerprint=data['source_fingerprint'], generated_at=data['generated_at'], error=None)
        except Exception as exc:
            self.retry_at = time.monotonic() + 10
            self.update_state(status='error', error=str(exc))

    def start(self):
        def watch():
            while not self.stop.wait(2):
                try:
                    self.check()
                except Exception as exc:
                    self.update_state(status='error', error=str(exc))
        self.thread = threading.Thread(target=watch, name='verse-research-watcher', daemon=True)
        self.thread.start()

    def close(self):
        self.stop.set()
        if self.thread:
            self.thread.join(timeout=1)
