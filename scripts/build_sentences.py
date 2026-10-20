#!/usr/bin/env python3
"""Builds src/data/sentences.json from Tatoeba exports.

Each entry is [kana_only, original_with_kanji, english]. Kanji are converted to
hiragana; sentences already written in kana or katakana keep their script.

Usage:
  python3 -m venv scripts/.cache/venv && scripts/.cache/venv/bin/pip install pykakasi
  scripts/.cache/venv/bin/python scripts/build_sentences.py [--count 3000]

Downloads (bz2) into scripts/.cache from https://downloads.tatoeba.org/exports/per_language/.
Tatoeba sentences are CC BY 2.0 FR, see https://tatoeba.org.
"""
import argparse, bz2, json, random, re, sys, urllib.request
from pathlib import Path

import pykakasi

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / "scripts" / ".cache"
BASE = "https://downloads.tatoeba.org/exports/per_language"
FILES = {
    "jpn": f"{BASE}/jpn/jpn_sentences.tsv.bz2",
    "eng": f"{BASE}/eng/eng_sentences.tsv.bz2",
    "links": f"{BASE}/jpn/jpn-eng_links.tsv.bz2",
}
KANJI = re.compile(r"[一-鿿々]")
BAD = re.compile(r"[A-Za-z0-9０-９Ａ-Ｚａ-ｚ「」『』（）()\"“”]")


def fetch(name: str) -> Path:
    CACHE.mkdir(parents=True, exist_ok=True)
    path = CACHE / f"{name}.tsv"
    if not path.exists():
        print(f"downloading {name}...", file=sys.stderr)
        raw = urllib.request.urlopen(FILES[name]).read()
        path.write_bytes(bz2.decompress(raw))
    return path


def rows(path: Path):
    with path.open(encoding="utf8") as f:
        for line in f:
            yield line.rstrip("\n").split("\t")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--count", type=int, default=3000)
    ap.add_argument("--seed", type=int, default=1)
    args = ap.parse_args()

    jpn = {r[0]: r[2] for r in rows(fetch("jpn")) if len(r) >= 3}
    eng = {r[0]: r[2] for r in rows(fetch("eng")) if len(r) >= 3}
    first_translation: dict[str, str] = {}
    for a, b, *_ in rows(fetch("links")):
        if a in jpn and b in eng and a not in first_translation:
            first_translation[a] = eng[b]

    kks = pykakasi.kakasi()

    def to_kana(s: str) -> str:
        return "".join(t["hira"] if KANJI.search(t["orig"]) else t["orig"] for t in kks.convert(s))

    candidates = []
    for sid, original in jpn.items():
        english = first_translation.get(sid)
        if not english or len(english) > 90:
            continue
        if not (6 <= len(original) <= 34) or original[-1] not in "。？！" or BAD.search(original):
            continue
        candidates.append((original, english))

    random.Random(args.seed).shuffle(candidates)
    out, seen = [], set()
    for original, english in candidates:
        kana = to_kana(original)
        if KANJI.search(kana) or not (8 <= len(kana) <= 42) or kana in seen:
            continue
        seen.add(kana)
        out.append([kana, original, english])
        if len(out) >= args.count:
            break

    target = ROOT / "src" / "data" / "sentences.json"
    target.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
    print(f"wrote {len(out)} sentences to {target.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
