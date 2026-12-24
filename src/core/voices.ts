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
