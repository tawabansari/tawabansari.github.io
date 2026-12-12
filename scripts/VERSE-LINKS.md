# Local verse-to-verse research index

## Purpose and research decisions

This is a private, read-only research tool for **recorded authored citations between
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

Jekyll supports excluding tool directories from publication, documented at
<https://jekyllrb.com/docs/configuration/options/>. This repo already excludes
`scripts`. Research assets live there, while **generated output is outside the
repository**. The research index is not part of the public build or search ranking. The shared
reader loads only the small shortcut script/style; the script creates a button
exclusively on loopback hosts.

## Start and refresh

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
A corner shortcut appears only when the main website is opened on localhost,
127.0.0.1 or IPv6 loopback. It opens the research server (default port 4072),
carrying the chapter/verse from the URL where present. On public domains the
shortcut is not created and no localhost request is sent. Start the server before
using the shortcut. The small shortcut assets contain no research data.

Reader links open the public verse; local source file/line is also shown so an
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
No authored verse or shared Quran renderer is changed by this tool; editorial
word-box/translation checks are not a substitute for these graph tests and are not
needed merely to generate this read-only index.

Do not copy the generated JSON or UI into `_site`, `assets` or a deployed directory.
There is intentionally no hook into the production build. Future public use or
search-ranking integration requires a separate decision and evaluation.
