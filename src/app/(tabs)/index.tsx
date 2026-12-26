import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, LinearTransition } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BUILD_GENRES, GENRES, getGenre, LENGTHS, type LengthId } from '@/core/genres';
import { getLanguage, getVoice, LANGUAGES } from '@/core/voices';
import { startStory } from '@/lib/jobs';
import { savePrefs, useSettings } from '@/lib/settings';
import { Banner, Chip, GradientButton, PressableScale, Section, Title, useEntrance } from '@/ui/components';
import { C, GRADIENTS, R, S, SQUIRCLE } from '@/ui/theme';
import { VoicePicker } from '@/ui/voice-picker';

type Mode = 'prompt' | 'build';
const AGES = [3, 5, 7, 9, 12];
const MAX_CHARACTERS = 3;

export default function CreateScreen() {
  const entrance = useEntrance();
  const { apiKey, prefs } = useSettings();
  const [mode, setModeState] = useState<Mode>('build');
  const [genre, setGenre] = useState('bedtime');
  const [theme, setTheme] = useState<string>();
  const [customTheme, setCustomTheme] = useState('');
  const [prompt, setPrompt] = useState('');
  const [length, setLength] = useState<LengthId>('medium');
  const [age, setAge] = useState<number | undefined>(5);
  const [narrator, setNarrator] = useState<string>();
  const [characters, setCharacters] = useState<(string | undefined)[]>([undefined, undefined, undefined]);
  const [picker, setPicker] = useState<{ slot: 'narrator' | number } | null>(null);

  const language = prefs.language;
  const lang = getLanguage(language);
  const g = getGenre(genre);
  const chosenTheme = customTheme.trim() || theme;
  const canGo = !!apiKey && (mode === 'build' || prompt.trim().length > 2);

  // A written idea should lead, so Quick idea starts on "From my idea"; Build has no such option.
  const setMode = (m: Mode) => {
    setModeState(m);
    if (m === 'prompt') setGenre('auto');
    else if (genre === 'auto') setGenre('bedtime');
  };

  const changeLanguage = (code: string) => {
    setNarrator(undefined);
    setCharacters([undefined, undefined, undefined]);
    savePrefs({ language: code }).catch(() => {});
  };

  const go = () => {
    const fixed = characters.filter((c): c is string => !!c);
    const id = startStory({
      language,
      genre,
      theme: mode === 'build' ? chosenTheme : undefined,
      prompt: mode === 'prompt' ? prompt : undefined,
      length,
      age,
      narratorVoice: narrator,
      characterVoices: fixed.length ? fixed : undefined,
      maxCharacters: MAX_CHARACTERS,
    });
    router.push({ pathname: '/story/[id]', params: { id } });
  };

  const voiceLabel = (id?: string) => {
    const v = id ? getVoice(id) : undefined;
    return v ? `${v.name} · ${v.style || v.tag}` : 'Auto';
  };

  return (
    <LinearGradient colors={GRADIENTS.night} style={{ flex: 1 }}>
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <Animated.View entering={entrance(FadeInDown.duration(500))} style={styles.hero}>
              <Text style={styles.moon}>🌙</Text>
              <Title>Kahani</Title>
              <Text style={styles.tagline}>Stories in 11 Indian languages, with a voice for every character.</Text>
            </Animated.View>

            {!apiKey ? (
              <Banner text="Add your Sarvam API key to start making stories." action="Settings" onPress={() => router.navigate('/settings')} />
            ) : null}

            <View style={styles.segment}>
              {(['build', 'prompt'] as const).map((m) => (
                <PressableScale key={m} onPress={() => setMode(m)} style={[styles.segmentItem, mode === m && styles.segmentOn]} scaleTo={0.97}>
                  <Text style={[styles.segmentText, mode === m && { color: C.text }]}>{m === 'build' ? '🧩  Build it' : '✍️  Quick idea'}</Text>
                </PressableScale>
              ))}
            </View>

            {mode === 'prompt' ? (
              <Animated.View entering={entrance(FadeIn.duration(250))} exiting={FadeOut.duration(150)}>
                <Section title="What should the story be about?" hint="Write in any language. Your idea sets the story; pick a genre only to steer the mood.">
                  <TextInput
                    value={prompt}
                    onChangeText={setPrompt}
                    placeholder="A shy elephant who wants to be friends with the moon…"
                    placeholderTextColor={C.faint}
                    multiline
                    style={styles.prompt}
                    maxLength={400}
                  />
                </Section>
              </Animated.View>
            ) : null}

            <Section title="Language" delay={60}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
                {LANGUAGES.map((l) => (
                  <Chip key={l.code} label={l.native} sub={l.name} selected={l.code === language} onPress={() => changeLanguage(l.code)} />
                ))}
              </ScrollView>
            </Section>

            <Section title="Genre" delay={120}>
              <View style={styles.wrap}>
                {(mode === 'prompt' ? GENRES : BUILD_GENRES).map((x) => (
                  <Chip key={x.id} label={`${x.emoji} ${x.label}`} selected={x.id === genre} onPress={() => { setGenre(x.id); setTheme(undefined); }} />
                ))}
              </View>
            </Section>

            {mode === 'build' ? (
              <Animated.View layout={LinearTransition} entering={entrance(FadeIn.duration(250))}>
                <Section title="Theme" hint="Pick one, write your own, or leave it to Kahani." delay={180}>
                  <View style={styles.wrap}>
                    {g.themes.map((t) => (
                      <Chip key={t} label={t} selected={!customTheme.trim() && theme === t} onPress={() => { setCustomTheme(''); setTheme(theme === t ? undefined : t); }} />
                    ))}
                  </View>
                  <TextInput value={customTheme} onChangeText={setCustomTheme} placeholder="Or your own theme…" placeholderTextColor={C.faint} style={styles.input} maxLength={80} />
                </Section>
              </Animated.View>
            ) : null}

            <Section title="Length" delay={240}>
              <View style={styles.wrap}>
                {(Object.keys(LENGTHS) as LengthId[]).map((k) => (
                  <Chip key={k} label={LENGTHS[k].label} sub={`${LENGTHS[k].lines} lines`} selected={k === length} onPress={() => setLength(k)} />
                ))}
              </View>
            </Section>

            <Section title="Listener’s age" delay={280}>
              <View style={styles.wrap}>
                {AGES.map((a) => (
                  <Chip key={a} label={`${a}+`} selected={age === a} onPress={() => setAge(age === a ? undefined : a)} />
                ))}
              </View>
            </Section>

            <Section title="Voices" hint={`Narrator and up to ${MAX_CHARACTERS} characters, in order of appearance.`} delay={320}>
              <View style={styles.voices}>
                <VoiceRow icon="📖" label="Narrator" value={voiceLabel(narrator ?? lang.narrator)} onPress={() => setPicker({ slot: 'narrator' })} />
                {characters.map((c, i) => (
                  <VoiceRow key={i} icon={['🧒', '🦁', '🌟'][i]} label={`Character ${i + 1}`} value={voiceLabel(c)} onPress={() => setPicker({ slot: i })} />
                ))}
              </View>
            </Section>

            <Animated.View entering={entrance(FadeInDown.delay(380).duration(400))}>
              <GradientButton label="Tell me a story" icon="✨" onPress={go} disabled={!canGo} />
              <Text style={styles.cost}>
                About ₹{length === 'short' ? '1–2' : length === 'medium' ? '2–3' : '3–5'} of Sarvam credits per story
              </Text>
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>

      <VoicePicker
        visible={!!picker}
        language={language}
        title={picker?.slot === 'narrator' ? 'Narrator voice' : `Character ${typeof picker?.slot === 'number' ? picker.slot + 1 : ''} voice`}
        selected={picker?.slot === 'narrator' ? narrator ?? lang.narrator : typeof picker?.slot === 'number' ? characters[picker.slot] : undefined}
        allowAuto={picker?.slot !== 'narrator'}
        onSelect={(v) => {
          if (picker?.slot === 'narrator') setNarrator(v);
          else if (typeof picker?.slot === 'number') setCharacters((cs) => cs.map((c, i) => (i === picker.slot ? v : c)));
        }}
        onClose={() => setPicker(null)}
      />
    </LinearGradient>
  );
}

function VoiceRow({ icon, label, value, onPress }: { icon: string; label: string; value: string; onPress: () => void }) {
  return (
    <PressableScale onPress={onPress} style={styles.voiceRow} scaleTo={0.98} accessibilityLabel={`${label}: ${value}`}>
      <Text style={styles.voiceIcon}>{icon}</Text>
      <Text style={styles.voiceLabel}>{label}</Text>
      <Text style={styles.voiceValue} numberOfLines={1}>{value}</Text>
      <Text style={styles.chev}>›</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: S.lg, paddingBottom: 140 },
  hero: { alignItems: 'center', marginTop: S.md, marginBottom: S.xl },
  moon: { fontSize: 44, marginBottom: S.xs },
  tagline: { color: C.sub, fontSize: 15, textAlign: 'center', marginTop: S.sm, maxWidth: 300, lineHeight: 21 },
  segment: { flexDirection: 'row', backgroundColor: C.card, borderRadius: R.pill, padding: 4, marginBottom: S.xl, borderWidth: 1, borderColor: C.line },
  segmentItem: { flex: 1, paddingVertical: 11, borderRadius: R.pill, alignItems: 'center' },
  segmentOn: { backgroundColor: C.cardHi },
  segmentText: { color: C.sub, fontWeight: '700', fontSize: 15 },
  row: { gap: S.sm, paddingRight: S.lg },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm },
  prompt: { minHeight: 110, color: C.text, fontSize: 16, lineHeight: 23, padding: S.lg, borderRadius: R.lg, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, textAlignVertical: 'top', ...SQUIRCLE },
  input: { marginTop: S.md, color: C.text, fontSize: 15, paddingHorizontal: S.lg, paddingVertical: 12, borderRadius: R.md, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, ...SQUIRCLE },
  voices: { gap: S.sm },
  voiceRow: { flexDirection: 'row', alignItems: 'center', gap: S.md, padding: S.md, borderRadius: R.md, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, ...SQUIRCLE },
  voiceIcon: { fontSize: 20 },
  voiceLabel: { color: C.sub, fontSize: 14, width: 92 },
  voiceValue: { flex: 1, color: C.text, fontSize: 15, fontWeight: '600', textTransform: 'capitalize' },
  chev: { color: C.faint, fontSize: 22 },
  cost: { color: C.faint, fontSize: 12, textAlign: 'center', marginTop: S.md },
});
