"""Read-only, source-backed index of explicit verse-to-verse citations."""
import hashlib
import json
import re
from collections import Counter
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit

VERSION = 1
VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr'}
INCLUDE = re.compile(r'{%\s*include_relative\s+([^\s%]+)\s*%}')
NUMBER = re.compile(r'(?<![\w:])([0-9۰-۹٠-٩]{1,3})\s*[:：]\s*([0-9۰-۹٠-٩]{1,3})(?:\s*[–—-]\s*([0-9۰-۹٠-٩]{1,3}))?(?![\w:])')
HOSTS = {'forqan.co', 'www.forqan.co', 'tawabansari.github.io'}


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


class Node:
    def __init__(self, tag='', attrs=(), parent=None, origin=None):
        self.tag, self.attrs, self.parent, self.origin = tag, dict(attrs), parent, origin
        self.children = []

    def has(self, name):
        return name in self.attrs.get('class', '').split()

    def walk(self):
        yield self
        for child in self.children:
            if isinstance(child, Node):
                yield from child.walk()

    def text(self):
        if self.tag in {'script', 'style', 'button', 'nav'}:
            return ''
        return ''.join(c.text() if isinstance(c, Node) else c for c in self.children)

    def clean(self):
        return ' '.join(self.text().split())

    def ancestor(self, predicate):
        node = self
        while node:
            if predicate(node):
                return node
            node = node.parent


class Parser(HTMLParser):
    def __init__(self, source, origins):
        super().__init__(convert_charrefs=True)
        self.root = Node()
        self.stack = [self.root]
        self.origins = origins
        self.feed(source)

    def handle_starttag(self, tag, attrs):
        node = Node(tag, attrs, self.stack[-1], self.origins[self.getpos()[0] - 1])
        self.stack[-1].children.append(node)
        if tag not in VOID:
            self.stack.append(node)

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in VOID:
            self.handle_endtag(tag)

    def handle_endtag(self, tag):
        for i in range(len(self.stack) - 1, 0, -1):
            if self.stack[i].tag == tag:
                self.stack = self.stack[:i]
                break

    def handle_data(self, data):
        self.stack[-1].children.append(data)


def expand(path, root, manifest, chain=()):
    """Only installed include_relative units, never orphan units or built output.

    Preserve a source-file/line mapping through includes. Unsupported Liquid fails
    closed rather than silently producing an incomplete research index.
    """
    path = path.resolve()
    if not path.is_relative_to(root / 'quran-reflection') or path in chain:
        raise ValueError(f'Unsafe or recursive include: {path}')
    raw = path.read_text(encoding='utf-8')
    manifest[str(path.relative_to(root))] = digest(raw)
    lines, origins = [], []
    for number, line in enumerate(raw.splitlines(keepends=True), 1):
        match = INCLUDE.search(line)
        if match:
            # Existing reader includes occupy their own line; reject ambiguity.
            if line[:match.start()].strip() or line[match.end():].strip():
                raise ValueError(f'Inline include requires review: {path}:{number}')
            text, mapping = expand(path.parent / match[1], root, manifest, (*chain, path))
            lines.append(text if text.endswith('\n') else text + '\n')
            origins.extend(mapping)
        else:
            if '{%' in line or '{{' in line:
                raise ValueError(f'Unsupported source template: {path}:{number}')
            lines.append(line if line.endswith('\n') else line + '\n')
            origins.append({'file': str(path.relative_to(root)), 'line': number})
    return ''.join(lines), origins


def ref_key(value):
    return tuple(map(int, value.split(':')))


def build(root):
    root = Path(root).resolve()
    nav_path = root / 'assets/js/quran-navigation-data.js'
    nav_raw = nav_path.read_text()
    chapters = json.loads(nav_raw.split('=', 1)[1].strip().rstrip(';'))
    catalog = {c['number']: c for c in chapters}
    manifest = {str(nav_path.relative_to(root)): digest(nav_raw)}
    nodes, installed, pending, issues = {}, {}, [], []
    returns = []
    counters = Counter()

    def issue(kind, source, lang, origin, text, **extra):
        issues.append(dict(kind=kind, source=source, language=lang, **origin, text=text, **extra))

    for lang in ('fa', 'en'):
        for chapter in chapters:
            path = root / f'quran-reflection/{lang}/{chapter["slug"]}/index.html'
            if not path.exists():
                raise ValueError(f'Missing canonical chapter: {path}')
            raw, mapping = expand(path, root, manifest)
            tree = Parser(raw, mapping).root
            route = '/' + str(path.parent.relative_to(root)) + '/'
            for unit in tree.walk():
                if not unit.has('ayah-block'):
                    continue
                anchor = unit.attrs.get('id', '')
                match = re.fullmatch(r'ayah-(\d+)', anchor)
                if not match or not 1 <= int(match[1]) <= chapter['ayahs']:
                    raise ValueError(f'Invalid verse anchor: {route}#{anchor}')
                source = f'{chapter["number"]}:{int(match[1])}'
                if (lang, source) in installed:
                    raise ValueError(f'Duplicate installed verse: {lang} {source}')
                url = route + '#' + anchor
                installed[(lang, source)] = url
                node = nodes.setdefault(source, dict(id=source, labels={}, urls={}))
                node['labels'][lang] = chapter[lang + 'Name'] + ' ' + source
                node['urls'][lang] = url
                for element in unit.walk():
                    panel = element.ancestor(lambda e: e.attrs.get('data-type') in {'reflection', 'cross-reference'})
                    if not panel or element.ancestor(lambda e: e.tag in {'nav', 'header', 'footer', 'script', 'style', 'button'}):
                        continue
                    kind = panel.attrs['data-type']
                    # A generated return belongs to the primary edge. Never feed
                    # it back into pending citations or the evidence counter.
                    if 'data-return-for' in element.attrs:
                        links = [a for a in element.walk() if a.tag == 'a']
                        notes = [n.clean() for n in element.walk() if n.tag == 'span' and n.clean()]
                        if kind != 'cross-reference' or element.tag != 'li' or len(links) != 1 or len(notes) != 1:
                            raise ValueError(f'Invalid return at {element.origin}')
                        link = links[0]
                        returns.append(dict(primary=element.attrs['data-return-for'], language=lang,
                                            source=source, source_url=url, href=link.attrs.get('href'),
                                            label=link.clean(), context=notes[0], **element.origin))
                        continue
                    if element.ancestor(lambda e: 'data-return-for' in e.attrs):
                        continue
                    if element.tag == 'a' and element.attrs.get('href'):
                        href = element.attrs['href']
                        parsed = urlsplit(urljoin('https://forqan.co' + url, href))
                        if parsed.hostname not in HOSTS:
                            counters['ignored_external_links'] += 1
                            continue
                        if not parsed.path.startswith('/quran-reflection/'):
                            counters['ignored_nonverse_links'] += 1
                            continue
                        block = element.ancestor(lambda e: e.tag in {'p', 'li', 'td', 'blockquote'}) or panel
                        pending.append(dict(source=source, language=lang, kind=kind,
                                            file=element.origin['file'], line=element.origin['line'],
                                            source_url=url, href=href, label=element.clean(),
                                            context=block.clean(), path=parsed.path, fragment=unquote(parsed.fragment)))
                    # Plain numeric citations are review candidates, never inferred edges.
                    if element.tag in {'p', 'li', 'td'}:
                        if any(e is not element and e.tag in {'p', 'li', 'td'} for e in element.walk()):
                            continue
                        def unlinked(e):
                            if e.tag in {'a', 'button', 'script', 'style'} or e.has('arabic-text'):
                                return ''
                            return ''.join(unlinked(c) if isinstance(c, Node) else c for c in e.children)
                        for match in NUMBER.finditer(unlinked(element)):
                            c, v = int(match[1]), int(match[2])
                            if c in catalog and 1 <= v <= catalog[c]['ayahs']:
                                issue('unlinked_numeric_reference', source, lang, element.origin, element.clean(), candidate=match[0])

    edges = {}
    for item in pending:
        match = re.fullmatch(r'/quran-reflection/(fa|en)/(\d{3}-[^/]+)/?(?:index\.html)?', item.pop('path'))
        fragment = item.pop('fragment')
        verse = re.fullmatch(r'ayah-(\d+)', fragment)
        if not match or not verse:
            issue('nonverse_or_malformed_target', item['source'], item['language'], {k:item[k] for k in ('file','line')}, item['context'], href=item['href'])
            continue
        target_lang, slug = match[1], match[2]
        target = f'{int(slug[:3])}:{int(verse[1])}'
        expected = installed.get((target_lang, target))
        actual_path = f'/quran-reflection/{target_lang}/{slug}/'
        if not expected or expected != actual_path + '#' + fragment:
            issue('missing_target', item['source'], item['language'], {k:item[k] for k in ('file','line')}, item['context'], href=item['href'], candidate=target)
            continue
        # A mismatching displayed citation must not silently establish a relation.
        labels = list(NUMBER.finditer(item['label']))
        if labels and any(f'{int(m[1])}:{int(m[2])}' != target or m[3] for m in labels):
            issue('ambiguous_label', item['source'], item['language'], {k:item[k] for k in ('file','line')}, item['context'], href=item['href'], candidate=target)
            continue
        if item['source'] == target:
            counters['self_citations'] += 1
            continue
        item.update(target=target, target_language=target_lang, target_url=expected)
        item['occurrence'] = counters['accepted_occurrences']
        counters['accepted_occurrences'] += 1
        item['id'] = digest(json.dumps(item, ensure_ascii=False, sort_keys=True))[:20]
        edge_id = item['source'] + '>' + target
        edge = edges.setdefault(edge_id, dict(id=edge_id, source=item['source'], target=target, evidence=[]))
        edge['evidence'].append(item)

    for item in returns:
        key, lang = item['primary'], item['language']
        edge = edges.get(key)
        if not edge or edge['target'] != item['source'] or not any(
                ev['kind'] == 'cross-reference' and ev['language'] == lang for ev in edge['evidence']):
            raise ValueError(f'Orphan return {key} at {item["file"]}:{item["line"]}')
        origin = edge['source']
        labels = list(NUMBER.finditer(item['label']))
        if (item['href'] != installed.get((lang, origin)) or len(labels) != 1 or labels[0][3]
                or (int(labels[0][1]), int(labels[0][2])) != ref_key(origin)):
            raise ValueError(f'Incorrect return destination for {key} ({lang})')
        reverse = edges.get(item['source'] + '>' + origin, {})
        if any(ev['kind'] == 'cross-reference' and ev['language'] == lang for ev in reverse.get('evidence', [])):
            raise ValueError(f'Duplicate authored and return reference for {key} ({lang})')
        by_language = edge.setdefault('returns', {})
        if lang in by_language:
            raise ValueError(f'Duplicate return {key} ({lang})')
        by_language[lang] = item
    edge_list = sorted(edges.values(), key=lambda e: (ref_key(e['source']), ref_key(e['target'])))
    incoming, outgoing = {}, {}
    for edge in edge_list:
        incoming.setdefault(edge['target'], []).append(edge['id'])
        outgoing.setdefault(edge['source'], []).append(edge['id'])
    mismatch = [e['id'] for e in edge_list if {v['language'] for v in e['evidence']} != {'fa', 'en'}]
    stats = dict(return_links=len(returns), verses=len(nodes), edges=len(edge_list), evidence=sum(len(e['evidence']) for e in edge_list),
                 review_items=len(issues), language_differences=len(mismatch), **counters)
    # Refuse a mixed snapshot if another editor changed input during indexing.
    for name, checksum in manifest.items():
        if digest((root / name).read_text(encoding='utf-8')) != checksum:
            raise ValueError('Source changed during indexing; rerun: ' + name)
    fingerprint = digest(json.dumps(manifest, sort_keys=True))
    return dict(schema_version=VERSION, generated_at=datetime.now(timezone.utc).isoformat(),
                source_fingerprint=fingerprint, manifest=manifest, stats=stats,
                chapters=chapters, nodes=nodes, edges=edge_list, incoming=incoming, outgoing=outgoing,
                review=issues, language_differences=mismatch,
                scope='Explicit authored verse-to-verse citations; not claims of semantic equivalence.')
