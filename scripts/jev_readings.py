"""Picks the reading of an ambiguous kanji word with TypeSafe's Jev model, and remembers the answers.

Code finds the candidate readings (Sudachi, kakasi, rules) and owns the question; Jev only chooses between the
candidates it is given, so it can never invent a reading. Answers are cached in scripts/readings-cache.json, which is
committed: a rebuild asks only about words it has not seen, and builds without an API key reuse the cache.

Needs `pip install typesafe-sdk` and TYPESAFE_API_KEY in the environment (console.typesafe.ai) to ask new questions.
"""
import json
import os
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

CACHE_FILE = Path(__file__).resolve().parent / "readings-cache.json"
# Bump when the question changes: answers cached under an older wording are dropped.
PROMPT_VERSION = 2
INSTRUCTIONS = (
    "Each option reads the same sentence aloud in kana, but they read the word between 【 and 】 in `marked.{q}` "
    "differently. Which option is how a native speaker would say this sentence?"
)
KEY_PREFIX = f"v{PROMPT_VERSION} "
WORKERS = 8


def _criteria(options: dict[str, str]) -> dict[str, str]:
    """Each label is the reading of the word; its description is the whole sentence read that way."""
    return {reading: f"the sentence is read: {kana}" for reading, kana in options.items()}


class Resolver:
    def __init__(self, min_confidence: float = 0.6, debug: bool = False):
        self.min_confidence = min_confidence
        # Debug asks Jev at once, ignores the cache and writes nothing; every question is printed with the answer.
        self.debug = debug
        saved = json.loads(CACHE_FILE.read_text("utf8")) if CACHE_FILE.exists() else {}
        self.cache: dict[str, dict] = {k: v for k, v in saved.items() if k.startswith(KEY_PREFIX)}
        self.pending: dict[str, tuple[str, str, str, dict[str, str]]] = {}
        self.unasked = 0
        self.client = self._client()

    @staticmethod
    def _client():
        if not os.environ.get("TYPESAFE_API_KEY"):
            return None
        try:
            from typesafe_sdk import TypeSafeClient
        except ImportError:
            print("TYPESAFE_API_KEY is set but typesafe-sdk is not installed: pip install typesafe-sdk", file=sys.stderr)
            return None
        return TypeSafeClient()

    def choose(self, sentence: str, english: str, marked: str, options: dict[str, str]) -> str | None:
        """The reading Jev picked for this word, or None to keep the rule-based one (unknown or not confident).

        `options` maps each candidate reading of the word to the whole sentence in kana read that way.
        """
        if self.debug:
            return self._explain(sentence, english, marked, options)
        key = f"{KEY_PREFIX}{marked} | {' / '.join(options)}"
        hit = self.cache.get(key)
        if hit:
            return hit["reading"] if hit["confidence"] >= self.min_confidence else None
        if self.client:
            self.pending[key] = (sentence, english, marked, options)
        else:
            self.unasked += 1
        return None

    def _explain(self, sentence: str, english: str, marked: str, options: dict[str, str]) -> str | None:
        print(f"  ask: {marked}")
        for reading, kana in options.items():
            print(f"    {reading}: {kana}")
        if not self.client:
            print("  (no TYPESAFE_API_KEY: not asked, rule-based reading kept)")
            return None
        from typesafe_sdk import Choice

        state = {"sentence": sentence, "english": english, "marked": {"q0": marked}}
        question = Choice(instructions=INSTRUCTIONS.format(q="q0"), criteria=_criteria(options))
        answer = self.client.system_one(state, {"q0": question}).choices["q0"]
        odds = ", ".join(f"{o} {p:.2f}" for o, p in sorted(answer.probabilities.items(), key=lambda kv: -kv[1]))
        trusted = answer.confidence >= self.min_confidence
        print(f"  jev: {answer.choice} (confidence {answer.confidence:.2f}; {odds})")
        print(f"  -> {'uses Jev' if trusted else f'below {self.min_confidence}, rule-based reading kept'}")
        return answer.choice if trusted else None

    def fetch(self) -> None:
        """Asks Jev about every word queued by choose(), one request per sentence, and saves the answers."""
        from typesafe_sdk import Choice, TypeSafeAPIError

        by_sentence: dict[tuple[str, str], list[tuple[str, str, dict[str, str]]]] = {}
        for key, (sentence, english, marked, options) in self.pending.items():
            by_sentence.setdefault((sentence, english), []).append((key, marked, options))

        def ask(item: tuple[tuple[str, str], list[tuple[str, str, dict[str, str]]]]) -> None:
            (sentence, english), words = item
            ids = {f"q{i}": w for i, w in enumerate(words)}
            state = {"sentence": sentence, "english": english, "marked": {q: w[1] for q, w in ids.items()}}
            questions = {
                q: Choice(instructions=INSTRUCTIONS.format(q=q), criteria=_criteria(w[2]))
                for q, w in ids.items()
            }
            try:
                response = self.client.system_one(state, questions)
            except TypeSafeAPIError as error:
                print(f"skipped one sentence ({error})", file=sys.stderr)
                return
            for q, (key, _, _) in ids.items():
                answer = response.choices[q]
                self.cache[key] = {"reading": answer.choice, "confidence": round(answer.confidence, 2)}

        print(f"asking Jev about {len(self.pending)} words in {len(by_sentence)} sentences...", file=sys.stderr)
        with ThreadPoolExecutor(WORKERS) as pool:
            list(pool.map(ask, by_sentence.items()))
        self.pending.clear()
        self.save()

    def save(self) -> None:
        CACHE_FILE.write_text(json.dumps(self.cache, ensure_ascii=False, indent=1, sort_keys=True) + "\n", "utf8")
