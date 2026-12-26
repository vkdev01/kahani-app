import * as Haptics from 'expo-haptics';
import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, {
  FadeInDown,
  useReducedMotion,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { C, F, GRADIENTS, R, S, SQUIRCLE } from './theme';

export const tap = () => {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Pressable that springs down a little when pressed. */
export function PressableScale({
  children,
  style,
  scaleTo = 0.96,
  haptic = true,
  onPress,
  ...rest
}: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle>; scaleTo?: number; haptic?: boolean; children: ReactNode }) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <AnimatedPressable
      accessibilityRole="button"
      {...rest}
      style={[style, animated, rest.disabled ? { opacity: 0.5 } : null]}
      onPressIn={(e) => {
        scale.set(withSpring(scaleTo, { damping: 26, stiffness: 320, mass: 0.6 }));
        rest.onPressIn?.(e);
      }}
      onPressOut={(e) => {
        scale.set(withSpring(1, { damping: 24, stiffness: 300, mass: 0.6 }));
        rest.onPressOut?.(e);
      }}
      onPress={(e) => {
        if (haptic) tap();
        onPress?.(e);
      }}>
      {children}
    </AnimatedPressable>
  );
}

export function GradientButton({
  label,
  onPress,
  loading,
  disabled,
  icon,
  style,
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  icon?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <PressableScale onPress={onPress} disabled={disabled || loading} style={style} accessibilityRole="button" accessibilityLabel={label}>
      <LinearGradient colors={GRADIENTS.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.gradientBtn}>
        {loading ? <ActivityIndicator color="#1A1030" /> : icon ? <Text style={styles.gradientIcon}>{icon}</Text> : null}
        <Text style={styles.gradientLabel}>{label}</Text>
      </LinearGradient>
    </PressableScale>
  );
}

export function GhostButton({ label, icon, onPress, tone = 'default', style }: { label: string; icon?: string; onPress: () => void; tone?: 'default' | 'danger'; style?: StyleProp<ViewStyle> }) {
  return (
    <PressableScale onPress={onPress} style={[styles.ghost, style]} accessibilityRole="button" accessibilityLabel={label}>
      {icon ? <Text style={[styles.ghostIcon, tone === 'danger' && { color: C.red }]}>{icon}</Text> : null}
      <Text style={[styles.ghostLabel, tone === 'danger' && { color: C.red }]}>{label}</Text>
    </PressableScale>
  );
}

export function Chip({ label, selected, onPress, sub }: { label: string; selected: boolean; onPress: () => void; sub?: string }) {
  const p = useSharedValue(selected ? 1 : 0);
  useEffect(() => {
    p.set(withTiming(selected ? 1 : 0, { duration: 200 }));
  }, [selected, p]);
  const animated = useAnimatedStyle(() => ({
    borderColor: interpolateColor(p.get(), [0, 1], [C.line, C.amber]),
    backgroundColor: interpolateColor(p.get(), [0, 1], [C.card, 'rgba(255,181,71,0.16)']),
  }));
  return (
    <PressableScale onPress={onPress} scaleTo={0.93} accessibilityRole="button" accessibilityState={{ selected }}>
      <Animated.View style={[styles.chip, animated]}>
        <Text style={[styles.chipLabel, selected && { color: C.text }]}>{label}</Text>
        {sub ? <Text style={styles.chipSub}>{sub}</Text> : null}
      </Animated.View>
    </PressableScale>
  );
}

/**
 * Wrap every `entering` animation in this. With "Remove animations" on, Reanimated can leave an
 * entering view invisible on slow Android phones, so those users get no animation at all.
 */
export function useEntrance() {
  const reduced = useReducedMotion();
  return <T,>(animation: T) => (reduced ? undefined : animation);
}

export function Section({ title, hint, children, delay = 0, right }: { title: string; hint?: string; children: ReactNode; delay?: number; right?: ReactNode }) {
  const entrance = useEntrance();
  return (
    <Animated.View entering={entrance(FadeInDown.delay(delay).duration(420))} style={styles.section}>
      <View style={styles.sectionHead}>
        <View style={{ flex: 1 }}>
          <Text style={styles.sectionTitle}>{title}</Text>
          {hint ? <Text style={styles.sectionHint}>{hint}</Text> : null}
        </View>
        {right}
      </View>
      {children}
    </Animated.View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <LinearGradient colors={GRADIENTS.card} style={[styles.card, style]}>
      {children}
    </LinearGradient>
  );
}

const liquidGlass = isLiquidGlassAvailable();

/**
 * Frosted glass surface: native Liquid Glass on iOS 26+, a blur on older iOS. Android and
 * web get a solid panel: without real blur, text behind the panel shows through it.
 * Renders behind its children, so give it a `style` that fills the surface you are building.
 */
export function Glass({ children, style, intensity = 30 }: { children?: ReactNode; style?: StyleProp<ViewStyle>; intensity?: number }) {
  if (liquidGlass) {
    return (
      <GlassView glassEffectStyle="regular" tintColor="rgba(11,16,38,0.55)" style={style}>
        {children}
      </GlassView>
    );
  }
  if (Platform.OS !== 'ios') return <View style={[styles.solidGlass, style]}>{children}</View>;
  return (
    <BlurView intensity={intensity} tint="dark" style={style}>
      {children}
    </BlurView>
  );
}

export function ProgressBar({ value, height = 8, color = C.amber, animate = true }: { value: number; height?: number; color?: string; animate?: boolean }) {
  const v = useSharedValue(value);
  useEffect(() => {
    const clamped = Math.max(0, Math.min(1, value || 0));
    v.set(animate ? withTiming(clamped, { duration: 350 }) : clamped);
  }, [value, animate, v]);
  const style = useAnimatedStyle(() => ({ width: `${v.get() * 100}%` }));
  return (
    <View style={[styles.track, { height, borderRadius: height }]}>
      <Animated.View style={[{ height, borderRadius: height, backgroundColor: color }, style]} />
    </View>
  );
}

export function Title({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.title, style]}>{children}</Text>;
}

export function Banner({ text, action, onPress, tone = 'info' }: { text: string; action?: string; onPress?: () => void; tone?: 'info' | 'error' }) {
  const entrance = useEntrance();
  return (
    <Animated.View entering={entrance(FadeInDown.duration(300))} style={[styles.banner, tone === 'error' && styles.bannerError]}>
      <Text style={styles.bannerText}>{text}</Text>
      {action && onPress ? (
        <Pressable onPress={onPress} hitSlop={8}>
          <Text style={styles.bannerAction}>{action}</Text>
        </Pressable>
      ) : null}
    </Animated.View>
  );
}

export const fmtTime = (s: number) => {
  const t = Math.max(0, Math.floor(s || 0));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};

const styles = StyleSheet.create({
  gradientBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: S.sm, paddingVertical: 17, borderRadius: R.pill },
  gradientIcon: { fontSize: 18 },
  gradientLabel: { color: '#1A1030', fontSize: 17, fontWeight: '800', letterSpacing: 0.2 },
  ghost: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, paddingHorizontal: S.lg, borderRadius: R.pill, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, ...SQUIRCLE },
  ghostIcon: { color: C.text, fontSize: 15 },
  ghostLabel: { color: C.text, fontSize: 15, fontWeight: '600' },
  chip: { paddingVertical: 9, paddingHorizontal: 14, borderRadius: R.md, borderWidth: 1, alignItems: 'center', ...SQUIRCLE },
  chipLabel: { color: C.sub, fontSize: 15, fontWeight: '600' },
  chipSub: { color: C.faint, fontSize: 11, marginTop: 1 },
  section: { marginBottom: S.xl },
  sectionHead: { flexDirection: 'row', alignItems: 'flex-end', marginBottom: S.md },
  sectionTitle: { color: C.text, fontSize: 17, fontWeight: '700' },
  sectionHint: { color: C.faint, fontSize: 13, marginTop: 2 },
  card: { borderRadius: R.lg, padding: S.lg, borderWidth: 1, borderColor: C.line, ...SQUIRCLE },
  solidGlass: { backgroundColor: C.bg },
  track: { backgroundColor: C.line, overflow: 'hidden', width: '100%' },
  title: { color: C.text, fontSize: 34, fontWeight: '800', fontFamily: F.serif },
  banner: { flexDirection: 'row', alignItems: 'center', gap: S.md, padding: S.md, borderRadius: R.md, backgroundColor: 'rgba(140,124,255,0.16)', borderWidth: 1, borderColor: 'rgba(140,124,255,0.4)', marginBottom: S.lg, ...SQUIRCLE },
  bannerError: { backgroundColor: 'rgba(255,107,107,0.14)', borderColor: 'rgba(255,107,107,0.45)' },
  bannerText: { color: C.text, flex: 1, fontSize: 14, lineHeight: 20 },
  bannerAction: { color: C.amber, fontWeight: '700', fontSize: 14 },
});
