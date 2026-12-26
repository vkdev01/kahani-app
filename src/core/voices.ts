import { RAW_VOICES } from './voice-data.ts';

export type Gender = 'female' | 'male';

export interface Voice {
  id: string;
  /** Persona first name, e.g. "Ritu". */
  name: string;
  /** Style words from the id, e.g. "kids", "narration". */
  style: string;
  /** Language tag from the id: hi, en, enhi, ta, ... */
  tag: string;
  gender?: Gender;
}

export interface Language {
  code: string;
  name: string;
  native: string;
  /** Voice tags native to the language, best first. */
  tags: string[];
  /** Related tags to borrow from when the language has no (or too few) voices of a gender. */
  borrow: string[];
  narrator: string;
}

const titleCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const VOICES: Voice[] = RAW_VOICES.map(([id, tag, gender]) => {
  const [name, , ...style] = id.split('_');
  return {
    id,
    name: titleCase(name),
    style: style.join(' '),
    tag,
    gender: gender === 'unknown' ? undefined : gender,
  };
});

const BY_ID = new Map(VOICES.map((v) => [v.id, v]));
export const getVoice = (id: string): Voice | undefined => BY_ID.get(id);

// Malayalam and Odia have no voices of their own in this SDK version; bulbul:v4-flash
// speaks them correctly with voices borrowed from related languages.
export const LANGUAGES: Language[] = [
  { code: 'hi-IN', name: 'Hindi', native: 'हिन्दी', tags: ['hi', 'enhi'], borrow: ['mr'], narrator: 'roopa_hi_narration' },
  { code: 'en-IN', name: 'English', native: 'English', tags: ['en', 'enhi'], borrow: [], narrator: 'aditi_en_stories' },
  { code: 'bn-IN', name: 'Bengali', native: 'বাংলা', tags: ['bn'], borrow: ['hi'], narrator: 'roopa_bn_conversational' },
  { code: 'ta-IN', name: 'Tamil', native: 'தமிழ்', tags: ['ta'], borrow: ['te', 'kn'], narrator: 'gokul_ta_narration' },
  { code: 'te-IN', name: 'Telugu', native: 'తెలుగు', tags: ['te'], borrow: ['kn', 'ta'], narrator: 'kavitha_te_narration' },
  { code: 'kn-IN', name: 'Kannada', native: 'ಕನ್ನಡ', tags: ['kn'], borrow: ['te', 'ta'], narrator: 'chaitra_kn_narration' },
  { code: 'ml-IN', name: 'Malayalam', native: 'മലയാളം', tags: [], borrow: ['te', 'kn', 'ta'], narrator: 'kavitha_te_narration' },
  { code: 'mr-IN', name: 'Marathi', native: 'मराठी', tags: ['mr'], borrow: ['hi'], narrator: 'mrunal_mr_narration' },
  { code: 'gu-IN', name: 'Gujarati', native: 'ગુજરાતી', tags: ['gu'], borrow: ['hi'], narrator: 'pooja_gu_conversational' },
  { code: 'pa-IN', name: 'Punjabi', native: 'ਪੰਜਾਬੀ', tags: ['pa'], borrow: ['hi'], narrator: 'harpreet_pa_narration' },
  { code: 'od-IN', name: 'Odia', native: 'ଓଡ଼ିଆ', tags: [], borrow: ['bn', 'hi'], narrator: 'roopa_bn_conversational' },
];

const LANG_BY_CODE = new Map(LANGUAGES.map((l) => [l.code, l]));

export function getLanguage(code: string): Language {
  const lang = LANG_BY_CODE.get(code);
  if (!lang) throw new Error(`Unsupported language ${code}`);
  return lang;
}

/** Voices that speak the language: its own first, then borrowed ones. */
export function voicesFor(code: string): { own: Voice[]; borrowed: Voice[] } {
  const lang = getLanguage(code);
  const own = lang.tags.flatMap((t) => VOICES.filter((v) => v.tag === t));
  const borrowed = lang.borrow.flatMap((t) => VOICES.filter((v) => v.tag === t));
  return { own, borrowed };
}

/** Text-to-speech models the app can speak with (ids must match the voice ids sent). */
export const TTS_MODELS = [
  { id: 'bulbul:v4-flash', label: 'Bulbul v4 Flash', sub: '222 voices · default' },
  { id: 'bulbul:v3', label: 'Bulbul v3', sub: '37 voices' },
] as const;

// bulbul:v3 has 37 short speaker names; bulbul:v4-flash voice ids do not work on it.
const V3_SPEAKERS: Record<Gender, readonly string[]> = {
  female: ['ishita', 'kavitha', 'kavya', 'neha', 'pooja', 'priya', 'ritu', 'roopa', 'rupali', 'shreya', 'shruti', 'simran', 'suhani', 'tanya'],
  male: ['aayan', 'aditya', 'advait', 'amit', 'anand', 'ashutosh', 'dev', 'gokul', 'kabir', 'manan', 'mani', 'mohit', 'rahul', 'ratan', 'rehan', 'rohan', 'shubh', 'soham', 'sumit', 'sunny', 'tarun', 'varun', 'vijay'],
};

const personaOf = (voiceId: string) => voiceId.split('_')[0];

const v3Pool = (voiceId: string): readonly string[] => {
  const gender = getVoice(voiceId)?.gender;
  return gender ? V3_SPEAKERS[gender] : [...V3_SPEAKERS.female, ...V3_SPEAKERS.male];
};

/**
 * The speaker id to send for this TTS model. bulbul:v4-flash takes the voice id as it is;
 * on bulbul:v3 the same persona name is used when v3 has it, otherwise a v3 voice of the
 * same gender picked from the id. Speakers in `taken` are avoided.
 */
export function speakerForModel(voiceId: string, model: string, taken: ReadonlySet<string> = new Set()): string {
  if (model !== 'bulbul:v3') return voiceId;
  const pool = v3Pool(voiceId);
  const name = personaOf(voiceId);
  if (pool.includes(name) && !taken.has(name)) return name;
  const free = pool.filter((s) => !taken.has(s));
  const from = free.length ? free : pool;
  let hash = 0;
  for (let i = 0; i < voiceId.length; i++) hash = (hash * 31 + voiceId.charCodeAt(i)) >>> 0;
  return from[hash % from.length];
}

/** Speakers for a whole story: voices that differ in the cast stay different on every model. */
export function speakersForCast(voiceIds: readonly string[], model: string): Map<string, string> {
  const ids = [...new Set(voiceIds)];
  const speakers = new Map<string, string>();
  const taken = new Set<string>();
  const give = (id: string, speaker: string) => {
    speakers.set(id, speaker);
    taken.add(speaker);
  };
  // Personas the model really has go first, so a stand-in never takes their voice.
  for (const id of ids) {
    const name = personaOf(id);
    if (model === 'bulbul:v3' && v3Pool(id).includes(name) && !taken.has(name)) give(id, name);
  }
  for (const id of ids) if (!speakers.has(id)) give(id, speakerForModel(id, model, taken));
  return speakers;
}

/** Display name for a voice id, or for a bare bulbul:v3 speaker name. */
export const voiceName = (id: string): string => getVoice(id)?.name ?? titleCase(id);
