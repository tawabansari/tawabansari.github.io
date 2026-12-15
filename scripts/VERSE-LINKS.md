# Verse-to-verse research index: public page and local live tool

## Purpose and research decisions

This is a read-only research tool for **recorded authored citations between
Quran verses**. It does not claim that the Quran explicitly establishes every
relationship, that two verses have equivalent meanings, or that a reverse citation
exists. Concepts, articles, principles, root studies, word-box study links, navigation,
and links in direct translations are not graph inputs.

The design follows provenance-first practice: every relationship is backed by an
inspectable occurrence, rather than a guessed semantic label. The W3C PROV overview
explains why recording origins and production context supports assessment of data
quality: <https://www.w3.org/TR/prov-overview/>. We use a small JSON model appropriate
to this repository, not a claim of full PROV/RDF conformance.

Repository findings: chapter index pages assemble installed `ayah-block` sections
from `include_relative` units; Al-Fatihah also contains inline sections. Both
`details[data-type="reflection"]` and `details[data-type="cross-reference"]` contain
explicit citations. Counting arbitrary files would double-count unused units and
include unrelated research; parsing only the canonical chapter assembly avoids this.
Source parsing also retains file/line provenance that a postprocessed HTML scan loses.

Alternatives considered:

- **Write backlinks into verse files:** duplicates derived data and risks stale links
  and unnecessary content edits. Rejected.
- **A database or graph service:** unnecessary deployment and maintenance for a few
  thousand nodes; a directed adjacency index and JSON evidence suffice.
- **Automatically infer semantic links:** outside the approved scope. Rejected.
- **A hidden public UI:** does not keep research private. Rejected.

## Public website (approved December 12, 2026)

The public shortcut opens `/research/verse-links/` on the same website and carries
an explicit chapter/verse URL fragment when available. It never sends public
visitors to localhost. Loopback previews retain the local live tool on port 4072.
The public research UI and evidence are accessible to everyone; no sign-in is used.

The shortcut passes the interface language separately from the verse number.
For example, `/research/verse-links/?lang=en#2:2` opens the English interface
on 2:2 from the verse, its reflection or its cross-references. Older links
without `lang` retain the Persian interface. Both languages of evidence remain
available by default, with the current interface language shown first.

`pnpm run build:library` publishes the research snapshot after HTML enrichment
and before Pagefind builds the search catalogs.

```sh
python3 scripts/prepare-verse-research.py _site
node scripts/build-search.mjs _site
```

The publisher regenerates the complete directed index from the checked-out reader
sources, publishes HTML, shared UI assets, compact JSON and a small `status.json`
at `_site/research/verse-links/`, and omits the internal file-hash manifest.
It runs after other enrichment so their broad content transforms do not modify the
research interface. Source file/line evidence and review reports remain available.
The public page is noindex because it is a research tool, not a new canonical copy
of Quran content; noindex is not an access restriction.

Search reads the same snapshot during the build. Each verse stores only the
neighboring verse numbers from the two ordered lists. Repeated evidence in
either language and automatic return links do not increase these counts.
The search version covers both lists, so a citation change refreshes the
catalog even when the searchable wording stays the same.

The existing GitHub Actions workflow runs `build:library` on push and deploys only
after checks succeed. A successful deployment therefore updates the research page
with the same commit's verses. The open page checks `status.json` every 60 seconds
and downloads a new index only when its source fingerprint changes. Hosting caches
may delay visibility. An unpublished local save cannot change the public page.

`python3 scripts/check-verse-research.py _site` is included in `pnpm run check`.
It verifies all generated assets, snapshot/status consistency, graph adjacency and
every reader destination against the actual built chapter anchors.

## Start and refresh the local live tool

From the repository root:

```sh
python3 scripts/verse-links.py --serve
```

Then open <http://127.0.0.1:4072/>. Every invocation builds a new source snapshot.
While the server runs, it scans source-file metadata every two seconds, waits for
two stable scans, and rebuilds when a verse file is added, edited or deleted. The
page polls a small status endpoint and downloads the index only when its fingerprint
changes. No manual refresh is needed. Stop with Ctrl+C; restart the command to
resume watching. Edits made while stopped are included at the next startup.

During a rebuild or failed/incomplete save, the last good snapshot remains available.
The page reports waiting, rebuilding, failure or lost connection; it retries and
reconnects automatically. Current verse and filters are preserved when data refreshes. No Jekyll build or third-party
Python package is needed. The server binds only to `127.0.0.1` and serves only the
research artifacts. Output defaults to the system temporary directory under
`forqan-verse-research`; it is disposable and can always be regenerated.

A different local output directory (outside the repository) or port can be selected:

```sh
python3 scripts/verse-links.py --output /tmp/forqan-verse-research --serve --port 4072
```

Build without serving:

```sh
python3 scripts/verse-links.py
```

Before writing a reflection, an authoring assistant can obtain current evidence:

```sh
python3 scripts/verse-links.py --verse 3:13 --language fa
python3 scripts/verse-links.py --verse 2:249
```

These commands rebuild from source and print JSON with incoming and outgoing evidence.
They do not modify verse files. Reviewing existing uses informs research; it does not
require copying prior conclusions or adding reciprocal cross-references.

## What is imported

1. Read the installed chapter list from `quran-navigation-data.js` in both languages.
2. Expand installed `include_relative` files, retaining original file/line locations.
   Reject missing files, recursive/unsafe includes, unknown template syntax and
   duplicate verse IDs rather than silently producing a partial index.
3. Examine anchor links only within reflection and cross-reference panels of an
   installed verse. Ignore navigation and all non-Quran targets.
4. Resolve internal absolute, relative and same-page links. Accept only an actual
   installed target route and its exact verse anchor. A valid numerical verse alone
   does not establish that an arbitrary route exists.
5. Compare explicit numeric link labels with the destination. Ambiguous ranges or
   mismatching labels go to review. Self-citations are counted but not graph edges.
6. Group repeated occurrences and both languages into one directed source/target
   pair, retaining **every occurrence** as evidence. Two languages do not double
   the edge count. Incoming lists are a reverse index, not new edges.
7. Verify the source-file hashes again before finishing, refusing a mixed snapshot
   if files changed during indexing.

Each evidence record includes source/target verse IDs, source and target language,
reflection versus cross-reference, original href and label, source file/line,
reader URLs and the nearest authored paragraph/list item/table cell as context.
Contexts are retained in full; no generated explanation is substituted. Evidence IDs
identify occurrences within a snapshot; the source fingerprint identifies the snapshot.
Stable edge IDs use `source>target` (for example `3:13>2:249`).

## Review queue and limits

`review.json` contains:

- numeric `surah:verse` mentions without links (including Persian/Arabic digits);
- missing/incorrect routes or exact anchors;
- ambiguous or conflicting link labels, including ranges;
- Quran links lacking an exact verse target;
- directed pairs present in only one language, for comparison rather than automatic
  correction (the languages can legitimately differ).

Plain mentions are **not imported as accepted relations**. A numerical mention may
be a real citation, but context must be checked before repairing source links.
Expressions such as “the preceding verse”, “this verse” and citations without a
`surah:verse` number are not resolved or promised as covered. No fuzzy matching,
transitive relation, inferred reciprocity or keyword-based edge is generated.
The report is an inventory of candidates, **not a count of editorial errors**.

The interface supports verse selection, incoming/outgoing lists, evidence language,
source section, context text search, all-verse/per-verse review and JSON downloads.
The corner shortcut appears on both public and local pages. Public pages use the
same-origin research route; loopback previews use the running local server. There
is no localhost probe from public pages. Start the local server before using the
shortcut in a local preview.

Reader links use the same site in public mode and the live website in local mode; local source file/line is also shown so an
unpublished change can be inspected in the editor. The interface safely renders
source excerpts as text, not executable HTML. No analytics or external assets load.

## Validation and publication boundary

```sh
PYTHONDONTWRITEBYTECODE=1 python3 scripts/test_verse_links.py
```

Regression coverage includes provenance through includes, orphan exclusion,
directionality, language grouping, repeated evidence, wrong labels/anchors,
nonverse links, plain reference review, self-citations, deterministic rebuilds,
deleted references, recursive includes, rejecting output under the repository,
automatic refresh, recovery after incomplete saves and newly installed units.

Browser checks should cover desktop and narrow mobile layouts, direct Persian-digit
lookup, incoming/outgoing navigation, language/text filters, empty results, keyboard
controls, report pagination and light/dark mode. Verify counts against `index.json`.
Run `node scripts/check-research-browser.mjs` with the built site served on
loopback port 4000 (or set `FORQAN_TEST_PORT`). Set `CHROME_PATH` for an installed
Chrome binary. Add `--local` when the local watcher is running on port 4072.
No authored verse or shared Quran renderer is changed by this tool; editorial
word-box/translation checks are not a substitute for these graph tests and are not
needed merely to generate this read-only index.

The standalone local command still rejects output under the repository. Public
publication happens only through the explicit publisher in the build pipeline;
the local watcher never writes directly into the public site. Search ranking remains
unchanged. Public availability does not change what qualifies as a verse relation.
