"""Regression tests for evidence direction, provenance, exclusion and rebuilds."""
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from verse_research.indexer import build
from verse_research.returns import install, missing


class VerseLinksTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name).resolve()
        nav = self.root / 'assets/js/quran-navigation-data.js'
        nav.parent.mkdir(parents=True)
        nav.write_text('window.NAV = ' + json.dumps([dict(number=1, slug='001-test', ayahs=3, faName='نمونه', enName='Test')]) + ';')
        for lang in ('fa', 'en'):
            folder = self.root / f'quran-reflection/{lang}/001-test'
            (folder / 'units').mkdir(parents=True)
            (folder / 'index.html').write_text('<!-- header -->\n{% include_relative units/001.html %}\n<section class="ayah-block" id="ayah-002"></section>\n<section class="ayah-block" id="ayah-003"></section>\n')
            self.unit(lang).write_text(self.content(lang))
            # An unused file must not create an edge.
            (folder / 'units/orphan.html').write_text(self.content(lang).replace('ayah-002','ayah-003'))

    def unit(self, lang='fa'):
        return self.root / f'quran-reflection/{lang}/001-test/units/001.html'

    def content(self, lang):
        url = f'/quran-reflection/{lang}/001-test/#ayah-002'
        return f'''<section class="ayah-block" id="ayah-001">
<p class="farsi-verse"><a href="{url}">translation link excluded</a></p>
<details data-type="reflection"><p>Evidence <a href="{url}">Test 1:2</a> remains.</p>
<p><a href="/fa/quran-terminology/test/">Concept</a><a href="https://example.com/quran-reflection/fa/001-test/#ayah-003">external</a></p>
<nav><a href="#ayah-003">navigation</a></nav>
</details><details data-type="cross-reference"><ul><li><a href="{url}">۱:۲</a> comparison</li></ul></details></section>'''

    def test_edges_direction_grouping_and_origins(self):
        data = build(self.root)
        self.assertEqual(len(data['edges']), 1)
        edge = data['edges'][0]
        self.assertEqual(edge['id'], '1:1>1:2')
        self.assertEqual(len(edge['evidence']), 4)
        self.assertEqual(data['incoming']['1:2'], ['1:1>1:2'])
        self.assertNotIn('1:2', data['outgoing'])
        witness = edge['evidence'][0]
        self.assertEqual(witness['line'], 3)
        self.assertTrue(witness['file'].endswith('units/001.html'))
        self.assertEqual(witness['context'], 'Evidence Test 1:2 remains.')
        self.assertEqual(data['language_differences'], [])

    def test_bad_links_plain_ranges_and_self_are_not_edges(self):
        for lang in ('fa', 'en'):
            self.unit(lang).write_text('''<section class="ayah-block" id="ayah-001"><details data-type="reflection">
<p><a href="#ayah-001">self 1:1</a></p>
<p><a href="#ayah-999">missing</a></p>
<p><a href="#ayah-002">1:3</a></p>
<p><a href="#ayah-003">1:2–3</a></p>
<p><a href="/quran-reflection/fa/001-wrong/#ayah-002">1:2</a></p>
<p>Unlinked ۱:۲ and 1:2–3 remain review only.</p>
</details></section>''')
        data = build(self.root)
        self.assertEqual(data['edges'], [])
        self.assertEqual(data['stats']['self_citations'], 2)
        kinds = {i['kind'] for i in data['review']}
        self.assertEqual(kinds, {'missing_target','ambiguous_label','unlinked_numeric_reference'})

    def test_relative_absolute_and_language_difference(self):
        self.unit().write_text(self.content('fa').replace('/quran-reflection/fa/001-test/#ayah-002','https://forqan.co/quran-reflection/en/001-test/#ayah-003'))
        # Remove labels so they do not deliberately mismatch the changed URL.
        self.unit().write_text(self.unit().read_text().replace('Test 1:2','See verse').replace('۱:۲','See verse'))
        data = build(self.root)
        self.assertEqual(set(data['language_differences']), {'1:1>1:2','1:1>1:3'})
        self.assertEqual(data['edges'][1]['evidence'][0]['target_language'],'en')

    def test_rebuild_removes_deleted_evidence_and_is_deterministic(self):
        first = build(self.root)
        second = build(self.root)
        first.pop('generated_at');second.pop('generated_at')
        self.assertEqual(first, second)
        for lang in ('fa','en'):
            self.unit(lang).write_text('<section class="ayah-block" id="ayah-001"></section>')
        third = build(self.root)
        self.assertEqual(third['edges'], [])
        self.assertNotEqual(first['source_fingerprint'],third['source_fingerprint'])

    def test_template_cycle_and_duplicate_fail_closed(self):
        self.unit().write_text('{% include_relative 001.html %}\n')
        with self.assertRaisesRegex(ValueError,'recursive'):
            build(self.root)
        self.unit().write_text(self.content('fa')+'<section class="ayah-block" id="ayah-001"></section>')
        with self.assertRaisesRegex(ValueError,'Duplicate'):
            build(self.root)

    def test_live_refresh_adds_removes_and_keeps_last_good_snapshot(self):
        from verse_research.live import LiveIndex, source_signature, write_json
        output = self.root / 'local-output'
        output.mkdir()
        data = build(self.root)
        write_json(output / 'index.json', data)
        live = LiveIndex(self.root, output, data, source_signature(self.root))
        before = (output / 'index.json').read_text()
        # Removal: detects saving, then atomically replaces the snapshot.
        for lang in ('fa', 'en'):
            self.unit(lang).write_text('<section class="ayah-block" id="ayah-001"></section>')
        live.check()
        self.assertEqual(live.status()['status'], 'waiting')
        self.assertEqual((output / 'index.json').read_text(), before)
        live.check()
        self.assertEqual(json.loads((output / 'index.json').read_text())['edges'], [])
        good = (output / 'index.json').read_text()
        # Invalid intermediate save must not replace healthy data.
        self.unit().write_text('{% include_relative missing.html %}\n')
        live.check(); live.check()
        self.assertEqual(live.status()['status'], 'error')
        self.assertEqual((output / 'index.json').read_text(), good)
        # A corrected save recovers without restarting the watcher.
        self.unit().write_text(self.content('fa'))
        live.check(); live.check()
        self.assertEqual(live.status()['status'], 'ready')
        self.assertEqual(len(json.loads((output / 'index.json').read_text())['edges']), 1)
        # New installed unit + newly linked verse are detected too.
        for lang in ('fa', 'en'):
            index = self.unit(lang).parent.parent / 'index.html'
            index.write_text(index.read_text().replace('<section class="ayah-block" id="ayah-003"></section>', '{% include_relative units/003.html %}'))
            (self.unit(lang).parent / '003.html').write_text('<section class="ayah-block" id="ayah-003"><details data-type="reflection"><p><a href="#ayah-001">1:1</a></p></details></section>')
        live.check(); live.check()
        latest = json.loads((output / 'index.json').read_text())
        self.assertIn('1:3>1:1', latest['incoming']['1:1'])

    def test_background_watcher_detects_save_without_manual_check(self):
        import time
        from verse_research.live import LiveIndex, source_signature, write_json
        output = self.root / 'live-output'
        output.mkdir()
        data = build(self.root)
        write_json(output / 'index.json', data)
        live = LiveIndex(self.root, output, data, source_signature(self.root))
        live.start()
        try:
            self.unit().write_text('<section class="ayah-block" id="ayah-001"></section>')
            deadline = time.monotonic() + 9
            while time.monotonic() < deadline and live.status()['fingerprint'] == data['source_fingerprint']:
                time.sleep(.1)
            self.assertNotEqual(live.status()['fingerprint'], data['source_fingerprint'])
            self.assertEqual(live.status()['status'], 'ready')
        finally:
            live.close()

    def test_returns_have_provenance_and_cannot_seed_new_evidence(self):
        before = build(self.root)
        self.assertEqual(list(missing(before)), [('1:1>1:2','fa'), ('1:1>1:2','en')])
        notes = {'1:1>1:2': {'fa':'پیوند با آیهٔ نخست', 'en':'Connection to the first verse'}}
        with self.assertRaises(ValueError):
            install(self.root, before, {})
        self.assertEqual(install(self.root, before, notes), 2)
        data = build(self.root)
        self.assertEqual(list(missing(data)), [])
        self.assertEqual(data['stats']['return_links'], 2)
        self.assertEqual(before['stats']['evidence'], data['stats']['evidence'])
        self.assertEqual(before['incoming'], data['incoming'])
        self.assertEqual(before['outgoing'], data['outgoing'])
        self.assertEqual(install(self.root, data, notes), 0)
        target = self.unit().parent.parent / 'index.html'
        text = target.read_text()
        self.assertNotIn('data-type="reflection"', text)
        target.write_text(text.replace('1:1&gt;1:2', '1:3&gt;1:2'))
        with self.assertRaisesRegex(ValueError, 'Orphan'):
            build(self.root)
        target.write_text(text.replace('#ayah-001', '#ayah-003'))
        with self.assertRaisesRegex(ValueError, 'Incorrect'):
            build(self.root)
        target.write_text(text.replace('</ul>', text[text.index('<li'):text.index('</ul>')] + '</ul>'))
        with self.assertRaisesRegex(ValueError, 'Duplicate'):
            build(self.root)

    def test_public_snapshot_and_build_validation(self):
        import shutil
        from verse_research.indexer import expand
        actual_root = Path(__file__).resolve().parent.parent
        (self.root / 'scripts/verse_research').mkdir(parents=True)
        for name in ('index.html','app.js','style.css'):
            shutil.copyfile(actual_root / 'scripts/verse_research' / name, self.root / 'scripts/verse_research' / name)
        (self.root / 'assets/fonts').mkdir(parents=True)
        (self.root / 'assets/fonts/Vazirmatn-Regular.woff2').write_bytes(b'test-font')
        install(self.root, build(self.root), {'1:1>1:2': {'fa':'آزمایش', 'en':'Test'}})
        site = self.root / '_site'
        site.mkdir()
        (site / 'index.html').write_text('<html>Site</html>')
        for lang in ('fa','en'):
            relative = f'quran-reflection/{lang}/001-test/index.html'
            target = site / relative
            target.parent.mkdir(parents=True)
            target.write_text(expand(self.root / relative, self.root, {})[0])
        def load(name):
            spec = importlib.util.spec_from_file_location(name, Path(__file__).with_name(name+'.py'))
            module = importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
            return module
        publisher = load('prepare-verse-research')
        result = publisher.publish(site,self.root)
        self.assertNotIn('manifest',result)
        self.assertEqual(result['publication'],'public')
        page = (site / 'research/verse-links/index.html').read_text()
        self.assertIn('data-research-mode="public"',page)
        self.assertNotIn('نسخهٔ محلی و مستقل',page)
        load('check-verse-research').check(site)
        # A new build replaces removed references rather than accumulating them.
        for lang in ('fa','en'):
            self.unit(lang).write_text('<section class="ayah-block" id="ayah-001"></section>')
            (self.unit(lang).parent.parent / 'index.html').write_text('{% include_relative units/001.html %}\n')
        self.assertEqual(publisher.publish(site,self.root)['edges'],[])

    def test_output_cannot_be_published_from_repo(self):
        spec = importlib.util.spec_from_file_location('runner',Path(__file__).with_name('verse-links.py'))
        runner = importlib.util.module_from_spec(spec);spec.loader.exec_module(runner)
        for path in [runner.ROOT,runner.ROOT/'_site/research',runner.ROOT/'assets/research']:
            with self.assertRaises(ValueError):runner.output_directory(path)


if __name__ == '__main__':
    unittest.main()
