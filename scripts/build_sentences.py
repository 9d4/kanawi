#!/usr/bin/env python3
"""Builds the Japanese sentence sets src/data/sets/ja-n5.json .. ja-n1.json from Tatoeba exports.

Each entry is [kana_only, original_with_furigana, english, marks]. Kanji are converted to
hiragana; sentences already written in kana or katakana keep their script. The second field is the original
with each kanji word followed by its reading, like [私|わたし]は, which the app shows as furigana.

The fourth field has one letter per kana of the first, saying what grammar the kana belongs to: n plain, p particle,
x particle read differently from how it is written (は wa, へ e, を o), v verb or adjective ending and auxiliaries
(ます, た, ない). An upper-case letter starts a new word. It is dropped when Sudachi's words do not line up with the kana.

A sentence goes in the set of its hardest word: every content word is looked up in the JLPT vocabulary lists
(scripts/.cache/jlpt/n5.csv .. n1.csv, from github.com/jamsinclair/open-anki-jlpt-decks, MIT, itself based on
tanos.co.uk). A word in no list counts as N1. Names, numbers and symbols are ignored. Words are found with Sudachi.

Readings come from Sudachi, corrected by a few rules. Where Sudachi, kakasi and the rules disagree, Jev picks the
reading from the whole sentence when TYPESAFE_API_KEY is set; answers are cached in scripts/readings-cache.json
(see jev_readings.py). Without a key the cache is used and everything else keeps the rule-based reading.

Usage:
  python3 -m venv scripts/.cache/venv && scripts/.cache/venv/bin/pip install pykakasi sudachipy sudachidict_core typesafe-sdk
  scripts/.cache/venv/bin/python scripts/build_sentences.py [--per-set 1000]

Downloads (bz2) into scripts/.cache from https://downloads.tatoeba.org/exports/per_language/.
Tatoeba sentences are CC BY 2.0 FR, see https://tatoeba.org.
"""
import argparse, bz2, csv, itertools, json, random, re, sys, urllib.request
from pathlib import Path

import pykakasi
from jev_readings import Resolver
from sudachipy import dictionary, tokenizer

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / "scripts" / ".cache"
BASE = "https://downloads.tatoeba.org/exports/per_language"
FILES = {
    "jpn": f"{BASE}/jpn/jpn_sentences.tsv.bz2",
    "eng": f"{BASE}/eng/eng_sentences.tsv.bz2",
    "links": f"{BASE}/jpn/jpn-eng_links.tsv.bz2",
}
PUNCTUATION = re.compile(r"[。、，．！？!?.,「」『』（）()・…~〜:;：；\"“”‘’]+")
# Words Sudachi reads in a way that is correct but not how people say them in a sentence.
READING_OVERRIDES = {
    "私": "わたし",
    "私達": "わたしたち",
    "明日": "あした",
    "日本": "にほん",
    "米": "こめ",
    "他": "ほか",
    "何時": "なんじ",
    "白髪": "しらが",
}
# 何 is なに before these particles and なん elsewhere (何で, 何の, 何時).
NANI_BEFORE = "をがもかはにや"
KANA_ONLY = re.compile(r"[ぁ-ゖー]+")
# Most candidate readings of one run of kanji words that are put to Jev (it takes up to 255; more is not worth it).
MAX_CHOICES = 8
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


JMDICT_API = "https://api.github.com/repos/scriptin/jmdict-simplified/releases/latest"


def jmdict() -> list[dict]:
    """JMdict (EDRDG, CC BY-SA 4.0) through jmdict-simplified, cached in scripts/.cache."""
    path = CACHE / "jmdict-eng.json"
    if not path.exists():
        import io, tarfile

        print("downloading jmdict-simplified...", file=sys.stderr)
        release = json.load(urllib.request.urlopen(JMDICT_API))
        asset = next(a for a in release["assets"] if re.fullmatch(r"jmdict-eng-\d.*\.json\.tgz", a["name"]))
        raw = urllib.request.urlopen(asset["browser_download_url"]).read()
        with tarfile.open(fileobj=io.BytesIO(raw)) as tar:
            member = next(m for m in tar.getmembers() if m.name.endswith(".json"))
            path.write_bytes(tar.extractfile(member).read())  # type: ignore[union-attr]
    return json.loads(path.read_text(encoding="utf8"))["words"]


def gloss_of(entry: dict) -> str:
    """A short meaning: the first gloss of up to two senses, for example "wound; injury"."""
    out: list[str] = []
    for sense in entry["sense"][:3]:
        for g in sense["gloss"][:1]:
            text = g["text"]
            if text not in out and len(text) <= 40:
                out.append(text)
        if len(out) >= 2:
            break
    return "; ".join(out)


def build_gloss(pools: dict[int, list[list[str]]]) -> dict[str, str]:
    """A meaning for every word the sentence sets use, keyed by dictionary form (or the word itself)."""
    keys: set[str] = set()
    for entries in pools.values():
        for e in entries:
            for word in filter(None, e[4].split("|")):
                keys.add(word.split(":")[-1])
    index: dict[str, dict] = {}
    for entry in jmdict():
        # Common words first, so 橋 is the bridge and not a rarer reading.
        common = any(f.get("common") for f in entry["kanji"] + entry["kana"])
        for form in [f["text"] for f in entry["kanji"]] + [f["text"] for f in entry["kana"]]:
            if form in keys and (form not in index or (common and not index[form]["common"])):
                index[form] = {"common": common, "gloss": gloss_of(entry)}
    return {k: index[k]["gloss"] for k in sorted(index) if index[k]["gloss"]}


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
    ap.add_argument("--sentence", help="debug: show how one sentence is read and what Jev says, then exit (nothing is written)")
    ap.add_argument("--english", default="", help="debug: the translation to give Jev along with --sentence")
    ap.add_argument("--min-confidence", type=float, default=0.6, help="lowest Jev confidence to trust (see jev_readings.py)")
    args = ap.parse_args()

    kks = pykakasi.kakasi()
    tok = dictionary.Dictionary().create()
    vocab = load_vocab()
    resolver = Resolver(args.min_confidence, debug=bool(args.sentence))
    resolved: dict[str, list[str]] = {}

    def annotate(orig: str, hira: str) -> str:
        """One word: its kanji with the reading in brackets; kana it shares with its reading stays outside."""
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
        return orig[:head] + (f"[{core}|{reading}]" if core and reading else core) + orig[len(orig) - tail :]

    def reading_of(m, previous, following: str) -> str:
        """The hiragana reading of one Sudachi word that holds kanji.

        Sudachi knows the word in its sentence, so it beats kakasi, which reads each chunk alone and gets common
        words wrong (彼 as か, 君 as くん, 入っ as いっ). Its own habits are corrected here.
        """
        surface = m.surface()
        if surface in READING_OVERRIDES:
            return READING_OVERRIDES[surface]
        if surface == "方" and previous is not None:
            # ほう after の, た or an adjective (その方が): "the side"; かた after a verb stem (やり方): "way of".
            tags = previous.part_of_speech()
            side = previous.surface() in ("の", "た", "だ") or tags[0] in ("形容詞", "連体詞") or tags[5].startswith(("連体形", "終止形"))
            return "ほう" if side else "かた"
        if surface == "何":
            return "なに" if following[:1] in NANI_BEFORE else "なん"
        reading = kks_hira(m.reading_form())
        if reading and KANA_ONLY.fullmatch(reading):
            return reading
        return kks_hira("".join(t["hira"] for t in kks.convert(surface)))

    def readings_for(sentence: str, english: str = "") -> list[str]:
        """The kana of each Sudachi word of the sentence (the word itself when it holds no kanji).

        A kanji word starts with the rule-based reading. Where Sudachi, kakasi and the rules disagree about a run of
        kanji words, Jev picks between the candidates from the whole sentence (see jev_readings.py).
        """
        if sentence in resolved:
            return resolved[sentence]
        morphemes = list(tok.tokenize(sentence, tokenizer.Tokenizer.SplitMode.A))
        options: list[list[str]] = []
        for i, m in enumerate(morphemes):
            surface = m.surface()
            if not KANJI.search(surface):
                options.append([surface])
            elif surface in READING_OVERRIDES:
                options.append([READING_OVERRIDES[surface]])
            else:
                nxt = morphemes[i + 1].surface() if i + 1 < len(morphemes) else ""
                own = [
                    reading_of(m, morphemes[i - 1] if i else None, nxt),
                    kks_hira(m.reading_form()),
                    kks_hira("".join(t["hira"] for t in kks.convert(surface))),
                ]
                options.append(list(dict.fromkeys(r for r in own if r and KANA_ONLY.fullmatch(r))))
        chosen = [o[0] for o in options]
        i = 0
        while i < len(morphemes):
            if not KANJI.search(morphemes[i].surface()):
                i += 1
                continue
            j = i
            while j + 1 < len(morphemes) and KANJI.search(morphemes[j + 1].surface()):
                j += 1
            combos = {"".join(c): c for c in itertools.islice(itertools.product(*options[i : j + 1]), MAX_CHOICES + 1)}
            if 1 < len(combos) <= MAX_CHOICES:
                word = "".join(m.surface() for m in morphemes[i : j + 1])
                before = "".join(m.surface() for m in morphemes[:i])
                after = "".join(m.surface() for m in morphemes[j + 1 :])
                sentences = {
                    reading: "".join(chosen[:i]) + reading + "".join(chosen[j + 1 :]) for reading in combos
                }
                pick = resolver.choose(sentence, english, f"{before}【{word}】{after}", sentences)
                if pick in combos:
                    chosen[i : j + 1] = combos[pick]
            i = j + 1
        resolved[sentence] = chosen
        return chosen

    def convert(sentence: str, english: str = "") -> tuple[str, str]:
        """Returns the kana-only text and the original with readings next to each kanji word."""
        kana, annotated = "", ""
        for m, hira in zip(tok.tokenize(sentence, tokenizer.Tokenizer.SplitMode.A), readings_for(sentence, english)):
            surface = m.surface()
            kana += hira
            annotated += annotate(surface, hira) if KANJI.search(surface) else surface
        return kana, annotated

    def kks_hira(katakana: str) -> str:
        return "".join(chr(ord(c) - 0x60) if "ァ" <= c <= "ヶ" else c for c in katakana)

    def marks_for(original: str, kana: str) -> tuple[str, str]:
        """One letter per kana (see the module docs), and the words as surface:dictionary form pairs joined with |.

        Both are empty when Sudachi's words do not add up to the kana.
        """
        out, joined = "", ""
        words: list[str] = []
        morphemes = list(tok.tokenize(original, tokenizer.Tokenizer.SplitMode.A))
        for m, k in zip(morphemes, readings_for(original)):
            surface = m.surface()
            pos = m.part_of_speech()
            letters = ["n"] * len(k)
            if pos[0] == "助詞":
                letters = ["x" if surface in ("は", "へ", "を") and pos[1] in ("係助詞", "格助詞") else "p"] * len(k)
            elif pos[0] == "助動詞":
                letters = ["v"] * len(k)
            elif pos[0] in ("動詞", "形容詞"):
                dictionary_form = m.dictionary_form()
                stem = 0
                while stem < min(len(surface), len(dictionary_form)) and surface[stem] == dictionary_form[stem]:
                    stem += 1
                tail = surface[stem:]
                if stem and tail and not KANJI.search(tail) and len(tail) <= len(k):
                    letters[len(k) - len(tail) :] = ["v"] * len(tail)
            if letters:
                letters[0] = letters[0].upper()
            out += "".join(letters)
            joined += k
            if not PUNCTUATION.fullmatch(k) and pos[0] not in ("補助記号", "空白"):
                lemma = m.dictionary_form()
                words.append(surface if lemma in ("", surface) else f"{surface}:{lemma}")
        return (out, "|".join(words)) if joined == kana else ("", "")

    def explain(sentence: str, english: str) -> None:
        """Prints the candidate readings of each kanji word, asks Jev about the disagreements, shows the result."""
        for m in tok.tokenize(sentence, tokenizer.Tokenizer.SplitMode.A):
            if KANJI.search(m.surface()):
                found = [reading_of(m, None, ""), kks_hira(m.reading_form())]
                print(f"{m.surface()}: rules/Sudachi {' / '.join(dict.fromkeys(found))}")
        kana, annotated = convert(sentence, english)
        print(f"kana: {kana}\nruby: {annotated}")

    if args.sentence:
        explain(args.sentence, args.english)
        return

    jpn = {r[0]: r[2] for r in rows(fetch("jpn")) if len(r) >= 3}
    eng = {r[0]: r[2] for r in rows(fetch("eng")) if len(r) >= 3}
    first_translation: dict[str, str] = {}
    for a, b, *_ in rows(fetch("links")):
        if a in jpn and b in eng and a not in first_translation:
            first_translation[a] = eng[b]

    candidates = []
    for sid, original in jpn.items():
        english = first_translation.get(sid)
        if not english or len(english) > 90:
            continue
        if not (6 <= len(original) <= 34) or original[-1] not in "。？！" or BAD.search(original):
            continue
        candidates.append((original, english))

    random.Random(args.seed).shuffle(candidates)

    def fill() -> tuple[dict[int, list[list[str]]], int]:
        pools: dict[int, list[list[str]]] = {n: [] for n in range(1, 6)}
        seen: set[str] = set()
        skipped = 0
        for original, english in candidates:
            if all(len(p) >= args.per_set for p in pools.values()):
                break
            level = sentence_level(original, tok, vocab)
            if len(pools[level]) >= args.per_set:
                continue
            kana, annotated = convert(original, english)
            if KANJI.search(kana) or not (8 <= len(kana) <= 42) or kana in seen:
                continue
            seen.add(kana)
            marks, words = marks_for(original, kana)
            pools[level].append([kana, annotated, english, marks, words])
            skipped += 0 if marks else 1
        return pools, skipped

    pools, skipped = fill()
    if resolver.pending:
        resolver.fetch()
        resolved.clear()
        pools, skipped = fill()
    if resolver.unasked:
        print(
            f"{resolver.unasked} ambiguous words use the rule-based reading: set TYPESAFE_API_KEY to ask Jev",
            file=sys.stderr,
        )

    target = ROOT / "src" / "data" / "sets"
    target.mkdir(parents=True, exist_ok=True)
    for old in target.glob("ja-*.json"):
        old.unlink()
    for number in range(5, 0, -1):
        path = target / f"ja-n{number}.json"
        path.write_text(json.dumps(pools[number], ensure_ascii=False, separators=(",", ":")), encoding="utf8")
        print(f"{path.relative_to(ROOT)}: {len(pools[number])} sentences")
    print(f"{skipped} sentences without grammar marks")
    gloss = build_gloss(pools)
    gdir = ROOT / "src" / "data" / "gloss"
    gdir.mkdir(parents=True, exist_ok=True)
    (gdir / "ja.json").write_text(json.dumps(gloss, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
    print(f"{len(gloss)} word meanings")


if __name__ == "__main__":
    main()
