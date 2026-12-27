import React, { ReactNode } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useColors } from '@/hooks/useColors';

export const fonts = {
  serif: 'Lora_500Medium',
  serifBold: 'Lora_600SemiBold',
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
};

export function haptic(kind: 'light' | 'success' | 'warning' = 'light') {
  if (Platform.OS === 'web') return;
  if (kind === 'light') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
  else
    Haptics.notificationAsync(
      kind === 'success' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning,
    ).catch(() => undefined);
}

export function Card({ children, style, onPress, testID }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; testID?: string }) {
  const c = useColors();
  const base = [styles.card, { backgroundColor: c.card, borderRadius: c.radius, shadowColor: c.shadow }, style];
  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <Pressable testID={testID} onPress={onPress} style={({ pressed }) => [base, pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] }]}>
      {children}
    </Pressable>
  );
}

export function SectionTitle({ title, action, onAction, testID }: { title: string; action?: string; onAction?: () => void; testID?: string }) {
  const c = useColors();
  return (
    <View style={styles.sectionTitleRow}>
      <Text style={[styles.sectionTitle, { color: c.mutedForeground }]}>{title.toUpperCase()}</Text>
      {action && onAction ? (
        <Pressable testID={testID} onPress={onAction} hitSlop={10}>
          <Text style={[styles.sectionAction, { color: c.primary }]}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Title({ children, size = 28 }: { children: ReactNode; size?: number }) {
  const c = useColors();
  return <Text style={{ fontFamily: fonts.serif, fontSize: size, color: c.foreground, letterSpacing: -0.3 }}>{children}</Text>;
}

export function Body({ children, muted, size = 15, style, numberOfLines }: { children: ReactNode; muted?: boolean; size?: number; style?: StyleProp<any>; numberOfLines?: number }) {
  const c = useColors();
  return (
    <Text numberOfLines={numberOfLines} style={[{ fontFamily: fonts.regular, fontSize: size, lineHeight: size * 1.45, color: muted ? c.mutedForeground : c.foreground }, style]}>
      {children}
    </Text>
  );
}

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  disabled,
  loading,
  testID,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: keyof typeof Feather.glyphMap;
  disabled?: boolean;
  loading?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const bg = { primary: c.primary, secondary: c.primarySoft, ghost: 'transparent', danger: c.destructive }[variant];
  const fg = { primary: c.primaryForeground, secondary: c.primary, ghost: c.primary, danger: c.destructiveForeground }[variant];
  return (
    <Pressable
      testID={testID}
      disabled={disabled || loading}
      onPress={() => {
        haptic();
        onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.8 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Feather name={icon} size={17} color={fg} /> : null}
          <Text style={[styles.buttonText, { color: fg }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

export function IconButton({ icon, onPress, testID, color, size = 20, filled, accessibilityLabel }: { icon: keyof typeof Feather.glyphMap; onPress: () => void; testID?: string; color?: string; size?: number; filled?: boolean; accessibilityLabel?: string }) {
  const c = useColors();
  return (
    <Pressable
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      onPress={() => {
        haptic();
        onPress();
      }}
      hitSlop={8}
      style={({ pressed }) => [
        styles.iconButton,
        { backgroundColor: filled ? c.primary : c.card, opacity: pressed ? 0.7 : 1, shadowColor: c.shadow },
      ]}
    >
      <Feather name={icon} size={size} color={color ?? (filled ? c.primaryForeground : c.primary)} />
    </Pressable>
  );
}

export function Field({ label, error, hint, ...props }: TextInputProps & { label: string; error?: string | null; hint?: string }) {
  const c = useColors();
  return (
    <View style={{ gap: 6 }}>
      <Text style={[styles.label, { color: c.mutedForeground }]}>{label}</Text>
      <TextInput
        placeholderTextColor={c.mutedForeground + '99'}
        {...props}
        style={[
          styles.input,
          { backgroundColor: c.card, borderColor: error ? c.destructive : c.border, color: c.foreground },
          props.multiline && { minHeight: 96, textAlignVertical: 'top', paddingTop: 12 },
          props.style,
        ]}
      />
      {error ? <Text style={[styles.hint, { color: c.destructive }]}>{error}</Text> : hint ? <Text style={[styles.hint, { color: c.mutedForeground }]}>{hint}</Text> : null}
    </View>
  );
}

export function Chip({ label, selected, onPress, color, testID }: { label: string; selected?: boolean; onPress?: () => void; color?: string; testID?: string }) {
  const c = useColors();
  const tone = color ?? c.primary;
  return (
    <Pressable
      testID={testID}
      onPress={() => {
        haptic();
        onPress?.();
      }}
      hitSlop={{ top: 3, bottom: 3 }}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      style={({ pressed }) => [
        styles.chip,
        { borderColor: selected ? tone : c.border, backgroundColor: selected ? tone : c.card, opacity: pressed ? 0.8 : 1 },
      ]}
    >
      <Text style={[styles.chipText, { color: selected ? '#FFFFFF' : c.foreground }]}>{label}</Text>
    </Pressable>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const c = useColors();
  return (
    <View style={[styles.segmented, { backgroundColor: c.muted }]}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            testID={`seg-${o.value}`}
            hitSlop={{ top: 4, bottom: 4 }}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => {
              haptic();
              onChange(o.value);
            }}
            style={[styles.segment, active && { backgroundColor: c.card, shadowColor: c.shadow, shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 1 } }]}
          >
            <Text style={[styles.segmentText, { color: active ? c.foreground : c.mutedForeground, fontFamily: active ? fonts.semibold : fonts.medium }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function CheckRow({ label, sub, checked, onToggle, testID, disabled, right }: { label: string; sub?: string; checked: boolean; onToggle: () => void; testID?: string; disabled?: boolean; right?: ReactNode }) {
  const c = useColors();
  const scale = useSharedValue(1);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <View style={styles.checkWrap}>
      <Pressable
        testID={testID}
        disabled={disabled}
        onPress={() => {
          haptic(checked ? 'light' : 'success');
          if (!checked) scale.value = withSequence(withTiming(1.3, { duration: 110 }), withTiming(1, { duration: 160 }));
          onToggle();
        }}
        accessibilityRole="checkbox"
        accessibilityLabel={sub ? `${label}, ${sub}` : label}
        accessibilityState={{ checked, disabled }}
        style={({ pressed }) => [styles.checkRow, { opacity: disabled ? 0.5 : pressed ? 0.7 : 1 }]}
      >
        <Animated.View style={[styles.checkbox, { borderColor: checked ? c.primary : c.accent, backgroundColor: checked ? c.primary : 'transparent' }, pop]}>
          {checked ? <Feather name="check" size={14} color={c.primaryForeground} /> : null}
        </Animated.View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.checkLabel, { color: checked ? c.mutedForeground : c.foreground, textDecorationLine: checked ? 'line-through' : 'none' }]}>{label}</Text>
          {sub ? <Text style={[styles.hint, { color: c.mutedForeground }]}>{sub}</Text> : null}
        </View>
      </Pressable>
      {right}
    </View>
  );
}

export function ToggleRow({ label, sub, value, onChange, testID }: { label: string; sub?: string; value: boolean; onChange: (v: boolean) => void; testID?: string }) {
  const c = useColors();
  return (
    <View style={styles.toggleRow}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[styles.checkLabel, { color: c.foreground }]}>{label}</Text>
        {sub ? <Text style={[styles.hint, { color: c.mutedForeground }]}>{sub}</Text> : null}
      </View>
      <Switch testID={testID} accessibilityLabel={label} value={value} onValueChange={(v) => { haptic(); onChange(v); }} trackColor={{ true: c.secondary, false: c.border }} thumbColor="#FFFFFF" />
    </View>
  );
}

export function ListRow({ icon, label, sub, onPress, right, testID, danger }: { icon?: keyof typeof Feather.glyphMap; label: string; sub?: string; onPress?: () => void; right?: ReactNode; testID?: string; danger?: boolean }) {
  const c = useColors();
  return (
    <Pressable testID={testID} onPress={onPress} disabled={!onPress} style={({ pressed }) => [styles.listRow, { opacity: pressed ? 0.6 : 1 }]}>
      {icon ? (
        <View style={[styles.listIcon, { backgroundColor: danger ? '#F5E3E0' : c.primarySoft }]}>
          <Feather name={icon} size={17} color={danger ? c.destructive : c.primary} />
        </View>
      ) : null}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[styles.checkLabel, { color: danger ? c.destructive : c.foreground }]}>{label}</Text>
        {sub ? <Text style={[styles.hint, { color: c.mutedForeground }]} numberOfLines={2}>{sub}</Text> : null}
      </View>
      {right ?? (onPress ? <Feather name="chevron-right" size={18} color={c.mutedForeground} /> : null)}
    </Pressable>
  );
}

export function Divider() {
  const c = useColors();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.border, marginVertical: 2 }} />;
}

export function EmptyState({ icon, title, text, action, onAction }: { icon: keyof typeof Feather.glyphMap; title: string; text?: string; action?: string; onAction?: () => void }) {
  const c = useColors();
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: c.primarySoft }]}>
        <Feather name={icon} size={22} color={c.primary} />
      </View>
      <Text style={[styles.emptyTitle, { color: c.foreground }]}>{title}</Text>
      {text ? <Body muted size={14} style={{ textAlign: 'center' }}>{text}</Body> : null}
      {action && onAction ? <Button title={action} onPress={onAction} variant="secondary" style={{ marginTop: 6 }} /> : null}
    </View>
  );
}

export function Badge({ label, tone = 'accent' }: { label: string; tone?: 'accent' | 'primary' | 'muted' }) {
  const c = useColors();
  const bg = { accent: c.accentSoft, primary: c.primarySoft, muted: c.muted }[tone];
  const fg = { accent: '#7A6A50', primary: c.primary, muted: c.mutedForeground }[tone];
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.badgeText, { color: fg }]}>{label}</Text>
    </View>
  );
}

export function ComingLater() {
  return <Badge label="Kommer senere" tone="muted" />;
}

export function ProgressBar({ value, height = 8 }: { value: number; height?: number }) {
  const c = useColors();
  const percent = Math.max(0, Math.min(100, value));
  const fill = useAnimatedStyle(() => ({ width: withTiming(`${percent}%`, { duration: 350 }) }), [percent]);
  return (
    <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: percent }} style={{ height, borderRadius: height, backgroundColor: c.muted, overflow: 'hidden' }}>
      <Animated.View style={[{ height, borderRadius: height, backgroundColor: c.secondary }, fill]} />
    </View>
  );
}

export function Loading() {
  const c = useColors();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.background }}>
      <ActivityIndicator color={c.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 18,
    shadowOpacity: 0.06,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  sectionTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, marginTop: 6 },
  sectionTitle: { fontFamily: fonts.semibold, fontSize: 12, letterSpacing: 1.2 },
  sectionAction: { fontFamily: fonts.semibold, fontSize: 14 },
  button: { height: 50, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 18 },
  buttonText: { fontFamily: fonts.semibold, fontSize: 15 },
  iconButton: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  label: { fontFamily: fonts.medium, fontSize: 13 },
  input: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, minHeight: 48, fontFamily: fonts.regular, fontSize: 15 },
  hint: { fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 17 },
  chip: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
  chipText: { fontFamily: fonts.medium, fontSize: 13.5 },
  segmented: { flexDirection: 'row', borderRadius: 12, padding: 3 },
  segment: { flex: 1, minHeight: 38, justifyContent: 'center', paddingVertical: 8, borderRadius: 10, alignItems: 'center' },
  segmentText: { fontSize: 13.5 },
  checkWrap: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  checkRow: { flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  checkbox: { width: 24, height: 24, borderRadius: 8, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  checkLabel: { fontFamily: fonts.medium, fontSize: 15 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  listIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 18, paddingHorizontal: 12 },
  emptyIcon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  emptyTitle: { fontFamily: fonts.semibold, fontSize: 15 },
  badge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, alignSelf: 'flex-start' },
  badgeText: { fontFamily: fonts.semibold, fontSize: 11.5, letterSpacing: 0.2 },
});
