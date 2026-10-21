#!/usr/bin/env python3
"""Builds the Japanese sentence sets src/data/sets/ja-n5.json .. ja-n1.json from Tatoeba exports.

Each entry is [kana_only, original_with_furigana, english]. Kanji are converted to
hiragana; sentences already written in kana or katakana keep their script. The second field is the original
with each kanji word followed by its reading, like [私|わたし]は, which the app shows as furigana.

A sentence goes in the set of its hardest word: every content word is looked up in the JLPT vocabulary lists
(scripts/.cache/jlpt/n5.csv .. n1.csv, from github.com/jamsinclair/open-anki-jlpt-decks, MIT, itself based on
tanos.co.uk). A word in no list counts as N1. Names, numbers and symbols are ignored. Words are found with Sudachi.

Usage:
  python3 -m venv scripts/.cache/venv && scripts/.cache/venv/bin/pip install pykakasi sudachipy sudachidict_core
  scripts/.cache/venv/bin/python scripts/build_sentences.py [--per-set 1000]

Downloads (bz2) into scripts/.cache from https://downloads.tatoeba.org/exports/per_language/.
Tatoeba sentences are CC BY 2.0 FR, see https://tatoeba.org.
"""
import argparse, bz2, csv, json, random, re, sys, urllib.request
from pathlib import Path

import pykakasi
from sudachipy import dictionary, tokenizer

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / "scripts" / ".cache"
BASE = "https://downloads.tatoeba.org/exports/per_language"
FILES = {
    "jpn": f"{BASE}/jpn/jpn_sentences.tsv.bz2",
    "eng": f"{BASE}/eng/eng_sentences.tsv.bz2",
    "links": f"{BASE}/jpn/jpn-eng_links.tsv.bz2",
}
KANJI = re.compile(r"[一-鿿々]")
BAD = re.compile(r"[A-Za-z0-9０-９Ａ-Ｚａ-ｚ「」『』（）()\"“”\[\]|]")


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


LEVELS = ["n5", "n4", "n3", "n2", "n1"]
JLPT_URL = "https://raw.githubusercontent.com/jamsinclair/open-anki-jlpt-decks/main/src/{}.csv"
# Parts of speech that carry no vocabulary level.
SKIP_POS = {"助詞", "助動詞", "補助記号", "記号", "空白", "感動詞", "接頭辞", "接尾辞", "代名詞"}


def load_vocab() -> dict[str, int]:
    """Word -> the easiest level it is listed at, as 5 (N5) .. 1 (N1). Keyed by written form and by reading."""
    folder = CACHE / "jlpt"
    folder.mkdir(parents=True, exist_ok=True)
    vocab: dict[str, int] = {}
    for name in LEVELS:
        path = folder / f"{name}.csv"
        if not path.exists():
            print(f"downloading {name} list...", file=sys.stderr)
            path.write_bytes(urllib.request.urlopen(JLPT_URL.format(name)).read())
        number = int(name[1])
        with path.open(encoding="utf8", newline="") as f:
            for row in csv.DictReader(f):
                for key in re.split(r"[;、・]", row["expression"]) + [row["reading"]]:
                    key = re.sub(r"[〜~（(].*", "", key).strip()
                    if key:
                        vocab[key] = max(vocab.get(key, 0), number)
    return vocab


def sentence_level(text: str, tok, vocab: dict[str, int]) -> int:
    """5 (N5) .. 1 (N1): the hardest content word. A word in no list counts as N1."""
    level = 5
    for m in tok.tokenize(text, tokenizer.Tokenizer.SplitMode.A):
        pos = m.part_of_speech()
        if pos[0] in SKIP_POS or pos[1] in ("固有名詞", "数詞"):
            continue
        listed = [vocab[f] for f in (m.dictionary_form(), m.surface(), m.normalized_form(), m.reading_form()) if f in vocab]
        level = min(level, max(listed) if listed else 1)
    return level


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--per-set", type=int, default=1000)
    ap.add_argument("--seed", type=int, default=1)
    args = ap.parse_args()

    jpn = {r[0]: r[2] for r in rows(fetch("jpn")) if len(r) >= 3}
    eng = {r[0]: r[2] for r in rows(fetch("eng")) if len(r) >= 3}
    first_translation: dict[str, str] = {}
    for a, b, *_ in rows(fetch("links")):
        if a in jpn and b in eng and a not in first_translation:
            first_translation[a] = eng[b]

    kks = pykakasi.kakasi()
    tok = dictionary.Dictionary().create()
    vocab = load_vocab()

    def convert(sentence: str) -> tuple[str, str]:
        """Returns the kana-only text and the original with readings next to each kanji word."""
        kana, annotated = "", ""
        for t in kks.convert(sentence):
            orig, hira = t["orig"], t["hira"]
            if not KANJI.search(orig):
                kana += orig
                annotated += orig
                continue
            kana += hira
            # Kana the word shares with its reading at either end (okurigana) stays outside the brackets.
            head = 0
            while head < len(orig) and not KANJI.search(orig[head]) and hira[head : head + 1] == orig[head]:
                head += 1
            tail = 0
            while (
                tail < len(orig) - head
                and not KANJI.search(orig[len(orig) - 1 - tail])
                and hira[len(hira) - 1 - tail] == orig[len(orig) - 1 - tail]
            ):
                tail += 1
            core, reading = orig[head : len(orig) - tail], hira[head : len(hira) - tail]
            annotated += orig[:head] + (f"[{core}|{reading}]" if core and reading else core) + orig[len(orig) - tail :]
        return kana, annotated

    candidates = []
    for sid, original in jpn.items():
        english = first_translation.get(sid)
        if not english or len(english) > 90:
            continue
        if not (6 <= len(original) <= 34) or original[-1] not in "。？！" or BAD.search(original):
            continue
        candidates.append((original, english))

    random.Random(args.seed).shuffle(candidates)
    pools: dict[int, list[list[str]]] = {n: [] for n in range(1, 6)}
    seen: set[str] = set()
    for original, english in candidates:
        if all(len(p) >= args.per_set for p in pools.values()):
            break
        level = sentence_level(original, tok, vocab)
        if len(pools[level]) >= args.per_set:
            continue
        kana, annotated = convert(original)
        if KANJI.search(kana) or not (8 <= len(kana) <= 42) or kana in seen:
            continue
        seen.add(kana)
        pools[level].append([kana, annotated, english])

    target = ROOT / "src" / "data" / "sets"
    target.mkdir(parents=True, exist_ok=True)
    for old in target.glob("ja-*.json"):
        old.unlink()
    for number in range(5, 0, -1):
        path = target / f"ja-n{number}.json"
        path.write_text(json.dumps(pools[number], ensure_ascii=False, separators=(",", ":")), encoding="utf8")
        print(f"{path.relative_to(ROOT)}: {len(pools[number])} sentences")


if __name__ == "__main__":
    main()
