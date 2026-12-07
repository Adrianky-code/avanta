import { createContext, useCallback, useContext, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { t } from '@/i18n';

/** On web, native tabs render as a floating bar at the top. */
const WEB_TAB_BAR = Platform.OS === 'web' ? 64 : 0;

/** Lets a text field inside a Screen scroll itself above the keyboard. */
const RevealContext = createContext<((field: ComponentRef<typeof View> | null) => void) | null>(null);

/** Space kept above a focused field, so its label and the text around it stay in view. */
const REVEAL_MARGIN = 120;

/**
 * Height of the open keyboard on Android. Apps there draw edge to edge, so the window no longer
 * shrinks for the keyboard: the scroll area adds this much room at the bottom instead, or a field
 * near the end of a short page could never scroll above it. iOS does this itself
 * (automaticallyAdjustKeyboardInsets).
 */
function useAndroidKeyboardHeight() {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', (e) => setHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setHeight(0));
    return () => { show.remove(); hide.remove(); };
  }, []);
  return height;
}

export function Screen({ children, scroll = true, tabs = true }: { children: ReactNode; scroll?: boolean; tabs?: boolean }) {
  const insets = useSafeAreaInsets();
  const keyboard = useAndroidKeyboardHeight();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const innerRef = useRef<ComponentRef<typeof View>>(null);
  const top = insets.top + Spacing.md + (tabs ? WEB_TAB_BAR : 0);
  // a focused field low on the screen would sit under the keyboard: scroll it near the top once the keyboard is up
  const reveal = useCallback((field: ComponentRef<typeof View> | null) => {
    const go = () => {
      const inner = innerRef.current;
      if (!field || !inner || !scrollRef.current) return;
      field.measureLayout(inner, (_x: number, y: number) => scrollRef.current?.scrollTo({ y: Math.max(0, top + y - REVEAL_MARGIN), animated: true }), () => {});
    };
    if (Platform.OS === 'web') return go();
    // wait a moment after the keyboard opens, so the room added below the content is laid out first
    const sub = Keyboard.addListener('keyboardDidShow', () => { sub.remove(); setTimeout(go, 80); });
    // the keyboard may already be up (moving from one field to the next)
    setTimeout(() => { sub.remove(); go(); }, 400);
  }, [top]);
  const inner = <View ref={innerRef} style={styles.screenInner}>{children}</View>;
  if (!scroll) return <View style={[styles.screen, { paddingTop: insets.top }]}>{inner}</View>;
  return (
    <RevealContext.Provider value={reveal}>
    <View style={styles.screen}>
      <ScrollView
        ref={scrollRef}
        style={styles.screen}
        contentContainerStyle={{ paddingTop: top, paddingBottom: insets.bottom + 110 + keyboard }}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="on-drag">
        {inner}
      </ScrollView>
      {/* content scrolls under the clock and battery; keep them readable */}
      {insets.top ? <View pointerEvents="none" style={[styles.statusBar, { height: insets.top }]} /> : null}
    </View>
    </RevealContext.Provider>
  );
}

export function BackButton({ label = t('Back') }: { label?: string }) {
  return (
    <Pressable
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={styles.back}>
      <Text style={styles.backText}>‹ {label}</Text>
    </Pressable>
  );
}

export function Title({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.title, style]}>{children}</Text>;
}

export function Heading({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.heading, style]}>{children}</Text>;
}

export function Body({ children, style, muted }: { children: ReactNode; style?: StyleProp<TextStyle>; muted?: boolean }) {
  return <Text style={[styles.body, muted && styles.muted, style]}>{children}</Text>;
}

export function Card({ children, style, tone = 'white' }: { children: ReactNode; style?: StyleProp<ViewStyle>; tone?: 'white' | 'forest' | 'gold' | 'sage' | 'danger' }) {
  return <View style={[styles.card, toneStyles[tone], style]}>{children}</View>;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        variant === 'primary' && styles.buttonPrimary,
        variant === 'secondary' && styles.buttonSecondary,
        variant === 'ghost' && styles.buttonGhost,
        (pressed || disabled) && { opacity: disabled ? 0.4 : 0.8 },
        style,
      ]}>
      <Text style={[styles.buttonText, variant !== 'primary' && { color: Colors.forest }]}>{label}</Text>
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, badge }: { label: string; selected?: boolean; onPress?: () => void; badge?: string }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: !!selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, selected && styles.chipSelected, pressed && { opacity: 0.8 }]}>
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
      {badge ? <Text style={[styles.chipBadge, selected && { color: Colors.goldLight }]}>{badge}</Text> : null}
    </Pressable>
  );
}

export function ChipRow({ children }: { children: ReactNode }) {
  return <View style={styles.chipRow}>{children}</View>;
}

export function Field(props: TextInputProps & { label?: string }) {
  const { label, style, onFocus, ...rest } = props;
  const reveal = useContext(RevealContext);
  const box = useRef<ComponentRef<typeof View>>(null);
  return (
    <View ref={box} style={{ gap: Spacing.xs }}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput
        accessibilityLabel={label ?? rest.placeholder}
        placeholderTextColor={Colors.textMuted}
        clearButtonMode="while-editing"
        style={[styles.input, style]}
        onFocus={(e) => { reveal?.(box.current); onFocus?.(e); }}
        {...rest}
      />
    </View>
  );
}

export function Badge({ label, tone = 'gold' }: { label: string; tone?: 'gold' | 'sage' | 'danger' }) {
  const bg = tone === 'gold' ? Colors.goldLight : tone === 'sage' ? Colors.sageLight : Colors.dangerLight;
  const fg = tone === 'gold' ? '#7A5B1E' : tone === 'sage' ? Colors.forest : Colors.danger;
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.badgeText, { color: fg }]}>{label}</Text>
    </View>
  );
}

export function ChainDot({ color }: { color: string }) {
  return <View style={[styles.dot, { backgroundColor: color }]} />;
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.row, style]}>{children}</View>;
}

export function Divider() {
  return <View style={styles.divider} />;
}

const toneStyles = StyleSheet.create({
  white: { backgroundColor: Colors.white },
  forest: { backgroundColor: Colors.forest, borderColor: Colors.forest },
  gold: { backgroundColor: Colors.goldLight, borderColor: '#E8D6AE' },
  sage: { backgroundColor: Colors.sageLight, borderColor: '#CFDDD3' },
  danger: { backgroundColor: Colors.dangerLight, borderColor: '#EBC5BE' },
});

const styles = StyleSheet.create({
  back: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  backText: { fontSize: 17, fontWeight: '600', color: Colors.forest },
  screen: { flex: 1, backgroundColor: Colors.cream },
  statusBar: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: Colors.cream, opacity: 0.94 },
  screenInner: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', paddingHorizontal: Spacing.lg, gap: Spacing.lg },
  title: { fontSize: 30, fontWeight: '700', color: Colors.forest, letterSpacing: -0.5 },
  heading: { fontSize: 18, fontWeight: '700', color: Colors.text },
  body: { fontSize: 15, lineHeight: 21, color: Colors.text },
  muted: { color: Colors.textMuted },
  label: { fontSize: 13, fontWeight: '600', color: Colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.6 },
  card: { borderRadius: Radius.lg, padding: Spacing.lg, gap: Spacing.sm, borderWidth: 1, borderColor: Colors.border },
  button: { minHeight: 50, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm },
  buttonPrimary: { backgroundColor: Colors.forest },
  buttonSecondary: { backgroundColor: Colors.white, borderWidth: 1, borderColor: Colors.sage },
  buttonGhost: { backgroundColor: 'transparent' },
  buttonText: { color: Colors.white, fontSize: 16, fontWeight: '600', textAlign: 'center' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  chipSelected: { backgroundColor: Colors.forest, borderColor: Colors.forest },
  chipText: { fontSize: 15, color: Colors.text },
  chipTextSelected: { color: Colors.white, fontWeight: '600' },
  chipBadge: { fontSize: 12, color: Colors.gold, fontWeight: '700' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  input: {
    minHeight: 50,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    paddingHorizontal: Spacing.lg,
    fontSize: 17,
    color: Colors.text,
  },
  badge: { borderRadius: Radius.sm, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start' },
  badgeText: { fontSize: 12, fontWeight: '700' },
  dot: { width: 10, height: 10, borderRadius: 5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: Colors.border, marginVertical: Spacing.xs },
});
