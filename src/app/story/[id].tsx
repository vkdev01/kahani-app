import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View, type LayoutChangeEvent, type ScrollViewInstance } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInUp, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getGenre } from '@/core/genres';
import { getLanguage, voiceName } from '@/core/voices';
import { downloadStory, shareStory } from '@/lib/export';
import { cancelStory, startStory, useJob } from '@/lib/jobs';
import { deleteStory, storyAudioUri, useStory, type SavedStory } from '@/lib/library';
import { Banner, fmtTime, GhostButton, Glass, GradientButton, PressableScale, ProgressBar, tap, useEntrance } from '@/ui/components';
import { C, F, GRADIENTS, R, S, SPEAKER_COLORS, SQUIRCLE } from '@/ui/theme';

// Opened from a link or after a reload there is no screen to go back to.
const closeScreen = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function StoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const story = useStory(id);
  const job = useJob(id);

  return (
    <LinearGradient colors={GRADIENTS.night} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
        <View style={styles.topBar}>
          <Pressable onPress={closeScreen} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close">
            <Text style={styles.close}>✕</Text>
          </Pressable>
        </View>
        {story ? <Player story={story} /> : job ? <Generating id={id} /> : <Missing />}
      </SafeAreaView>
    </LinearGradient>
  );
}

function Missing() {
  return (
    <View style={styles.center}>
      <Text style={styles.muted}>This story isn’t here anymore.</Text>
    </View>
  );
}

const STAGE_TEXT = {
  writing: 'The storyteller is writing…',
  voicing: 'Giving every character a voice…',
  mixing: 'Stitching it all together…',
  done: 'Ready!',
};

function Generating({ id }: { id: string }) {
  const entrance = useEntrance();
  const job = useJob(id)!;
  const { progress, error, request } = job;
  const lang = getLanguage(request.language);
  const pulse = useSharedValue(1);
  useEffect(() => {
    pulse.set(withRepeat(withSequence(withTiming(1.15, { duration: 900 }), withTiming(1, { duration: 900 })), -1));
  }, [pulse]);
  const moonStyle = useAnimatedStyle(() => ({ transform: [{ scale: pulse.get() }] }));
  const fraction = progress.stage === 'writing' ? 0.08 : progress.total ? 0.1 + 0.85 * (progress.voiced / progress.total) : 0.1;

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.bigEmoji}>🌧️</Text>
        <Text style={styles.errorTitle}>The story got lost on the way</Text>
        <Text style={styles.errorText}>{error}</Text>
        <View style={styles.actions}>
          <GhostButton label="Back" onPress={() => { cancelStory(id); closeScreen(); }} />
          <GradientButton
            label="Try again"
            icon="↻"
            style={{ flex: 1 }}
            onPress={() => {
              cancelStory(id);
              const next = startStory(request);
              router.replace({ pathname: '/story/[id]', params: { id: next } });
            }}
          />
        </View>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.genScroll}>
      <Animated.Text style={[styles.bigEmoji, moonStyle]}>🌙</Animated.Text>
      <Text style={styles.genTitle}>{progress.title ?? 'A new story'}</Text>
      <Text style={styles.muted}>
        {lang.native} · {getGenre(request.genre).label}
      </Text>
      <View style={{ width: '100%', marginTop: S.xl }}>
        <ProgressBar value={fraction} height={10} />
        <Text style={styles.stage}>
          {STAGE_TEXT[progress.stage]}
          {progress.stage === 'voicing' ? `  ${progress.voiced}/${progress.total}` : ''}
        </Text>
      </View>
      {progress.lines?.map((ln, i) => (
        <Animated.View key={i} entering={entrance(FadeInDown.delay(Math.min(i, 12) * 40).duration(300))} style={styles.genLineWrap}>
          <View style={[styles.genLine, i < progress.voiced ? null : { opacity: 0.45 }]}>
            <Text style={styles.genSpeaker}>{ln.role === 'narrator' ? '📖' : '🗣️'} {ln.speaker === 'narrator' ? 'Narrator' : ln.speaker}</Text>
            <Text style={styles.genText} numberOfLines={2}>{ln.text}</Text>
          </View>
        </Animated.View>
      ))}
      <GhostButton label="Cancel" onPress={() => { cancelStory(id); closeScreen(); }} style={{ marginTop: S.xl }} />
    </ScrollView>
  );
}

const RATES = [1, 0.85, 1.15];

function Player({ story }: { story: SavedStory }) {
  const entrance = useEntrance();
  const player = useAudioPlayer({ uri: storyAudioUri(story.id) }, { updateInterval: 200 });
  const status = useAudioPlayerStatus(player);
  const [rate, setRate] = useState(1);
  const [message, setMessage] = useState<string>();
  const [barWidth, setBarWidth] = useState(1);
  const scroll = useRef<ScrollViewInstance>(null);
  const positions = useRef<number[]>([]);

  const duration = status.duration || story.seconds;
  const current = useMemo(() => {
    let idx = -1;
    for (const ln of story.lines) if (status.currentTime + 0.05 >= ln.start) idx = ln.index;
    return status.currentTime > 0 || status.playing ? idx : -1;
  }, [status.currentTime, status.playing, story.lines]);

  const colorFor = useMemo(() => {
    const speakers = [...new Set(story.lines.filter((l) => l.role === 'character').map((l) => l.speaker))];
    return (speaker: string) => (speaker === 'narrator' ? C.sub : SPEAKER_COLORS[speakers.indexOf(speaker) % SPEAKER_COLORS.length]);
  }, [story.lines]);

  useEffect(() => {
    if (current >= 0 && status.playing && positions.current[current] != null) {
      scroll.current?.scrollTo({ y: Math.max(0, positions.current[current] - 140), animated: true });
    }
  }, [current, status.playing]);

  useEffect(() => {
    // Rewind but stay paused; on Android seekTo() alone resumes playback, so the story looped.
    if (status.didJustFinish) {
      player.pause();
      player.seekTo(0);
    }
  }, [status.didJustFinish, player]);

  const toggle = () => {
    tap();
    if (status.playing) player.pause();
    else player.play();
  };
  const seek = (t: number) => {
    player.seekTo(Math.max(0, Math.min(duration - 0.1, t)));
  };
  const playFrom = (t: number) => {
    tap();
    seek(t);
    player.play();
  };
  const cycleRate = () => {
    const next = RATES[(RATES.indexOf(rate) + 1) % RATES.length];
    setRate(next);
    player.setPlaybackRate(next);
  };
  const run = async (fn: () => Promise<string | null | void>) => {
    try {
      const msg = await fn();
      if (msg) setMessage(msg);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    }
  };
  const remove = () =>
    Alert.alert('Delete this story?', story.title, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => { player.pause(); closeScreen(); deleteStory(story.id); } },
    ]);

  const lang = getLanguage(story.request.language);
  const genre = getGenre(story.request.genre);
  const cast = [...new Map(story.lines.map((l) => [l.speaker, l.voice])).entries()];

  return (
    <View style={{ flex: 1 }}>
      <ScrollView ref={scroll} contentContainerStyle={styles.playerScroll} showsVerticalScrollIndicator={false}>
        <Animated.View entering={entrance(FadeIn.duration(500))} style={styles.header}>
          <Text style={styles.meta}>
            {genre.emoji} {genre.label} · {lang.native} · {fmtTime(story.seconds)}
          </Text>
          <Text style={styles.storyTitle}>{story.title}</Text>
          <View style={styles.cast}>
            {cast.map(([speaker, voice]) => (
              <View key={speaker} style={[styles.castChip, { borderColor: colorFor(speaker) }]}>
                <Text style={[styles.castName, { color: colorFor(speaker) }]}>{speaker === 'narrator' ? 'Narrator' : speaker}</Text>
                <Text style={styles.castVoice}>{voiceName(voice)}</Text>
              </View>
            ))}
          </View>
        </Animated.View>

        {message ? <Banner text={message} action="OK" onPress={() => setMessage(undefined)} /> : null}

        {story.lines.map((ln) => {
          const on = ln.index === current;
          return (
            <Pressable
              key={ln.index}
              onPress={() => playFrom(ln.start)}
              onLayout={(e: LayoutChangeEvent) => (positions.current[ln.index] = e.nativeEvent.layout.y)}
              accessibilityRole="button"
              accessibilityLabel={`Play from: ${ln.text}`}>
              <Animated.View entering={entrance(FadeInUp.delay(Math.min(ln.index, 10) * 35).duration(350))} style={[styles.line, on && styles.lineOn]}>
                <Text style={[styles.lineSpeaker, { color: colorFor(ln.speaker) }]}>{ln.speaker === 'narrator' ? 'Narrator' : ln.speaker}</Text>
                <Text style={[styles.lineText, ln.role === 'narrator' && styles.narration, on && { color: C.text }]}>{ln.text}</Text>
              </Animated.View>
            </Pressable>
          );
        })}

        <View style={[styles.actions, { marginTop: S.xl }]}>
          <GhostButton label="Download" icon="⤓" style={{ flex: 1 }} onPress={() => run(() => downloadStory(story))} />
          <GhostButton label="Share" icon="↗" style={{ flex: 1 }} onPress={() => run(() => shareStory(story))} />
        </View>
        <View style={[styles.actions, { marginTop: S.sm }]}>
          <GhostButton
            label="New version"
            icon="↻"
            style={{ flex: 1 }}
            onPress={() => {
              player.pause();
              const next = startStory(story.request);
              router.replace({ pathname: '/story/[id]', params: { id: next } });
            }}
          />
          <GhostButton label="Delete" icon="🗑" tone="danger" style={{ flex: 1 }} onPress={remove} />
        </View>
      </ScrollView>

      <Animated.View entering={entrance(FadeInUp.duration(400))}>
        <Glass style={styles.dock}>
          <Pressable
            onLayout={(e) => setBarWidth(e.nativeEvent.layout.width || 1)}
            onPress={(e) => seek((e.nativeEvent.locationX / barWidth) * duration)}
            hitSlop={{ top: 12, bottom: 12 }}
            accessibilityLabel="Seek">
            <ProgressBar value={duration ? status.currentTime / duration : 0} height={6} animate={false} />
          </Pressable>
          <View style={styles.times}>
            <Text style={styles.time}>{fmtTime(status.currentTime)}</Text>
            <Text style={styles.time}>{fmtTime(duration)}</Text>
          </View>
          <View style={styles.controls}>
            <Pressable onPress={cycleRate} hitSlop={10} style={styles.small} accessibilityRole="button" accessibilityLabel={`Speed ${rate}×`}>
              <Text style={styles.smallText}>{rate}×</Text>
            </Pressable>
            <Pressable onPress={() => seek(status.currentTime - 10)} hitSlop={10} style={styles.small} accessibilityRole="button" accessibilityLabel="Back 10 seconds">
              <Text style={styles.smallText}>−10</Text>
            </Pressable>
            <PressableScale onPress={toggle} scaleTo={0.9} accessibilityLabel={status.playing ? 'Pause' : 'Play'}>
              <LinearGradient colors={GRADIENTS.primary} style={styles.playBtn}>
                {!status.isLoaded ? <ActivityIndicator color="#1A1030" /> : <Text style={styles.playIcon}>{status.playing ? '❚❚' : '▶'}</Text>}
              </LinearGradient>
            </PressableScale>
            <Pressable onPress={() => seek(status.currentTime + 10)} hitSlop={10} style={styles.small} accessibilityRole="button" accessibilityLabel="Forward 10 seconds">
              <Text style={styles.smallText}>+10</Text>
            </Pressable>
            <Pressable onPress={() => run(() => downloadStory(story))} hitSlop={10} style={styles.small} accessibilityRole="button" accessibilityLabel="Download">
              <Text style={styles.smallText}>⤓</Text>
            </Pressable>
          </View>
        </Glass>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: S.lg, paddingTop: S.sm },
  close: { color: C.sub, fontSize: 22, padding: 4 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: S.xl },
  muted: { color: C.sub, fontSize: 15, marginTop: S.xs },
  bigEmoji: { fontSize: 64, textAlign: 'center' },
  errorTitle: { color: C.text, fontSize: 22, fontWeight: '800', marginTop: S.lg, textAlign: 'center' },
  errorText: { color: C.sub, fontSize: 15, marginTop: S.sm, textAlign: 'center', lineHeight: 21 },
  actions: { flexDirection: 'row', gap: S.md, marginTop: S.xl, alignItems: 'center', width: '100%' },
  genScroll: { alignItems: 'center', padding: S.xl, paddingBottom: 60 },
  genTitle: { color: C.text, fontSize: 26, fontWeight: '800', fontFamily: F.serif, textAlign: 'center', marginTop: S.lg },
  stage: { color: C.sub, fontSize: 14, marginTop: S.sm, textAlign: 'center' },
  genLineWrap: { width: '100%', marginTop: S.md },
  genLine: { padding: S.md, borderRadius: R.md, backgroundColor: C.card, ...SQUIRCLE },
  genSpeaker: { color: C.amber, fontSize: 12, fontWeight: '700', marginBottom: 2 },
  genText: { color: C.sub, fontSize: 14, lineHeight: 20 },
  playerScroll: { paddingHorizontal: S.lg, paddingBottom: S.xl },
  header: { marginBottom: S.lg },
  meta: { color: C.amber, fontSize: 13, fontWeight: '700' },
  storyTitle: { color: C.text, fontSize: 30, fontWeight: '800', fontFamily: F.serif, marginTop: S.sm, lineHeight: 38 },
  cast: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm, marginTop: S.md },
  castChip: { borderWidth: 1, borderRadius: R.pill, paddingHorizontal: 12, paddingVertical: 6 },
  castName: { fontSize: 13, fontWeight: '700' },
  castVoice: { color: C.faint, fontSize: 11 },
  line: { paddingVertical: S.md, paddingHorizontal: S.md, borderRadius: R.md, marginBottom: 4, borderLeftWidth: 3, borderLeftColor: 'transparent', ...SQUIRCLE },
  lineOn: { backgroundColor: 'rgba(255,181,71,0.10)', borderLeftColor: C.amber },
  lineSpeaker: { fontSize: 12, fontWeight: '800', marginBottom: 3, textTransform: 'uppercase', letterSpacing: 0.6 },
  lineText: { color: C.sub, fontSize: 18, lineHeight: 28 },
  narration: { fontFamily: F.serif },
  dock: { marginHorizontal: S.md, marginBottom: S.sm, paddingVertical: S.md, paddingHorizontal: S.lg, borderRadius: R.lg, borderWidth: 1, borderColor: C.line, overflow: 'hidden', ...SQUIRCLE },
  times: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  time: { color: C.faint, fontSize: 12, fontVariant: ['tabular-nums'] },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: S.xs },
  small: { width: 48, height: 40, alignItems: 'center', justifyContent: 'center' },
  smallText: { color: C.text, fontSize: 15, fontWeight: '700' },
  playBtn: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  playIcon: { color: '#1A1030', fontSize: 22, fontWeight: '900' },
});
