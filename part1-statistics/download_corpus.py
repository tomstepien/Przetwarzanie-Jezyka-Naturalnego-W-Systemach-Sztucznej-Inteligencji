"""Download the raw Spanish corpus into text/raw.

Two sources, so that the corpus is not topically skewed:
  1. Project Gutenberg — 5 prose works by different authors (Spain and Latin America, 1878–1917),
     public domain. The Gutenberg header and footer are removed.
  2. Spanish Wikipedia — random articles (list=random), CC BY-SA 4.0 license.
     Short stubs, disambiguation pages and trailing sections such as "Referencias" are skipped.

Text cleaning (punctuation, digits, alphabet) is done in spanish_statistical_analysis.ipynb.

Usage:  python download_corpus.py
"""

import json
import re
import time
import urllib.parse
import urllib.request

import mwparserfromhell
from pathlib import Path

RAW_DIR = Path(__file__).parent / "text" / "raw"
UA = {"User-Agent": "nlp-corpus-builder/1.0 (student project)"}

GUTENBERG = {
    17340: ("galdos_marianela", r"^Se puso el sol", None),
    52597: ("pardo_bazan_insolacion_morrina", r"^\s*I\s*$", None),
    49836: ("unamuno_niebla", r"^PRÓLOGO\s*$", r"^\s*ÍNDICE\s*$"),
    25640: ("blasco_ibanez_los_argonautas", r"^I\s*$", None),
    13507: ("quiroga_cuentos_amor_locura_muerte", r"^#UNA ESTACION DE AMOR#", None),
}

WIKI_API = "https://es.wikipedia.org/w/api.php"
WIKI_TARGET_WORDS = 110_000
WIKI_MIN_WORDS = 300
WIKI_MIN_BYTES = 8000
WIKI_MAX_WORDS = 2000
TRAILING_SECTIONS = re.compile(
    r"^==+\s*(Referencias|Notas|Enlaces externos|Véase también|Bibliografía|Fuentes|Notas y referencias)\s*==+",
    re.M)


def fetch(url, attempts=6):
    for attempt in range(attempts):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                return r.read().decode("utf-8")
        except urllib.error.HTTPError as e:
            if e.code != 429 or attempt == attempts - 1:
                raise
            delay = int(e.headers.get("Retry-After") or 0) or 5 * 2 ** attempt
            print(f"  (429 — czekam {delay} s)")
            time.sleep(delay)


def gutenberg():
    folder = RAW_DIR / "gutenberg"
    folder.mkdir(parents=True, exist_ok=True)
    for book_id, (name, start, stop) in GUTENBERG.items():
        file = folder / f"{name}.txt"
        if file.exists():
            continue
        t = fetch(f"https://www.gutenberg.org/cache/epub/{book_id}/pg{book_id}.txt").replace("\r\n", "\n")
        start_match = re.search(r"\*\*\* ?START OF (THE|THIS) PROJECT GUTENBERG EBOOK.*?\*\*\*", t)
        end_match = re.search(r"\*\*\* ?END OF (THE|THIS) PROJECT GUTENBERG EBOOK", t)
        t = t[start_match.end() if start_match else 0: end_match.start() if end_match else len(t)]
        if (old_footer := re.search(r"^End of (the )?Project Gutenberg", t, re.M | re.I)):
            t = t[:old_footer.start()]
        t = t[re.search(start, t, re.M).start():]
        if stop:
            t = t[:list(re.finditer(stop, t, re.M))[-1].start()]
        file.write_text(t.strip() + "\n", encoding="utf-8")
        print(f"Gutenberg {book_id:>6}  {name:40} {len(t.split()):>7,} słów")
        time.sleep(1)


def api(**params):
    params.update(format="json", formatversion=2)
    return json.loads(fetch(WIKI_API + "?" + urllib.parse.urlencode(params)))


def wikitext_to_text(wt):
    """Wikitext -> plain text: no templates, references, tables, files, categories or headings."""
    if (m := TRAILING_SECTIONS.search(wt)):
        wt = wt[:m.start()]
    wt = re.sub(r"^==+.*?==+\s*$", "", wt, flags=re.M)
    wikicode = mwparserfromhell.parse(wt)
    for template in wikicode.filter_templates(recursive=False):
        wikicode.remove(template)
    for tag in wikicode.filter_tags(recursive=False):
        if str(tag.tag).lower() in ("ref", "table", "gallery", "references", "math", "code", "pre", "timeline", "score"):
            wikicode.remove(tag)
    for link in wikicode.filter_wikilinks():
        if re.match(r"(Archivo|File|Imagen|Image|Categoría|Category|Anexo)\s*:", str(link.title), re.I):
            try:
                wikicode.remove(link)
            except ValueError:
                pass
    text = wikicode.strip_code(normalize=True, collapse=True)
    lines = [l.strip() for l in text.splitlines()]
    return "\n".join(l for l in lines if len(l.split()) >= 3)


def wikipedia():
    """Random articles: 500 random titles -> drop short ones by size -> content of 50 pages per request."""
    folder = RAW_DIR / "wikipedia_random"
    folder.mkdir(parents=True, exist_ok=True)
    word_count = sum(min(len(p.read_text(encoding="utf-8").split()), WIKI_MAX_WORDS) for p in folder.glob("*.txt"))
    while word_count < WIKI_TARGET_WORDS:
        ids = [str(p["id"]) for p in api(action="query", list="random", rnnamespace=0, rnlimit=500)["query"]["random"]]
        long_ids = []
        for i in range(0, len(ids), 50):
            time.sleep(1)
            for s in api(action="query", prop="info|pageprops", pageids="|".join(ids[i:i + 50]))["query"]["pages"]:
                if s.get("length", 0) >= WIKI_MIN_BYTES and "disambiguation" not in s.get("pageprops", {}):
                    long_ids.append(str(s["pageid"]))
        for i in range(0, len(long_ids), 50):
            time.sleep(1)
            pages = api(action="query", prop="revisions", rvprop="content", rvslots="main",
                         pageids="|".join(long_ids[i:i + 50]))["query"]["pages"]
            for s in pages:
                title = s["title"]
                text = wikitext_to_text(s["revisions"][0]["slots"]["main"]["content"])
                n = len(text.split())
                name = re.sub(r"[^\wáéíóúüñ]+", "_", title.lower()).strip("_")[:80]
                file = folder / f"{name}.txt"
                if n < WIKI_MIN_WORDS or file.exists():
                    continue
                file.write_text(f"{title}\n{text}\n", encoding="utf-8")
                word_count += min(n, WIKI_MAX_WORDS)
                print(f"Wikipedia  {word_count:>7,}/{WIKI_TARGET_WORDS:,}  {title}")
                if word_count >= WIKI_TARGET_WORDS:
                    return


if __name__ == "__main__":
    gutenberg()
    wikipedia()
