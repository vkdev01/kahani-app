import Constants from 'expo-constants';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DEFAULT_CHAT_MODEL, DEFAULT_TTS_MODEL, verifyKey } from '@/core/sarvam';
import { LANGUAGES, TTS_MODELS } from '@/core/voices';
import { deleteAllStories, libraryBytes, useLibrary } from '@/lib/library';
import { maskKey, saveApiKey, savePrefs, sarvamConfig, useSettings } from '@/lib/settings';
import { Card, Chip, GhostButton, GradientButton, Section, Title, useEntrance } from '@/ui/components';
import { C, GRADIENTS, S } from '@/ui/theme';

type Check = { state: 'idle' } | { state: 'checking' } | { state: 'ok' } | { state: 'error'; message: string };

const CHAT_MODELS = [
  { id: DEFAULT_CHAT_MODEL, label: 'Sarvam 105B Chat', sub: 'fast · default' },
  { id: 'sarvam-105b', label: 'Sarvam 105B', sub: 'thinks first · slower' },
  { id: 'glm5.3-flash', label: 'GLM 5.3 Flash', sub: 'open-weight · thinks first' },
  { id: 'deepseekv4.1-flash-1214', label: 'DeepSeek v4.1 Flash', sub: 'open-weight · thinks first' },
  { id: 'gemma4', label: 'Gemma 4', sub: 'open-weight' },
];

export default function SettingsScreen() {
  const entrance = useEntrance();
  const { apiKey, prefs } = useSettings();
  const stories = useLibrary();
  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState(!apiKey);
  const [reveal, setReveal] = useState(false);
  const [check, setCheck] = useState<Check>({ state: 'idle' });
  const ttsModel = prefs.ttsModel || DEFAULT_TTS_MODEL;

  const saveKey = async () => {
    const key = draft.trim();
    if (!key) return;
    setCheck({ state: 'checking' });
    try {
      await verifyKey({ ...sarvamConfig(), apiKey: key });
      await saveApiKey(key);
      setDraft('');
      setEditing(false);
      setCheck({ state: 'ok' });
    } catch (e) {
      setCheck({ state: 'error', message: e instanceof Error ? e.message : String(e) });
    }
  };

  const removeKey = () =>
    Alert.alert('Remove your API key?', 'You’ll need to add it again to make new stories. Saved stories stay.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => { saveApiKey(''); setEditing(true); setCheck({ state: 'idle' }); } },
    ]);

  const clearLibrary = () =>
    Alert.alert('Delete all stories?', 'This can’t be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete all', style: 'destructive', onPress: deleteAllStories },
    ]);

  const mb = (libraryBytes() / 1024 / 1024).toFixed(1);

  return (
    <LinearGradient colors={GRADIENTS.night} style={{ flex: 1 }}>
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            <Title style={{ fontSize: 30, marginTop: S.md, marginBottom: S.xl }}>Settings</Title>

            <Section title="Sarvam API key" hint="Stored in this phone’s secure keychain. Requests go straight to api.sarvam.ai.">
              <Card>
                {editing ? (
                  <Animated.View entering={entrance(FadeIn.duration(200))}>
                    <View style={styles.keyRow}>
                      <TextInput
                        value={draft}
                        onChangeText={(t) => { setDraft(t); setCheck({ state: 'idle' }); }}
                        placeholder="sk_…"
                        placeholderTextColor={C.faint}
                        secureTextEntry={!reveal}
                        autoCapitalize="none"
                        autoCorrect={false}
                        style={styles.keyInput}
                        onSubmitEditing={saveKey}
                        accessibilityLabel="Sarvam API key"
                      />
                      <Pressable onPress={() => setReveal((r) => !r)} hitSlop={8}>
                        <Text style={styles.link}>{reveal ? 'Hide' : 'Show'}</Text>
                      </Pressable>
                    </View>
                    <GradientButton label={check.state === 'checking' ? 'Checking…' : 'Save & verify'} onPress={saveKey} loading={check.state === 'checking'} disabled={!draft.trim()} style={{ marginTop: S.md }} />
                    {apiKey ? <GhostButton label="Cancel" onPress={() => { setEditing(false); setDraft(''); setCheck({ state: 'idle' }); }} style={{ marginTop: S.sm }} /> : null}
                  </Animated.View>
                ) : (
                  <View style={styles.keyRow}>
                    <Text style={styles.dot}>●</Text>
                    <Text style={styles.masked}>{maskKey(apiKey)}</Text>
                    <Pressable onPress={() => setEditing(true)} hitSlop={8}>
                      <Text style={styles.link}>Change</Text>
                    </Pressable>
                    <Pressable onPress={removeKey} hitSlop={8}>
                      <Text style={[styles.link, { color: C.red }]}>Remove</Text>
                    </Pressable>
                  </View>
                )}
                {check.state === 'ok' ? <Text style={styles.ok}>✓ Key works and is saved</Text> : null}
                {check.state === 'error' ? <Text style={styles.err}>{check.message}</Text> : null}
                {check.state === 'checking' ? <ActivityIndicator style={{ marginTop: S.sm }} color={C.amber} /> : null}
              </Card>
              <Pressable onPress={() => Linking.openURL('https://indus.sarvam.ai/key-management')} hitSlop={6}>
                <Text style={[styles.link, { marginTop: S.md }]}>Get a key at indus.sarvam.ai ↗</Text>
              </Pressable>
            </Section>

            <Section title="Default language">
              <View style={styles.wrap}>
                {LANGUAGES.map((l) => (
                  <Chip key={l.code} label={l.native} selected={prefs.language === l.code} onPress={() => savePrefs({ language: l.code })} />
                ))}
              </View>
            </Section>

            <Section title="Story writer" hint="The model that writes the script, served by Sarvam.">
              <View style={styles.wrap}>
                {CHAT_MODELS.map((m) => (
                  <Chip key={m.id} label={m.label} sub={m.sub} selected={prefs.chatModel === m.id} onPress={() => savePrefs({ chatModel: m.id })} />
                ))}
              </View>
            </Section>

            <Section title="Voice model" hint="Bulbul v4 Flash has 222 voices; v3 has 37, so on v3 some voices are replaced by another of the same gender.">
              <View style={styles.wrap}>
                {TTS_MODELS.map((m) => (
                  <Chip
                    key={m.id}
                    label={m.label}
                    sub={m.sub}
                    selected={ttsModel === m.id}
                    onPress={() => savePrefs({ ttsModel: m.id === DEFAULT_TTS_MODEL ? '' : m.id })}
                  />
                ))}
              </View>
            </Section>

            <Section title="Storage">
              <Card style={styles.storage}>
                <Text style={styles.storageText}>
                  {stories.length} {stories.length === 1 ? 'story' : 'stories'} · {mb} MB
                </Text>
                {stories.length ? (
                  <Pressable onPress={clearLibrary} hitSlop={8}>
                    <Text style={[styles.link, { color: C.red }]}>Delete all</Text>
                  </Pressable>
                ) : null}
              </Card>
            </Section>

            <Text style={styles.footer}>
              Kahani {Constants.expoConfig?.version ?? ''} · Built with Sarvam AI{'\n'}Story text by {CHAT_MODELS.find((m) => m.id === prefs.chatModel)?.label ?? prefs.chatModel} · Voices by Bulbul
            </Text>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: S.lg, paddingBottom: 140 },
  keyRow: { flexDirection: 'row', alignItems: 'center', gap: S.md },
  keyInput: { flex: 1, color: C.text, fontSize: 16, paddingVertical: 10, fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }) },
  link: { color: C.amber, fontWeight: '700', fontSize: 15 },
  dot: { color: C.green, fontSize: 12 },
  masked: { flex: 1, color: C.text, fontSize: 16, fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }) },
  ok: { color: C.green, marginTop: S.md, fontWeight: '600' },
  err: { color: C.red, marginTop: S.md, lineHeight: 20 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm },
  storage: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  storageText: { color: C.text, fontSize: 15 },
  footer: { color: C.faint, fontSize: 12, textAlign: 'center', marginTop: S.lg, lineHeight: 18 },
});
