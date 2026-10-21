/**
 * Short grammar notes for the particles and endings that sentences are marked with (see grammar.ts).
 * `pieces` finds them in a sentence, `findNote` looks up what to teach about each.
 */
import { toHiragana } from './kana';

export type Kind = 'particle' | 'ending' | 'sound';
export type NoteLanguage = 'ja' | 'ko';

export interface Example {
  text: string;
  english: string;
}

export interface Note {
  language: NoteLanguage;
  kind: Kind;
  /** Spellings this note covers, in the script of the sentences (hiragana for Japanese). */
  keys: string[];
  /** What is shown on the chip and as the heading, for example "は" or "은 / 는". */
  title: string;
  /** Short name: "topic marker". */
  name: string;
  /** What it does. */
  says: string;
  /** How to use it. */
  use: string;
  examples: Example[];
}

const note = (
  language: NoteLanguage,
  kind: Kind,
  keys: string,
  title: string,
  name: string,
  says: string,
  use: string,
  examples: Array<[string, string]>,
): Note => ({
  language,
  kind,
  keys: keys.split(' '),
  title,
  name,
  says,
  use,
  examples: examples.map(([text, english]) => ({ text, english })),
});

const ja = (...a: [Kind, string, string, string, string, string, Array<[string, string]>]): Note => note('ja', ...a);
const ko = (...a: [Kind, string, string, string, string, string, Array<[string, string]>]): Note => note('ko', ...a);

export const NOTES: readonly Note[] = [
  ja(
    'particle',
    'は',
    'は',
    'topic marker',
    'Marks what the sentence is about. Written は, said wa.',
    'Put it after the topic. The rest of the sentence says something about it. It also contrasts: "this one, at least".',
    [
      ['わたしは がくせいです。', 'I am a student.'],
      ['きょうは あついです。', 'Today is hot.'],
    ],
  ),
  ja(
    'particle',
    'が',
    'が',
    'subject marker',
    'Marks who or what does the action or has the quality, often new information.',
    'Use it after the subject, and with いる, ある, すき, ほしい and can-do verbs. It answers "who?" or "which?".',
    [
      ['ねこが います。', 'There is a cat.'],
      ['わたしは ねこが すきです。', 'I like cats.'],
    ],
  ),
  ja(
    'particle',
    'を',
    'を',
    'object marker',
    'Marks what the action is done to. Written を, said o.',
    'Put it after the direct object, before the verb. It is also used for the place you move through.',
    [
      ['みずを のみます。', 'I drink water.'],
      ['はしを わたります。', 'I cross the bridge.'],
    ],
  ),
  ja(
    'particle',
    'に',
    'に',
    'target, time, place',
    'Points to where something goes, when it happens, or where something exists.',
    'After a destination (いく, くる), a point in time (ろくじに), a person receiving (ともだちに あげる), or the place of いる and ある.',
    [
      ['がっこうに いきます。', 'I go to school.'],
      ['ろくじに おきます。', 'I get up at six.'],
    ],
  ),
  ja(
    'particle',
    'で',
    'で',
    'place of action, means',
    'Marks where an action happens, or what it is done with.',
    'After the place of an action (not of existence), or after a tool, vehicle or material. Also gives a reason: "because of".',
    [
      ['レストランで たべます。', 'I eat at a restaurant.'],
      ['バスで いきます。', 'I go by bus.'],
    ],
  ),
  ja(
    'particle',
    'の',
    'の',
    'possessive, linking',
    'Links two nouns: belonging, kind or description.',
    'Put it between nouns, A の B: B that belongs to or relates to A. It can also stand for a noun that is understood: "mine".',
    [
      ['わたしの ほん', 'my book'],
      ['にほんごの せんせい', 'a Japanese teacher'],
    ],
  ),
  ja(
    'particle',
    'も',
    'も',
    'also',
    'Means "also" or "too". It replaces は, が or を.',
    'Put it where は, が or を would be. With a question word and a negative it means "none".',
    [
      ['わたしも いきます。', 'I will go too.'],
      ['なにも たべません。', 'I eat nothing.'],
    ],
  ),
  ja(
    'particle',
    'へ',
    'へ',
    'direction',
    'Marks the direction of a movement. Written へ, said e.',
    'After a place you head towards, with いく, くる, かえる. Close to に, but about the direction rather than the goal.',
    [
      ['にほんへ いきます。', 'I go to Japan.'],
      ['いえへ かえります。', 'I go home.'],
    ],
  ),
  ja(
    'particle',
    'と',
    'と',
    'and, with, quoting',
    'Joins nouns ("and"), marks a partner ("with"), or closes a quotation.',
    'A と B lists exactly those. After a person it means doing something together. After a quote it goes before いう or おもう.',
    [
      ['ともだちと あそびます。', 'I play with a friend.'],
      ['りんごと みかん', 'an apple and a mandarin'],
    ],
  ),
  ja(
    'particle',
    'や',
    'や',
    'and (among others)',
    'Lists examples, with more that are not named.',
    'A や B means A, B and so on. Unlike と, the list is not complete.',
    [['りんごや みかんを かいました。', 'I bought apples, mandarins and so on.']],
  ),
  ja(
    'particle',
    'か',
    'か',
    'question',
    'Turns a sentence into a question, or means "or".',
    'Put it at the end of a polite sentence. Between two nouns it means "or".',
    [
      ['たべますか。', 'Will you eat?'],
      ['コーヒーか おちゃ', 'coffee or tea'],
    ],
  ),
  ja(
    'particle',
    'よ',
    'よ',
    'sentence-end: telling',
    'Tells the listener something they may not know.',
    'Put it at the end of a sentence to assert or advise, in a friendly way.',
    [['おいしいですよ。', 'It is delicious, you know.']],
  ),
  ja(
    'particle',
    'ね',
    'ね',
    'sentence-end: agreement',
    'Asks for agreement or confirms what you both see.',
    'Put it at the end to mean "right?" or "isn\'t it".',
    [['いい てんきですね。', "Nice weather, isn't it."]],
  ),
  ja(
    'particle',
    'から',
    'から',
    'from, because',
    'Means "from" with a place or time, or "because" after a clause.',
    'After a start point (ごじから). After a full sentence it gives the reason, which then comes first.',
    [
      ['ごじから はじまります。', 'It starts at five.'],
      ['あついから まどを あけます。', 'It is hot, so I open the window.'],
    ],
  ),
  ja('particle', 'まで', 'まで', 'until, as far as', 'Marks the end point of time or distance.', 'Pair it with から: A から B まで.', [
    ['ごじまで はたらきます。', 'I work until five.'],
  ]),
  ja('particle', 'より', 'より', 'than', 'Marks what something is compared with.', 'A は B より adjective: A is more adjective than B.', [
    ['これは それより やすいです。', 'This is cheaper than that.'],
  ]),
  ja(
    'particle',
    'ので',
    'ので',
    'because',
    'Gives a reason, a little softer and more objective than から.',
    'After a plain-form clause. With a noun or な-adjective use なので.',
    [['あめなので いえに います。', 'Because it rains, I stay home.']],
  ),
  ja(
    'particle',
    'のに',
    'のに',
    'although',
    'Says the result is unexpected.',
    'After a plain-form clause; the second part runs against what you would expect.',
    [['べんきょうしたのに わかりません。', 'Although I studied, I do not understand.']],
  ),
  ja(
    'particle',
    'けど けれど けれども',
    'けど',
    'but',
    'Joins two clauses with a contrast, or softens a statement.',
    'After a clause. Casual speech uses けど, writing uses けれど.',
    [['たかいけど かいます。', 'It is expensive, but I will buy it.']],
  ),
  ja(
    'particle',
    'でも',
    'でも',
    'but, even',
    'Starts a sentence with "but", or attaches to a noun as "even" or "or something".',
    'At the start of a sentence for contrast. After a noun it softens a suggestion: おちゃでも のみませんか.',
    [['でも わたしは いきます。', 'But I will go.']],
  ),
  ja('particle', 'だけ', 'だけ', 'only', 'Means "only" or "just".', 'After the word it limits.', [
    ['みずだけ のみます。', 'I drink only water.'],
  ]),
  ja(
    'particle',
    'しか',
    'しか',
    'only (with a negative)',
    'Means "nothing but". The verb must be negative.',
    'After the word, then a negative verb.',
    [['みずしか のみません。', 'I drink nothing but water.']],
  ),
  ja('particle', 'ばかり', 'ばかり', 'nothing but', 'Means "only", often with a hint of too much.', 'After a noun or after a て-form.', [
    ['ゲームばかり しています。', 'I do nothing but play games.'],
  ]),

  ja(
    'ending',
    'です',
    'です',
    'polite "is"',
    'The polite copula: "is", "am", "are".',
    'After a noun or an adjective to make the sentence polite.',
    [
      ['わたしは がくせいです。', 'I am a student.'],
      ['この ほんは おもしろいです。', 'This book is interesting.'],
    ],
  ),
  ja('ending', 'でした', 'でした', 'polite past "was"', 'The polite past of です.', 'After a noun or an い-adjective for "was".', [
    ['きのうは あめでした。', 'Yesterday it rained.'],
  ]),
  ja(
    'ending',
    'だ',
    'だ',
    'plain "is"',
    'The plain copula, for casual speech and writing.',
    'After a noun or a な-adjective. Often dropped in speech.',
    [['これは ほんだ。', 'This is a book.']],
  ),
  ja(
    'ending',
    'ます',
    'ます',
    'polite verb ending',
    'Makes a verb polite, present or future.',
    'Replace る with ます on ichidan verbs; on godan verbs change the last sound to the い-row and add ます.',
    [
      ['まいにち ほんを よみます。', 'I read a book every day.'],
      ['あした いきます。', 'I will go tomorrow.'],
    ],
  ),
  ja('ending', 'ました', 'ました', 'polite past', 'The polite past of a verb.', 'The ます stem plus ました.', [
    ['きのう えいがを みました。', 'I watched a movie yesterday.'],
  ]),
  ja(
    'ending',
    'ません',
    'ません',
    'polite negative',
    'The polite negative of a verb.',
    'The ます stem plus ません. The past is ませんでした.',
    [['にくを たべません。', 'I do not eat meat.']],
  ),
  ja('ending', 'ましょう', 'ましょう', 'let us', 'Invites someone to do something together.', 'The ます stem plus ましょう.', [
    ['いっしょに いきましょう。', 'Let us go together.'],
  ]),
  ja(
    'ending',
    'ない',
    'ない',
    'negative',
    'The plain negative of a verb or adjective.',
    'On verbs, the あ-row form plus ない. On い-adjectives, くない.',
    [
      ['たべない', 'I do not eat.'],
      ['たかくない', 'It is not expensive.'],
    ],
  ),
  ja('ending', 'なかった', 'なかった', 'negative past', 'The plain past of ない: "did not".', 'ない becomes なかった.', [
    ['いかなかった', 'I did not go.'],
  ]),
  ja(
    'ending',
    'た',
    'た',
    'plain past',
    'The plain past of a verb or adjective.',
    'The た-form of a verb follows the same sound changes as the て-form (かった, のんだ, いった).',
    [
      ['ほんを よんだ。', 'I read a book.'],
      ['たのしかった。', 'It was fun.'],
    ],
  ),
  ja(
    'ending',
    'て で',
    'て',
    'て-form',
    'Joins verbs and clauses, makes requests, and builds many grammar patterns.',
    'Verb て-form + ください is a request. Verb て-form + いる is an ongoing action.',
    [
      ['おきて ごはんを たべる。', 'I get up and eat.'],
      ['ちょっと まってください。', 'Please wait a moment.'],
    ],
  ),
  ja(
    'ending',
    'ている でいる',
    'ている',
    'ongoing, state',
    'Says an action is in progress, or a state that lasts.',
    'て-form plus いる. For some verbs it describes a result: けっこんしている is "married".',
    [
      ['ほんを よんでいる。', 'I am reading a book.'],
      ['とうきょうに すんでいる。', 'I live in Tokyo.'],
    ],
  ),
  ja(
    'ending',
    'たい',
    'たい',
    'want to',
    'Says the speaker wants to do something.',
    'The ます stem plus たい. The object can take が or を.',
    [['すしを たべたい。', 'I want to eat sushi.']],
  ),
  ja(
    'ending',
    'よう',
    'よう',
    'let us, will',
    'The volitional form: "let us" or "I intend to".',
    'Ichidan verbs: drop る, add よう. Godan verbs change to the お-row and add う.',
    [['もう ねよう。', 'Let us sleep now.']],
  ),
  ja('ending', 'れば', 'れば', 'if', 'The conditional: "if".', 'Change the last sound to the え-row and add ば.', [
    ['いけば わかります。', 'If you go, you will see.'],
  ]),
  ja('ending', 'たら', 'たら', 'if, when', 'A conditional made from the past form: "if" or "when".', 'The た-form plus ら.', [
    ['あめが ふったら いきません。', 'If it rains, I will not go.'],
  ]),

  ko(
    'particle',
    '은 는',
    '은 / 는',
    'topic marker',
    'Marks what the sentence is about, and contrasts.',
    '는 after a vowel, 은 after a consonant (batchim).',
    [
      ['저는 학생입니다.', 'I am a student.'],
      ['이 책은 재미있어요.', 'This book is interesting.'],
    ],
  ),
  ko(
    'particle',
    '이 가',
    '이 / 가',
    'subject marker',
    'Marks the subject, often new information.',
    '가 after a vowel, 이 after a consonant. It answers "who?".',
    [
      ['비가 와요.', 'It is raining.'],
      ['친구가 왔어요.', 'A friend came.'],
    ],
  ),
  ko(
    'particle',
    '을 를',
    '을 / 를',
    'object marker',
    'Marks what the action is done to.',
    '를 after a vowel, 을 after a consonant. Before the verb.',
    [
      ['물을 마셔요.', 'I drink water.'],
      ['영화를 봐요.', 'I watch a movie.'],
    ],
  ),
  ko(
    'particle',
    '에',
    '에',
    'target, time, place',
    'Marks a destination, a point in time, or where something is.',
    'After a place you go to or a time. 에 있다 means "is at".',
    [
      ['학교에 가요.', 'I go to school.'],
      ['세 시에 만나요.', 'We meet at three.'],
    ],
  ),
  ko(
    'particle',
    '에서',
    '에서',
    'place of action, from',
    'Marks where an action happens, or where it starts from.',
    'After the place of an action. Also "from" a place.',
    [
      ['집에서 공부해요.', 'I study at home.'],
      ['서울에서 왔어요.', 'I came from Seoul.'],
    ],
  ),
  ko('particle', '의', '의', 'possessive', 'Links two nouns: A의 B is B of A.', 'Often dropped in speech. Said e when it is a particle.', [
    ['친구의 책', "my friend's book"],
  ]),
  ko(
    'particle',
    '도',
    '도',
    'also',
    'Means "also" or "too". It replaces 은/는, 이/가 and 을/를.',
    'Put it where the other particle would be.',
    [['저도 가요.', 'I go too.']],
  ),
  ko(
    'particle',
    '와 과 하고',
    '와 / 과 / 하고',
    'and, with',
    'Joins nouns, or marks a partner.',
    '와 after a vowel, 과 after a consonant; 하고 works after either and is more spoken.',
    [['친구와 영화를 봐요.', 'I watch a movie with a friend.']],
  ),
  ko(
    'particle',
    '로 으로',
    '(으)로',
    'by means of, towards',
    'Marks a tool or way, or a direction.',
    '로 after a vowel or ㄹ, 으로 after other consonants.',
    [['버스로 가요.', 'I go by bus.']],
  ),
  ko('particle', '부터', '부터', 'from (time)', 'Marks a start in time or order.', 'Pair it with 까지: 부터 … 까지.', [
    ['아홉 시부터 열 시까지 일해요.', 'I work from nine to ten.'],
  ]),
  ko('particle', '까지', '까지', 'until, to', 'Marks the end point.', 'After a time or a place.', [
    ['집까지 걸어요.', 'I walk to my house.'],
  ]),
  ko(
    'particle',
    '한테 에게 께',
    '한테 / 에게',
    'to (a person)',
    'Marks the person who receives.',
    '한테 is spoken, 에게 is written, 께 is honorific.',
    [['친구한테 전화해요.', 'I call a friend.']],
  ),
  ko('particle', '만', '만', 'only', 'Means "only".', 'After the word it limits.', [['물만 마셔요.', 'I drink only water.']]),
  ko('particle', '보다', '보다', 'than', 'Marks what something is compared with.', 'A은 B보다 adjective: A is more so than B.', [
    ['이게 저것보다 커요.', 'This is bigger than that.'],
  ]),
  ko('particle', '처럼', '처럼', 'like', 'Means "like" or "as".', 'After a noun.', [['아이처럼 웃어요.', 'He laughs like a child.']]),

  ko(
    'ending',
    '요',
    '요',
    'polite ending',
    'Makes a sentence polite and informal.',
    'Added to the 해요-style verb forms such as 가요, 먹어요. A rising voice makes it a question.',
    [['어디 가요?', 'Where are you going?']],
  ),
  ko(
    'ending',
    '습니다 ㅂ니다 니다',
    '습니다 / ㅂ니다',
    'formal ending',
    'The formal polite ending, used in news, work and speeches.',
    '습니다 after a consonant stem, ㅂ니다 after a vowel stem. Questions use 습니까 / ㅂ니까.',
    [
      ['감사합니다.', 'Thank you.'],
      ['밥을 먹습니다.', 'I eat a meal.'],
    ],
  ),
  ko('ending', '입니다', '입니다', 'formal "is"', 'The formal "is", "am", "are".', 'After a noun. The casual form is 이에요 / 예요.', [
    ['저는 학생입니다.', 'I am a student.'],
  ]),
  ko(
    'ending',
    '이에요 예요',
    '이에요 / 예요',
    'polite "is"',
    'The polite "is", "am", "are".',
    '예요 after a vowel, 이에요 after a consonant.',
    [['이것은 책이에요.', 'This is a book.']],
  ),
  ko(
    'ending',
    '아요 어요 해요',
    '아요 / 어요',
    'polite present',
    'The polite present of a verb or adjective.',
    '아요 after ㅏ or ㅗ stems, 어요 after others, 해요 for 하다.',
    [
      ['날씨가 좋아요.', 'The weather is nice.'],
      ['공부해요.', 'I study.'],
    ],
  ),
  ko('ending', '았 었 였', '았 / 었', 'past', 'Marks the past tense.', 'Goes between the stem and the ending: 먹었어요 "ate".', [
    ['어제 영화를 봤어요.', 'I watched a movie yesterday.'],
  ]),
  ko(
    'ending',
    '겠',
    '겠',
    'will, intention',
    "Marks the speaker's will or a guess.",
    'Between the stem and the ending: 먹겠습니다 "I will eat".',
    [['잘 먹겠습니다.', 'I will eat well.']],
  ),
  ko('ending', '고', '고', 'and, and then', 'Connects two actions or states.', 'Stem plus 고.', [
    ['밥을 먹고 가요.', 'I eat and then go.'],
  ]),
  ko('ending', '지만', '지만', 'but', 'Connects two clauses with a contrast.', 'Stem plus 지만.', [
    ['비싸지만 좋아요.', 'It is expensive, but good.'],
  ]),
  ko(
    'ending',
    '는데 은데 ㄴ데',
    '는데',
    'background, but',
    'Gives background, or a mild contrast.',
    'Verb stem plus 는데; adjectives take (으)ㄴ데.',
    [['비가 오는데 우산이 없어요.', 'It is raining, and I have no umbrella.']],
  ),
  ko(
    'ending',
    '니까 으니까',
    '(으)니까',
    'because',
    'Gives a reason, often leading to a suggestion.',
    'Stem plus (으)니까, then the result.',
    [['비가 오니까 집에 있어요.', 'It is raining, so I stay home.']],
  ),
  ko('ending', '면 으면', '(으)면', 'if', 'The conditional: "if" or "when".', 'Stem plus (으)면.', [
    ['시간이 있으면 와요.', 'Come if you have time.'],
  ]),
  ko(
    'ending',
    '세요 으세요',
    '(으)세요',
    'honorific, please',
    'The polite honorific, used for requests and for respected people.',
    'Stem plus (으)세요.',
    [['앉으세요.', 'Please sit down.']],
  ),
  ko('ending', '야 이야', '야 / 이야', 'casual "is"', 'The casual "is", used with friends.', '야 after a vowel, 이야 after a consonant.', [
    ['나는 인간이야.', 'I am human.'],
  ]),
];

export interface Piece {
  /** The marked text as it is written in the sentence. */
  text: string;
  kind: Kind;
  /** Index of its first character in the sentence text, and how many characters it covers. */
  at: number;
  len: number;
}

const kindOf = (letter: string): Kind | null => {
  const l = letter.toLowerCase();
  return l === 'p' || l === 'x' ? 'particle' : l === 'v' ? 'ending' : null;
};

/** The particles and endings a marked sentence contains, in order. An upper-case mark starts a new piece. */
export function pieces(text: string, marks: string | undefined): Piece[] {
  if (!marks) return [];
  const chars = Array.from(text);
  const letters = Array.from(marks);
  if (chars.length !== letters.length) return [];
  const out: Piece[] = [];
  let i = 0;
  while (i < chars.length) {
    const kind = kindOf(letters[i] as string);
    if (!kind) {
      i++;
      continue;
    }
    let j = i + 1;
    while (j < chars.length && kindOf(letters[j] as string) === kind && letters[j] === (letters[j] as string).toLowerCase()) j++;
    const piece = chars.slice(i, j).join('');
    out.push({ text: piece, kind, at: i, len: j - i });
    i = j;
  }
  return out;
}

const INDEX = new Map<string, Note>();
for (const n of NOTES) for (const key of n.keys) INDEX.set(`${n.language}:${n.kind}:${key}`, n);

/** The note for a marked piece. Endings also match by their start, so ましょうか finds ましょう. */
export function findNote(language: NoteLanguage, piece: Piece): Note | null {
  const text = language === 'ja' ? toHiragana(piece.text) : piece.text;
  const exact = INDEX.get(`${language}:${piece.kind}:${text}`);
  if (exact) return exact;
  if (piece.kind !== 'ending') return null;
  for (let n = Array.from(text).length - 1; n >= 1; n--) {
    const found = INDEX.get(`${language}:ending:${Array.from(text).slice(0, n).join('')}`);
    if (found) return found;
  }
  return null;
}

/** Every note that applies to a sentence, in the order they appear. */
export function notesFor(language: NoteLanguage, text: string, marks: string | undefined): Note[] {
  const found: Note[] = [];
  for (const piece of pieces(text, marks)) {
    const n = findNote(language, piece);
    if (n && !found.includes(n)) found.push(n);
  }
  return found;
}
