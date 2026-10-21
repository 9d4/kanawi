#!/usr/bin/env python3
"""Builds the Korean sentence sets src/data/sets/ko-1.json .. ko-5.json from Tatoeba exports.

Sets are bands of sentence length, from short (1) to long (5), up to PER_SET sentences each, so the app only
loads the one that is being practised. Each entry is [hangul, "", english, marks, words]. The marks have one letter per
character of the sentence, from the Kiwi tagger: p particle, v ending of a verb or adjective, n anything else. Only sentences made of Hangul syllables, spaces and . , ? !
are kept, so every character can be typed as romanization.

Usage:
  scripts/.cache/venv/bin/pip install kiwipiepy   (the venv from build_sentences.py)
  scripts/.cache/venv/bin/python scripts/build_korean.py

Downloads (bz2) into scripts/.cache from https://downloads.tatoeba.org/exports/per_language/.
Word meanings come from the English Wiktionary through kaikki.org (CC BY-SA 4.0), kept in src/data/gloss/ko.json.
Tatoeba sentences are CC BY 2.0 FR, see https://tatoeba.org. Reuses the English export that
build_sentences.py downloads.
"""
import bz2, json, random, re, sys, urllib.request
from pathlib import Path

from kiwipiepy import Kiwi

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / "scripts" / ".cache"
BASE = "https://downloads.tatoeba.org/exports/per_language"
FILES = {
    "kor_sentences": f"{BASE}/kor/kor_sentences.tsv.bz2",
    "kor-eng_links": f"{BASE}/kor/kor-eng_links.tsv.bz2",
    "eng": f"{BASE}/eng/eng_sentences.tsv.bz2",
}
KAIKKI = "https://kaikki.org/dictionary/Korean/kaikki.org-dictionary-Korean.jsonl"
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


def wiktionary() -> Path:
    """The English Wiktionary's Korean entries (CC BY-SA 4.0) as extracted by kaikki.org, about 200 MB."""
    path = CACHE / "kaikki-ko.jsonl"
    if not path.exists():
        print("downloading kaikki.org Korean dictionary...", file=sys.stderr)
        part = path.with_suffix(".part")
        with urllib.request.urlopen(KAIKKI) as src, part.open("wb") as dst:
            while chunk := src.read(1 << 20):
                dst.write(chunk)
        part.rename(path)
    return path


def short(text: str) -> str:
    """The start of a gloss that fits: "to eat, drink, have, consume (food or...)" becomes "to eat, drink, have"."""
    text = re.sub(r"\s*\([^)]*\)?", "", text.split(";")[0]).strip()
    while len(text) > 36 and "," in text:
        text = text.rsplit(",", 1)[0]
    return text if len(text) <= 36 else text[:35].rstrip() + "…"


def build_gloss(pools: list[list[list[str]]]) -> dict[str, str]:
    """A short meaning for every dictionary form the sets use, for example "to go"."""
    keys: set[str] = set()
    for picked in pools:
        for e in picked:
            for word in filter(None, e[4].split("|")):
                parts = word.split(":")
                if len(parts) < 3:
                    keys.add(parts[1])
    found: dict[str, tuple[int, str]] = {}
    with wiktionary().open(encoding="utf8") as f:
        for line in f:
            entry = json.loads(line)
            word = entry.get("word")
            if word not in keys:
                continue
            for rank, sense in enumerate(entry.get("senses", [])[:6]):
                glosses = sense.get("glosses") or []
                tags = set(sense.get("tags") or []) | set(sense.get("raw_tags") or [])
                text = glosses[-1] if glosses else ""
                if not text or tags & {"obsolete", "dialectal", "rare", "archaic"} or " of " in text[:25] and "form of" in text:
                    continue
                score = rank + (0 if entry.get("pos") in ("verb", "adj", "noun", "pron", "adv", "num", "det") else 5)
                if word not in found or score < found[word][0]:
                    found[word] = (score, short(text))
                break
    return {k: found[k][1] for k in sorted(found)}


def rows(path: Path):
    with path.open(encoding="utf8") as f:
        for line in f:
            yield line.rstrip("\n").split("\t")


def marks_for(kiwi: Kiwi, text: str) -> tuple[str, str]:
    """One letter per character: p particle (J tags), v ending (E tags), n the rest; and the words, see words_for."""
    marks = ["n"] * len(text)
    groups: list[list] = []  # [start, end, lemma, kind] for the words of the breakdown
    for token in kiwi.tokenize(text):
        letter = "p" if token.tag.startswith("J") else "v" if token.tag.startswith("E") else None
        if letter:
            for at in range(token.start, token.start + token.len):
                if at < len(text) and text[at] != " ":
                    marks[at] = letter
        if token.tag.startswith("S"):
            continue
        end = token.start + token.len
        if groups and token.start < groups[-1][1]:
            groups[-1][1] = max(groups[-1][1], end)  # 하 + 였 are both inside 했: one word
            continue
        lemma = token.form + "다" if token.tag.startswith("V") or token.tag in ("XSV", "XSA") else token.form
        groups.append([token.start, end, lemma, letter or ""])
    words = "|".join(
        ":".join([text[a:b].strip(), lemma] + ([kind] if kind else [])) for a, b, lemma, kind in groups if text[a:b].strip()
    )
    return "".join(marks), words


def main() -> None:
    kiwi = Kiwi()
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
    pools: list[list[list[str]]] = []
    for i in range(SETS):
        band = out[i * size : (i + 1) * size if i < SETS - 1 else len(out)]
        picked = [[text, "", english, *marks_for(kiwi, text)] for text, _, english in rng.sample(band, min(PER_SET, len(band)))]
        path = target / f"ko-{i + 1}.json"
        path.write_text(json.dumps(picked, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
        lens = [len(e[0].replace(" ", "")) for e in picked]
        pools.append(picked)
        print(f"{path.relative_to(ROOT)}: {len(picked)} sentences, {min(lens)}-{max(lens)} syllables")

    gloss = build_gloss(pools)
    gloss_path = ROOT / "src" / "data" / "gloss" / "ko.json"
    gloss_path.parent.mkdir(parents=True, exist_ok=True)
    gloss_path.write_text(json.dumps(gloss, ensure_ascii=False, indent=0, separators=(",", ":")), encoding="utf8")
    print(f"{len(gloss)} word meanings")


if __name__ == "__main__":
    main()
