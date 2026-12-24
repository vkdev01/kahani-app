export interface Genre {
  id: string;
  label: string;
  emoji: string;
  guidance: string;
  /** Voice styles to prefer when auto-casting characters, best first. */
  prefer: string[];
  /** Voice styles never auto-cast for this genre. */
  avoid: string[];
  themes: string[];
}

const NO_DARK = ['suspense', 'recovery', 'banking', 'insurance', 'kyc', 'sales', 'news', 'market'];

export const GENRES: Genre[] = [
  {
    id: 'auto',
    label: 'From my idea',
    emoji: '✨',
    guidance: 'Match the tone, mood and kind of story the idea asks for (funny, spooky, epic, gentle, and so on).',
    prefer: ['stories', 'narration', 'character', 'kids', 'conversational', 'conversation'],
    avoid: ['recovery', 'banking', 'insurance', 'kyc', 'sales', 'market'],
    themes: [],
  },
  {
    id: 'bedtime',
    label: 'Bedtime',
    emoji: '🌙',
    guidance: 'Calm, warm and sleepy. No violence, nothing scary, no cliffhanger. End with the hero asleep and the moon or stars watching over.',
    prefer: ['kids', 'stories', 'narration', 'companion', 'conversation', 'conversational'],
    avoid: NO_DARK,
    themes: ['Friendship', 'The moon and stars', 'A brave little animal', 'Kindness', 'A cozy rainy night'],
  },
  {
    id: 'adventure',
    label: 'Adventure',
    emoji: '🗺️',
    guidance: 'An exciting journey with a clear goal, a challenge, teamwork and a satisfying win. Keep danger mild and age-appropriate.',
    prefer: ['stories', 'kids', 'character', 'narration', 'sports', 'social'],
    avoid: ['recovery', 'banking', 'insurance', 'kyc', 'sales', 'market'],
    themes: ['Treasure hunt', 'Jungle expedition', 'Journey to the mountains', 'Lost in a magic forest', 'Ocean voyage'],
  },
  {
    id: 'funny',
    label: 'Funny',
    emoji: '😄',
    guidance: 'Light, silly and full of playful mix-ups, funny dialogue and a cheerful ending.',
    prefer: ['kids', 'social', 'character', 'reels', 'conversational'],
    avoid: NO_DARK,
    themes: ['A talking pet', 'The day everything went upside down', 'A clumsy wizard', 'Grandpa’s silly inventions', 'School picnic chaos'],
  },
  {
    id: 'mythology',
    label: 'Mythology',
    emoji: '🪔',
    guidance: 'A retelling inspired by Indian mythology and folklore, respectful in tone, ending with a clear lesson.',
    prefer: ['devotional', 'documentary', 'narration', 'stories'],
    avoid: ['recovery', 'banking', 'insurance', 'kyc', 'sales', 'market', 'social', 'reels'],
    themes: ['Young Krishna', 'Ganesha’s wisdom', 'Hanuman’s leap', 'Tales of Panchatantra', 'Vikram and Betaal'],
  },
  {
    id: 'moral',
    label: 'Moral',
    emoji: '🌱',
    guidance: 'A simple story that teaches a value through what the characters do, with the lesson said gently at the end.',
    prefer: ['narration', 'stories', 'kids', 'edtech', 'conversational'],
    avoid: NO_DARK,
    themes: ['Honesty', 'Sharing', 'Patience', 'Helping others', 'Hard work pays off'],
  },
  {
    id: 'mystery',
    label: 'Mystery',
    emoji: '🔍',
    guidance: 'A curious puzzle with clues and a clever reveal. A little spooky is fine, but never gory or frightening for children.',
    prefer: ['suspense', 'stories', 'narration', 'character'],
    avoid: ['recovery', 'banking', 'insurance', 'kyc', 'sales', 'market'],
    themes: ['The missing laddoo', 'Footprints in the garden', 'The secret attic', 'Who rang the temple bell?', 'The vanishing kite'],
  },
  {
    id: 'spooky',
    label: 'Spooky',
    emoji: '👻',
    guidance: 'Eerie and suspenseful, with real chills, creepy sounds and a scary twist, pitched to the listener’s age. No gore or graphic violence.',
    prefer: ['suspense', 'stories', 'character', 'narration', 'latenight'],
    avoid: ['recovery', 'banking', 'insurance', 'kyc', 'sales', 'market', 'kids', 'reels'],
    themes: ['The haunted haveli', 'The zombie next door', 'Ghost on the night train', 'The whispering well', 'The midnight doll'],
  },
];

/** Genres offered when building a story from options ('auto' only makes sense with a written idea). */
export const BUILD_GENRES = GENRES.filter((g) => g.id !== 'auto');

export const LENGTHS = {
  short: { label: 'Short', lines: '8 to 12', words: '90 to 140' },
  medium: { label: 'Medium', lines: '14 to 20', words: '150 to 230' },
  long: { label: 'Long', lines: '22 to 30', words: '250 to 350' },
} as const;

export type LengthId = keyof typeof LENGTHS;

const BY_ID = new Map(GENRES.map((g) => [g.id, g]));
export const getGenre = (id: string): Genre => BY_ID.get(id) ?? BUILD_GENRES[0];
