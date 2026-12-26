import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getGenre } from '@/core/genres';
import { getLanguage } from '@/core/voices';
import { deleteStory, useLibrary, type SavedStory } from '@/lib/library';
import { fmtTime, GradientButton, PressableScale, Title, useEntrance } from '@/ui/components';
import { C, GRADIENTS, R, S, SQUIRCLE } from '@/ui/theme';

const when = (ts: number) => {
  const d = new Date(ts);
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return `Today, ${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
  return d.toLocaleDateString([], { day: 'numeric', month: 'short' });
};

export default function LibraryScreen() {
  const entrance = useEntrance();
  const stories = useLibrary();

  const confirmDelete = (s: SavedStory) =>
    Alert.alert('Delete this story?', s.title, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteStory(s.id) },
    ]);

  return (
    <LinearGradient colors={GRADIENTS.night} style={{ flex: 1 }}>
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        <FlatList
          data={stories}
          keyExtractor={(s) => s.id}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <View style={styles.head}>
              <Title style={{ fontSize: 30 }}>Library</Title>
              <Text style={styles.count}>{stories.length ? `${stories.length} ${stories.length === 1 ? 'story' : 'stories'} · long-press to delete` : ''}</Text>
            </View>
          }
          ListEmptyComponent={
            <Animated.View entering={entrance(FadeInDown.duration(500))} style={styles.empty}>
              <Text style={styles.emptyEmoji}>📚</Text>
              <Text style={styles.emptyTitle}>No stories yet</Text>
              <Text style={styles.emptyText}>Stories you make are saved here, ready to play offline, download or share.</Text>
              <GradientButton label="Make your first story" icon="✨" onPress={() => router.navigate('/')} style={{ alignSelf: 'stretch', marginTop: S.xl }} />
            </Animated.View>
          }
          renderItem={({ item, index }) => {
            const g = getGenre(item.request.genre);
            const characters = new Set(item.lines.filter((l) => l.role === 'character').map((l) => l.speaker)).size;
            return (
              <Animated.View entering={entrance(FadeInDown.delay(Math.min(index, 8) * 50).duration(400))} layout={LinearTransition.springify()}>
                <PressableScale
                  onPress={() => router.push({ pathname: '/story/[id]', params: { id: item.id } })}
                  onLongPress={() => confirmDelete(item)}
                  scaleTo={0.97}
                  style={styles.card}>
                  <View style={styles.cover}>
                    <Text style={styles.coverEmoji}>{g.emoji}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title} numberOfLines={2}>{item.title}</Text>
                    <Text style={styles.meta}>
                      {getLanguage(item.request.language).native} · {g.label} · {fmtTime(item.seconds)}
                    </Text>
                    <Text style={styles.sub}>
                      {characters ? `${characters} ${characters === 1 ? 'character' : 'characters'} · ` : ''}
                      {when(item.createdAt)}
                    </Text>
                  </View>
                  <Text style={styles.play}>▶</Text>
                </PressableScale>
              </Animated.View>
            );
          }}
        />
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  list: { padding: S.lg, paddingBottom: 120, flexGrow: 1 },
  head: { marginTop: S.md, marginBottom: S.lg },
  count: { color: C.faint, fontSize: 13, marginTop: S.xs },
  card: { flexDirection: 'row', alignItems: 'center', gap: S.md, padding: S.md, borderRadius: R.lg, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, marginBottom: S.md, ...SQUIRCLE },
  cover: { width: 58, height: 58, borderRadius: R.md, backgroundColor: C.cardHi, alignItems: 'center', justifyContent: 'center', ...SQUIRCLE },
  coverEmoji: { fontSize: 28 },
  title: { color: C.text, fontSize: 17, fontWeight: '700', lineHeight: 22 },
  meta: { color: C.amber, fontSize: 13, marginTop: 4, fontWeight: '600' },
  sub: { color: C.faint, fontSize: 12, marginTop: 2 },
  play: { color: C.amber, fontSize: 18, paddingHorizontal: S.sm },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 80, paddingHorizontal: S.lg },
  emptyEmoji: { fontSize: 56 },
  emptyTitle: { color: C.text, fontSize: 22, fontWeight: '800', marginTop: S.md },
  emptyText: { color: C.sub, fontSize: 15, textAlign: 'center', marginTop: S.sm, lineHeight: 21 },
});
