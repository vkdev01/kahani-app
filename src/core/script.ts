import { getGenre, LENGTHS, type LengthId } from './genres.ts';
import { getLanguage, getVoice, voicesFor, type Gender, type Voice } from './voices.ts';

export interface StoryRequest {
  language: string;
  genre: string;
  theme?: string;
  /** Free-text idea; when set it leads and genre/theme only shape the tone. */
  prompt?: string;
  length: LengthId;
  age?: number;
  /** Override the language's default narrator voice. */
  narratorVoice?: string;
  /** Fixed voices for characters, in order of first appearance; the rest are auto-cast. */
  characterVoices?: string[];
  maxCharacters?: number;
}

export interface ScriptLine {
  speaker: string;
  gender?: Gender;
  text: string;
}

export interface CastLine {
  speaker: string;
  text: string;
  voice: string;
  role: 'narrator' | 'character';
}

const TAG_RE = /^\s*\[([^[\]\n]{1,40})\]\s*[:：-]?\s*(.*)$/;

// Models sometimes write these tags in the story's own language.
const TITLE_TAGS = new Set(
  ['title', 'शीर्षक', 'தலைப்பு', 'శీర్షిక', 'ಶೀರ್ಷಿಕೆ', 'শিরোনাম', 'શીર્ષક', 'ਸਿਰਲੇਖ', 'ശീർഷകം', 'ଶୀର୍ଷକ', 'शीर्षकः'].map(
    (s) => s.toLowerCase(),
  ),
);
const NARRATOR_TAGS = new Set(
  [
    'narrator', 'storyteller', 'narration',
    'कथावाचक', 'कथाकार', 'कथा वाचक', 'सूत्रधार', 'निवेदक',
    'বর্ণনাকারী', 'কথক', 'કથાકાર', 'ಕಥೆಗಾರ', 'ನಿರೂಪಕ', 'கதை சொல்பவர்', 'கதைசொல்லி',
    'కథకుడు', 'కథకురాలు', 'ਕਥਾਵਾਚਕ', 'ആഖ്യാതാവ്', 'കഥാകാരൻ', 'କଥକ', 'ବର୍ଣ୍ଣନାକାରୀ',
  ].map((s) => s.toLowerCase()),
);

const GENDER_WORDS: Record<string, Gender> = {
  f: 'female', female: 'female', woman: 'female', girl: 'female', स्त्री: 'female',
  m: 'male', male: 'male', man: 'male', boy: 'male', पुरुष: 'male',
};

export const isNarrator = (speaker: string) => {
  const s = speaker.trim().toLowerCase();
  // Models sometimes half-transliterate the tag, e.g. "narrേറ്റർ".
  return NARRATOR_TAGS.has(s) || s.startsWith('narr');
};
const isTitle = (speaker: string) => TITLE_TAGS.has(speaker.trim().toLowerCase());

export function buildMessages(req: StoryRequest): { role: 'system' | 'user'; content: string }[] {
  const lang = getLanguage(req.language);
  const genre = getGenre(req.genre);
  const length = LENGTHS[req.length];
  const maxChars = req.maxCharacters ?? 3;
  const idea = req.prompt?.trim();
  const opener =
    genre.id === 'auto'
      ? 'You write stories for an audio storytelling app called Kahani.'
      : `You write ${genre.label.toLowerCase()} stories for an audio storytelling app called Kahani.`;
  const system = [
    opener,
    idea
      ? 'The listener gave a story idea. It comes first: keep its characters, setting, plot and tone, even when they differ from the genre. Use the genre only for what the idea leaves open.'
      : '',
    '',
    `Write the whole story in ${lang.name} (${lang.native}), in its own script.`,
    'Reply with ONLY the tagged script, one line per utterance, and nothing else: no markdown, no notes, no numbering.',
    '',
    'Rules:',
    `- Line 1 is: [title] followed by a short story title in ${lang.native}. Keep the tag word itself in English.`,
    '- Every other line is: [speaker] followed by what that speaker says.',
    '- Use exactly [narrator] (in English) for the storyteller. The narrator tells most of the story.',
    `- A character who speaks gets a short name tag written in ${lang.native} script, spelled exactly the same way every time.`,
    '- After a character name add a voice hint: |f for a female voice or |m for a male voice. Example: [मीरा|f] आज मैं चाँद को चिट्ठी लिखूँगी।',
    `- Use at most ${maxChars} speaking characters (the narrator does not count).`,
    `- ${length.lines} lines in total, about ${length.words} words.`,
    `- Tone: ${genre.guidance}`,
    '- Write numbers as words and keep sentences short and easy to read aloud.',
    '- Do not use any other square brackets, tags, emojis or stage directions.',
    req.age ? `- The listener is about ${req.age} years old; keep content right for that age.` : '- Keep it suitable for a family audience.',
  ]
    .filter((l, i, all) => l !== '' || (i > 0 && all[i - 1] !== ''))
    .join('\n');

  const parts: string[] = [];
  if (idea) parts.push(`Story idea: ${idea}`);
  if (req.theme?.trim()) parts.push(`Theme: ${req.theme.trim()}`);
  if (!parts.length) parts.push('Choose your own idea that fits the genre.');
  return [
    { role: 'system', content: system },
    { role: 'user', content: parts.join('\n') },
  ];
}

const clean = (line: string) => line.trim().replace(/^[-*#>\s]+/, '').replace(/^\*+|\*+$/g, '').trim();

function splitTag(tag: string): [string, Gender | undefined] {
  const i = tag.lastIndexOf('|');
  if (i === -1) return [tag.trim(), undefined];
  return [tag.slice(0, i).trim(), GENDER_WORDS[tag.slice(i + 1).trim().toLowerCase()]];
}

/** Parse the model's tagged script. Throws if no speakable lines are found. */
export function parseScript(raw: string): { title: string; lines: ScriptLine[] } {
  let text = raw.trim();
  if (text.startsWith('```')) text = text.replace(/^```[a-zA-Z]*\s*/, '').replace(/\s*```$/, '');
  // Put every tag on its own line, in case the model ran several together.
  text = text.replace(/[ \t]*(\[[^[\]\n]{1,40}\])/g, '\n$1');

  let title = '';
  const lines: ScriptLine[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const line = clean(rawLine);
    if (!line || /^\[\s*\]/.test(line)) continue;
    const m = TAG_RE.exec(line);
    if (m) {
      const [speaker, gender] = splitTag(m[1]);
      // Models occasionally leak a voice hint ("|f") into the spoken text.
      const body = m[2].replace(/\s*\|\s*[fm]\b/gi, '').trim();
      if (isTitle(speaker)) {
        if (!title) title = body;
        continue;
      }
      if (!body) continue;
      lines.push({ speaker: isNarrator(speaker) ? 'narrator' : speaker, gender, text: body });
    } else if (lines.length) {
      lines[lines.length - 1].text = `${lines[lines.length - 1].text} ${line}`.trim();
    } else if (!title) {
      title = line;
    }
  }
  if (!lines.length) throw new Error("No tagged lines found in the model's reply");
  return { title: title || 'Kahani', lines };
}

function styleScore(v: Voice, prefer: string[]): number {
  const i = prefer.findIndex((p) => v.style.split(' ').includes(p));
  return i === -1 ? prefer.length : i;
}

/** Candidate voices for auto-casting, best first: own language before borrowed, preferred styles first. */
export function castingPool(language: string, genreId: string): Voice[] {
  const genre = getGenre(genreId);
  const { own, borrowed } = voicesFor(language);
  const ok = (v: Voice) => !v.style.split(' ').some((s) => genre.avoid.includes(s));
  const rank = (vs: Voice[]) => vs.filter(ok).sort((a, b) => styleScore(a, genre.prefer) - styleScore(b, genre.prefer));
  return [...rank(own), ...rank(borrowed)];
}

/**
 * Give every line a voice. The narrator gets the chosen (or default) narrator voice.
 * Each character gets a distinct voice: fixed picks first, then the best unused voice
 * of the requested gender, borrowing from related languages before breaking gender.
 */
export function assignVoices(lines: ScriptLine[], req: StoryRequest): CastLine[] {
  const lang = getLanguage(req.language);
  const narrator = req.narratorVoice && getVoice(req.narratorVoice) ? req.narratorVoice : lang.narrator;
  const pool = castingPool(req.language, req.genre);
  const fixed = [...(req.characterVoices ?? [])];
  const cast = new Map<string, string>();
  const used = new Set<string>([narrator]);

  const pick = (gender?: Gender): string => {
    const fromFixed = fixed.shift();
    if (fromFixed && getVoice(fromFixed)) return fromFixed;
    const free = pool.filter((v) => !used.has(v.id));
    const match = gender ? free.find((v) => v.gender === gender) : undefined;
    return (match ?? free[0] ?? pool[cast.size % Math.max(pool.length, 1)])?.id ?? narrator;
  };

  return lines.map((ln) => {
    if (ln.speaker === 'narrator') return { speaker: ln.speaker, text: ln.text, voice: narrator, role: 'narrator' };
    let voice = cast.get(ln.speaker);
    if (!voice) {
      voice = pick(ln.gender);
      used.add(voice);
      cast.set(ln.speaker, voice);
    }
    return { speaker: ln.speaker, text: ln.text, voice, role: 'character' };
  });
}
