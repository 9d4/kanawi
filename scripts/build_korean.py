#!/usr/bin/env python3
"""Builds the Korean sentence sets src/data/sets/ko-1.json .. ko-5.json from Tatoeba exports.

Sets are bands of sentence length, from short (1) to long (5), up to PER_SET sentences each, so the app only
loads the one that is being practised. Each entry is [hangul, "", english]. Only sentences made of Hangul syllables, spaces and . , ? !
are kept, so every character can be typed as romanization.

Usage:
  python3 scripts/build_korean.py

Downloads (bz2) into scripts/.cache from https://downloads.tatoeba.org/exports/per_language/.
Tatoeba sentences are CC BY 2.0 FR, see https://tatoeba.org. Reuses the English export that
build_sentences.py downloads.
"""
import bz2, json, random, re, sys, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / "scripts" / ".cache"
BASE = "https://downloads.tatoeba.org/exports/per_language"
FILES = {
    "kor_sentences": f"{BASE}/kor/kor_sentences.tsv.bz2",
    "kor-eng_links": f"{BASE}/kor/kor-eng_links.tsv.bz2",
    "eng": f"{BASE}/eng/eng_sentences.tsv.bz2",
}
TYPEABLE = re.compile(r"^[가-힣 .,?!]+$")
SETS = 5
PER_SET = 1000


def fetch(name: str) -> Path:
    CACHE.mkdir(parents=True, exist_ok=True)
    path = CACHE / f"{name}.tsv"
    if not path.exists():
        print(f"downloading {name}...", file=sys.stderr)
        path.write_bytes(bz2.decompress(urllib.request.urlopen(FILES[name]).read()))
    return path


def rows(path: Path):
    with path.open(encoding="utf8") as f:
        for line in f:
            yield line.rstrip("\n").split("\t")


def main() -> None:
    kor = {r[0]: r[2] for r in rows(fetch("kor_sentences")) if len(r) >= 3}
    eng = {r[0]: r[2] for r in rows(fetch("eng")) if len(r) >= 3}
    first: dict[str, str] = {}
    for a, b, *_ in rows(fetch("kor-eng_links")):
        if a in kor and b in eng and a not in first:
            first[a] = eng[b]

    out, seen = [], set()
    for sid, text in kor.items():
        english = first.get(sid)
        if not english or len(english) > 90 or text in seen:
            continue
        if not TYPEABLE.match(text) or not (4 <= len(text) <= 40) or text[-1] not in ".?!":
            continue
        seen.add(text)
        out.append([text, "", english])

    # Bands of equal size by number of syllables; a sample of each is kept.
    out.sort(key=lambda e: (len(e[0].replace(" ", "")), e[0]))
    rng = random.Random(1)
    target = ROOT / "src" / "data" / "sets"
    target.mkdir(parents=True, exist_ok=True)
    for old in target.glob("ko-*.json"):
        old.unlink()
    size = len(out) // SETS
    for i in range(SETS):
        band = out[i * size : (i + 1) * size if i < SETS - 1 else len(out)]
        picked = rng.sample(band, min(PER_SET, len(band)))
        path = target / f"ko-{i + 1}.json"
        path.write_text(json.dumps(picked, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
        lens = [len(e[0].replace(" ", "")) for e in picked]
        print(f"{path.relative_to(ROOT)}: {len(picked)} sentences, {min(lens)}-{max(lens)} syllables")


if __name__ == "__main__":
    main()
