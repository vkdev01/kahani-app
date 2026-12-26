import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeIn, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getLanguage, voicesFor, type Gender, type Voice } from '@/core/voices';
import { previewUri } from '@/lib/preview';

import { Chip, Glass, PressableScale, tap, useEntrance } from './components';
import { C, R, S, SQUIRCLE } from './theme';

type Row = { kind: 'header'; title: string } | { kind: 'voice'; voice: Voice; borrowed: boolean } | { kind: 'auto' };

export function VoicePicker({
  visible,
  language,
  title,
  selected,
  allowAuto,
  autoLabel = 'Auto',
  onSelect,
  onClose,
}: {
  visible: boolean;
  language: string;
  title: string;
  selected?: string;
  allowAuto?: boolean;
  autoLabel?: string;
  onSelect: (voice: string | undefined) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [gender, setGender] = useState<Gender | 'all'>('all');
  const [loading, setLoading] = useState<string>();
  const [playingId, setPlayingId] = useState<string>();
  const [error, setError] = useState<string>();
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  const entrance = useEntrance();

  const rows = useMemo<Row[]>(() => {
    const { own, borrowed } = voicesFor(language);
    const keep = (v: Voice) => gender === 'all' || v.gender === gender;
    const out: Row[] = allowAuto ? [{ kind: 'auto' }] : [];
    const ownRows = own.filter(keep);
    const borrowedRows = borrowed.filter(keep);
    if (ownRows.length) out.push({ kind: 'header', title: `${getLanguage(language).name} voices` }, ...ownRows.map((v) => ({ kind: 'voice' as const, voice: v, borrowed: false })));
    if (borrowedRows.length)
      out.push(
        { kind: 'header', title: own.length ? 'More voices from related languages' : 'Voices from related languages' },
        ...borrowedRows.map((v) => ({ kind: 'voice' as const, voice: v, borrowed: true })),
      );
    return out;
  }, [language, gender, allowAuto]);

  const preview = async (voice: Voice) => {
    tap();
    if (playingId === voice.id && status.playing) {
      player.pause();
      return;
    }
    setError(undefined);
    setLoading(voice.id);
    try {
      const uri = await previewUri(voice.id, language);
      player.replace({ uri });
      player.play();
      setPlayingId(voice.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(undefined);
    }
  };

  const close = () => {
    player.pause();
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={close}>
      <Animated.View entering={entrance(FadeIn.duration(200))} style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Close" />
        <Animated.View entering={entrance(SlideInDown.duration(240).easing(Easing.out(Easing.cubic)))} style={[styles.sheet, { paddingBottom: insets.bottom + S.md }]}>
          <Glass style={[StyleSheet.absoluteFill, styles.sheetGlass]} />
          <View style={styles.grabber} />
          <View style={styles.head}>
            <Text style={styles.title}>{title}</Text>
            <Pressable onPress={close} hitSlop={10}>
              <Text style={styles.done}>Done</Text>
            </Pressable>
          </View>
          <View style={styles.filters}>
            {(['all', 'female', 'male'] as const).map((g) => (
              <Chip key={g} label={g === 'all' ? 'All' : g === 'female' ? 'Female' : 'Male'} selected={gender === g} onPress={() => setGender(g)} />
            ))}
          </View>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <FlatList
            data={rows}
            keyExtractor={(r, i) => (r.kind === 'voice' ? r.voice.id : `${r.kind}${i}`)}
            contentContainerStyle={{ paddingBottom: S.xl }}
            renderItem={({ item }) => {
              if (item.kind === 'header') return <Text style={styles.header}>{item.title}</Text>;
              if (item.kind === 'auto') {
                const on = !selected;
                return (
                  <PressableScale onPress={() => { onSelect(undefined); close(); }} style={[styles.row, on && styles.rowOn]} accessibilityLabel={autoLabel} accessibilityState={{ selected: on }}>
                    <Text style={styles.avatar}>✨</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.name}>{autoLabel}</Text>
                      <Text style={styles.style}>Kahani picks a voice that fits the story</Text>
                    </View>
                    {on ? <Text style={styles.check}>✓</Text> : null}
                  </PressableScale>
                );
              }
              const v = item.voice;
              const on = selected === v.id;
              const isPlaying = playingId === v.id && status.playing;
              return (
                <PressableScale onPress={() => { onSelect(v.id); close(); }} style={[styles.row, on && styles.rowOn]} scaleTo={0.98} accessibilityLabel={`${v.name}, ${v.style || 'general'}${item.borrowed ? `, ${v.tag} voice` : ''}`} accessibilityState={{ selected: on }}>
                  <Text style={styles.avatar}>{v.gender === 'female' ? '👩' : v.gender === 'male' ? '👨' : '🙂'}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.name}>
                      {v.name}
                      {item.borrowed ? <Text style={styles.tag}>  {v.tag.toUpperCase()}</Text> : null}
                    </Text>
                    <Text style={styles.style}>{v.style || 'general'}</Text>
                  </View>
                  <Pressable onPress={() => preview(v)} hitSlop={8} style={styles.play} accessibilityLabel={`Preview ${v.name}`}>
                    {loading === v.id ? <ActivityIndicator color={C.amber} size="small" /> : <Text style={styles.playIcon}>{isPlaying ? '❚❚' : '▶'}</Text>}
                  </Pressable>
                  {on ? <Text style={styles.check}>✓</Text> : null}
                </PressableScale>
              );
            }}
          />
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(3,5,15,0.6)', justifyContent: 'flex-end' },
  sheet: { maxHeight: '82%', borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1, borderColor: C.line, paddingHorizontal: S.lg, ...SQUIRCLE },
  sheetGlass: { borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: C.line, marginTop: S.sm, marginBottom: S.md },
  head: { flexDirection: 'row', alignItems: 'center', marginBottom: S.md },
  title: { flex: 1, color: C.text, fontSize: 20, fontWeight: '800' },
  done: { color: C.amber, fontSize: 16, fontWeight: '700' },
  filters: { flexDirection: 'row', gap: S.sm, marginBottom: S.md },
  error: { color: C.red, marginBottom: S.sm },
  header: { color: C.faint, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1, marginTop: S.md, marginBottom: S.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: S.md, padding: S.md, borderRadius: R.md, marginBottom: 6, backgroundColor: 'rgba(20,26,58,0.72)', borderWidth: 1, borderColor: 'transparent', ...SQUIRCLE },
  rowOn: { borderColor: C.amber, backgroundColor: 'rgba(255,181,71,0.10)' },
  avatar: { fontSize: 24 },
  name: { color: C.text, fontSize: 16, fontWeight: '700' },
  tag: { color: C.faint, fontSize: 11, fontWeight: '700' },
  style: { color: C.sub, fontSize: 13, marginTop: 2, textTransform: 'capitalize' },
  play: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: C.cardHi },
  playIcon: { color: C.amber, fontSize: 14, fontWeight: '800' },
  check: { color: C.amber, fontSize: 18, fontWeight: '800', marginLeft: 4 },
});
