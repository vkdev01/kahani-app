import assert from 'node:assert/strict';
import { test } from 'node:test';

import { generateStory } from '../src/core/generate.ts';
import { GENRES } from '../src/core/genres.ts';
import { assignVoices, buildMessages, castingPool, parseScript } from '../src/core/script.ts';
import { tts } from '../src/core/sarvam.ts';
import { getVoice, LANGUAGES, speakerForModel, speakersForCast, VOICES, voicesFor } from '../src/core/voices.ts';
import { buildWav, durationSeconds, joinWavs, parseWav } from '../src/core/wav.ts';

const tone = (samples: number, value = 1000) => {
  const data = new Uint8Array(samples * 2);
  const view = new DataView(data.buffer);
  for (let i = 0; i < samples; i++) view.setInt16(i * 2, value, true);
  return buildWav({ sampleRate: 24000, channels: 1, bitsPerSample: 16 }, data);
};

test('parses tags, hints, fences, continuations and a narrator alias', () => {
  const { title, lines } = parseScript(
    '```\n[title] चाँद की चिट्ठी\n[कथावाचक] एक गाँव था।\nवहाँ मीरा रहती थी।\n- **[मीरा|f]: चलो!**\n[] \n```',
  );
  assert.equal(title, 'चाँद की चिट्ठी');
  assert.deepEqual(lines, [
    { speaker: 'narrator', gender: undefined, text: 'एक गाँव था। वहाँ मीरा रहती थी।' },
    { speaker: 'मीरा', gender: 'female', text: 'चलो!' },
  ]);
});

test('a title tag written in the story language is the title, not a character', () => {
  const { title, lines } = parseScript('[தலைப்பு] நிலா முயல்\n[narrator] ஒரு இரவு.');
  assert.equal(title, 'நிலா முயல்');
  assert.equal(lines.length, 1);
  assert.equal(lines[0].speaker, 'narrator');
});

test('parse throws when nothing is tagged', () => {
  assert.throws(() => parseScript('just prose'), /No tagged lines/);
});

test('splits tags run together on one line and maps a garbled narrator tag', () => {
  const { lines: leaked } = parseScript('[narrator] Mira and Leo. |f They lived in a rocket.');
  assert.equal(leaked[0].text, 'Mira and Leo. They lived in a rocket.');
  const { title, lines } = parseScript('[title] കഥ [narrator] ഒന്ന്. [ചിന്നു|m] രണ്ട്. [narrേറ്റർ|m] മൂന്ന്.');
  assert.equal(title, 'കഥ');
  assert.deepEqual(
    lines.map((l) => [l.speaker, l.text]),
    [['narrator', 'ഒന്ന്.'], ['ചിന്നു', 'രണ്ട്.'], ['narrator', 'മൂന്ന്.']],
  );
});

test('every catalog voice id is unique and every language has a narrator and voices', () => {
  assert.equal(new Set(VOICES.map((v) => v.id)).size, VOICES.length);
  for (const lang of LANGUAGES) {
    assert.ok(getVoice(lang.narrator), `${lang.code} narrator ${lang.narrator}`);
    const { own, borrowed } = voicesFor(lang.code);
    assert.ok(own.length + borrowed.length >= 3, `${lang.code} has voices`);
  }
});

test('bedtime never auto-casts suspense or call-centre voices', () => {
  for (const lang of LANGUAGES) {
    for (const v of castingPool(lang.code, 'bedtime')) {
      assert.ok(!/suspense|recovery|banking|sales|kyc/.test(v.style), `${lang.code}: ${v.id}`);
    }
  }
});

test('Tamil female character borrows a female voice instead of a male suspense voice', () => {
  const cast = assignVoices(
    [
      { speaker: 'narrator', text: 'a' },
      { speaker: 'அம்மா', gender: 'female', text: 'b' },
      { speaker: 'காம்கர்', gender: 'male', text: 'c' },
    ],
    { language: 'ta-IN', genre: 'bedtime', length: 'short' },
  );
  assert.equal(cast[0].voice, 'gokul_ta_narration');
  assert.equal(getVoice(cast[1].voice)?.gender, 'female');
  assert.equal(getVoice(cast[2].voice)?.gender, 'male');
  assert.ok(!cast[2].voice.includes('suspense'));
});

test('characters keep one distinct voice each; fixed picks and narrator override apply', () => {
  const cast = assignVoices(
    [
      { speaker: 'narrator', text: '1' },
      { speaker: 'A', gender: 'male', text: '2' },
      { speaker: 'B', gender: 'female', text: '3' },
      { speaker: 'A', text: '4' },
    ],
    { language: 'hi-IN', genre: 'funny', length: 'short', narratorVoice: 'simran_hi_narration', characterVoices: ['kunal_hi_kids'] },
  );
  assert.equal(cast[0].voice, 'simran_hi_narration');
  assert.equal(cast[1].voice, 'kunal_hi_kids');
  assert.equal(cast[3].voice, 'kunal_hi_kids');
  assert.notEqual(cast[2].voice, cast[1].voice);
  assert.equal(getVoice(cast[2].voice)?.gender, 'female');
});

test('prompt carries language, genre, length, prompt and theme', () => {
  const [sys, user] = buildMessages({ language: 'mr-IN', genre: 'mystery', length: 'long', theme: 'Lost kite', prompt: 'A cat detective', age: 7 });
  assert.match(sys.content, /Marathi \(मराठी\)/);
  assert.match(sys.content, /22 to 30 lines/);
  assert.match(sys.content, new RegExp(GENRES.find((g) => g.id === 'mystery')!.guidance.slice(0, 20)));
  assert.match(sys.content, /about 7 years old/);
  assert.equal(user.content, 'Story idea: A cat detective\nTheme: Lost kite');
});

test('a written idea leads over the genre; without one there is no such instruction', () => {
  const withIdea = buildMessages({ language: 'en-IN', genre: 'auto', length: 'short', prompt: 'a horror story of a zombie' });
  assert.match(withIdea[0].content, /It comes first: keep its characters, setting, plot and tone/);
  assert.match(withIdea[0].content, /^You write stories for an audio/);
  assert.equal(withIdea[1].content, 'Story idea: a horror story of a zombie');
  const built = buildMessages({ language: 'en-IN', genre: 'bedtime', length: 'short', theme: 'Kindness' });
  assert.doesNotMatch(built[0].content, /It comes first/);
  assert.match(built[0].content, /^You write bedtime stories/);
});

test('spooky casts suspense voices; bedtime still never does', () => {
  assert.ok(castingPool('hi-IN', 'spooky').slice(0, 3).some((v) => v.style.includes('suspense')));
  assert.ok(!castingPool('hi-IN', 'bedtime').some((v) => v.style.includes('suspense')));
});

test('joins WAVs with gaps and reports start times', () => {
  const { wav, starts, seconds } = joinWavs([tone(24000), tone(12000)], 500);
  const info = parseWav(wav);
  assert.equal(info.sampleRate, 24000);
  assert.deepEqual(starts, [0, 1.5]);
  assert.equal(seconds, 2);
  assert.equal(durationSeconds(info), 2);
});

test('generateStory runs the whole pipeline with Sarvam stubbed', async () => {
  const calls: string[] = [];
  const fetchImpl = (async (url: string, init: any) => {
    const body = JSON.parse(init.body);
    calls.push(url.replace('https://api.sarvam.ai', ''));
    if (url.endsWith('/v2/chat/completions')) {
      return new Response(JSON.stringify({ choices: [{ message: { content: '[title] T\n[narrator] one\n[Raju|m] two\n[narrator] three' } }] }));
    }
    assert.ok(body.speaker && body.text);
    return new Response(JSON.stringify({ audios: [btoa(String.fromCharCode(...tone(2400)))] }));
  }) as typeof fetch;

  const stages: string[] = [];
  const story = await generateStory({ apiKey: 'k', fetchImpl }, { language: 'hi-IN', genre: 'bedtime', length: 'short' }, (p) => stages.push(p.stage));
  assert.equal(story.title, 'T');
  assert.equal(story.lines.length, 3);
  assert.equal(calls.filter((c) => c === '/text-to-speech').length, 3);
  assert.deepEqual([...new Set(stages)], ['writing', 'voicing', 'mixing', 'done']);
  assert.ok(Math.abs(story.seconds - (0.3 + 0.35 * 2)) < 1e-9);
});

test('bulbul:v3 gets a v3 speaker name; v4-flash keeps the voice id', () => {
  assert.equal(speakerForModel('roopa_hi_narration', 'bulbul:v4-flash'), 'roopa_hi_narration');
  assert.equal(speakerForModel('roopa_hi_narration', 'bulbul:v3'), 'roopa');
  assert.equal(speakerForModel('ritu_hi_kids', 'bulbul:v3'), 'ritu');
  // A v4-only persona falls back to a v3 voice, the same one every time.
  const fallback = speakerForModel('kunal_hi_kids', 'bulbul:v3');
  assert.equal(fallback, speakerForModel('kunal_hi_kids', 'bulbul:v3'));
  assert.ok(!fallback.includes('_'));
  // Different characters do not all collapse onto one v3 voice.
  const ids = ['kunal_hi_kids', 'chhavi_hi_kids', 'kabir_hi_conversational', 'simran_hi_conversation'];
  assert.ok(new Set(ids.map((id) => speakerForModel(id, 'bulbul:v3'))).size >= 2);
});

test('bulbul:v3 keeps gender: dev and advait are male voices', () => {
  assert.equal(speakerForModel('dev_en_conversational', 'bulbul:v3'), 'dev');
  assert.equal(speakerForModel('advait_hi_character', 'bulbul:v3'), 'advait');
  const female = VOICES.filter((v) => v.gender === 'female').map((v) => speakerForModel(v.id, 'bulbul:v3'));
  assert.ok(!female.includes('dev') && !female.includes('advait'));
});

test('voices that differ in a cast stay different on bulbul:v3', () => {
  const genders = [['female', 'male', 'female'], ['male', 'female', 'male'], ['female', 'female', 'female'], ['male', 'male', 'male']] as const;
  for (const { code } of LANGUAGES) {
    for (const { id: genre } of GENRES) {
      for (const g of genders) {
        const lines = [{ speaker: 'narrator', text: 'a' }, ...g.map((gender, i) => ({ speaker: `c${i}`, gender, text: 'b' }))];
        const ids = [...new Set(assignVoices(lines, { language: code, genre, length: 'short' }).map((l) => l.voice))];
        const speakers = speakersForCast(ids, 'bulbul:v3');
        assert.equal(new Set(speakers.values()).size, ids.length, `${code} ${genre}: ${[...speakers].join(' ')}`);
      }
    }
  }
});

test('a bulbul:v3 story records the speakers that are actually used', async () => {
  const sent: string[] = [];
  const fetchImpl = (async (url: string, init: any) => {
    const body = JSON.parse(init.body);
    if (url.endsWith('/v2/chat/completions')) {
      return new Response(JSON.stringify({ choices: [{ message: { content: '[title] T\n[narrator] a\n[Amma|f] b' } }] }));
    }
    sent.push(body.speaker);
    return new Response(JSON.stringify({ audios: [btoa(String.fromCharCode(...tone(2400)))] }));
  }) as typeof fetch;
  const story = await generateStory(
    { apiKey: 'k', fetchImpl, ttsModel: 'bulbul:v3' },
    { language: 'ta-IN', genre: 'bedtime', length: 'short', characterVoices: ['chaitra_kn_narration'] },
  );
  assert.deepEqual(story.lines.map((l) => l.voice), sent);
  assert.equal(sent[0], 'gokul');
  assert.notEqual(sent[1], 'dev');
});

test('tts sends the mapped speaker when the voice model is bulbul:v3', async () => {
  let sent: any;
  const fetchImpl = (async (_url: string, init: any) => {
    sent = JSON.parse(init.body);
    return new Response(JSON.stringify({ audios: [btoa(String.fromCharCode(...tone(2400)))] }));
  }) as typeof fetch;
  await tts({ apiKey: 'k', fetchImpl, ttsModel: 'bulbul:v3' }, 'नमस्ते', { languageCode: 'hi-IN', speaker: 'roopa_hi_narration' });
  assert.equal(sent.model, 'bulbul:v3');
  assert.equal(sent.speaker, 'roopa');
});
