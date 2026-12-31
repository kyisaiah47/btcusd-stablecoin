/**
 * Shared building blocks: icons, buttons, keypad, loan bar and screen frames.
 */

import React, { ReactNode, useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
  useWindowDimensions,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { COLORS, FONTS } from '../constants';

export const MAX_WIDTH = 480;

const ICONS = {
  dollar: 'M12 3v18M16.5 7.5C16 6 14.300 5.200 12 5.200c-2.600 0-4.500 1.200-4.500 3.300 0 4.600 9.200 2.200 9.200 7 0 2.200-2 3.400-4.700 3.400-2.600 0-4.500-1-4.900-2.900',
  plus: 'M12 4v16M4 12h16',
  up: 'M12 20V4M5 11l7-7 7 7',
  back: 'M20 12H4M11 5l-7 7 7 7',
  erase: 'M20 12H4M11 5l-7 7 7 7',
  down: 'M5 9l7 7 7-7',
  check: 'M4 12.500l5.500 5.500L20 7',
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({
  name,
  size = 24,
  color = COLORS.ink,
}: {
  name: IconName;
  size?: number;
  color?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d={ICONS[name]}
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Round black button with its label underneath. */
export function ActionButton({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.action, pressed && styles.pressed]}
    >
      <View style={styles.actionCircle}>
        <Icon name={icon} size={28} color={COLORS.white} />
      </View>
      <Text style={styles.actionLabel}>{label}</Text>
    </Pressable>
  );
}

export function PillButton({
  label,
  onPress,
  disabled,
  loading,
  outline,
  small,
  style,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  outline?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      onPress={onPress}
      disabled={off}
      style={({ pressed }) => [
        styles.pill,
        outline && styles.pillOutline,
        small && styles.pillSmall,
        disabled && !loading && (outline ? styles.pillOutlineOff : styles.pillOff),
        pressed && styles.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={outline ? COLORS.ink : COLORS.white} />
      ) : (
        <Text
          style={[
            styles.pillText,
            small && styles.pillTextSmall,
            outline && { color: COLORS.ink },
            disabled && { color: COLORS.grey },
          ]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

/** Black is what is owed, teal is what is left of the Bitcoin's value. */
export function LoanBar({ share, height = 44 }: { share: number; height?: number }) {
  return (
    <View
      accessibilityLabel={`Loan is ${Math.round(share * 100)}% of your Bitcoin's value`}
      style={[styles.bar, { height, borderRadius: height / 2 }]}
    >
      <View style={{ width: `${share * 100}%`, backgroundColor: COLORS.ink }} />
    </View>
  );
}

export function Row({
  label,
  value,
  danger,
  last,
}: {
  label: string;
  value: string;
  danger?: boolean;
  last?: boolean;
}) {
  return (
    <View style={[styles.row, last && { borderBottomWidth: 0 }]}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, danger && { color: COLORS.danger }]}>{value}</Text>
    </View>
  );
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'back'];

export function Keypad({ onKey }: { onKey: (key: string) => void }) {
  const { height } = useWindowDimensions();
  const latest = useRef(onKey);
  latest.current = onKey;

  // On the web build a real keyboard works too.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const listen = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (/^[0-9.]$/.test(event.key)) latest.current(event.key);
      if (event.key === 'Backspace') latest.current('back');
    };
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, []);

  return (
    <View style={styles.keypad}>
      {KEYS.map((key) => (
        <Pressable
          key={key}
          accessibilityRole="button"
          accessibilityLabel={key === 'back' ? 'Delete' : key === '.' ? 'Decimal point' : key}
          onPress={() => onKey(key)}
          style={({ pressed }) => [
            styles.key,
            { height: height < 700 ? 42 : height < 780 ? 52 : 62 },
            pressed && styles.keyPressed,
          ]}
        >
          {key === 'back' ? (
            <Icon name="erase" size={26} />
          ) : (
            <Text style={styles.keyText}>{key}</Text>
          )}
        </Pressable>
      ))}
    </View>
  );
}

/** Approximate glyph widths in Figtree Black, so a value can be sized before layout. */
const GLYPH_EM: Record<string, number> = { ',': 0.26, '.': 0.26, ' ': 0.2, '1': 0.4, $: 0.52 };
const emWidth = (value: string) =>
  [...value].reduce((sum, char) => sum + (GLYPH_EM[char] ?? 0.63), 0.06);

/** One line of text sized to fill the width without wrapping. */
export function BigNumber({
  value,
  max = 112,
  dim,
}: {
  value: string;
  max?: number;
  dim?: boolean;
}) {
  const { width } = useWindowDimensions();
  const available = Math.min(width, MAX_WIDTH) - 48;
  const fontSize = Math.min(max, available / emWidth(value));
  return (
    <Text
      numberOfLines={1}
      style={[
        styles.big,
        { fontSize, lineHeight: fontSize * 1.1, letterSpacing: -fontSize * 0.035 },
        dim && { opacity: 0.35 },
      ]}
    >
      {value}
    </Text>
  );
}

/** Off-white page with a back arrow, a title and an optional pinned footer. */
export function Page({
  title,
  onBack,
  children,
  footer,
}: {
  title: string;
  onBack?: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <View style={styles.page}>
      <View style={styles.pageInner}>
        <View style={styles.pageHeader}>
          {onBack && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back"
              onPress={onBack}
              hitSlop={12}
              style={({ pressed }) => pressed && styles.pressed}
            >
              <Icon name="back" size={28} />
            </Pressable>
          )}
          <Text accessibilityRole="header" style={styles.pageTitle}>
            {title}
          </Text>
        </View>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.pageBody}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
        {footer && <View style={styles.pageFooter}>{footer}</View>}
      </View>
    </View>
  );
}

/** Amount entry used by Borrow, Deposit and Withdraw. */
export function AmountPage({
  title,
  onBack,
  display,
  empty,
  hint,
  onMax,
  onKey,
  children,
  button,
}: {
  title: string;
  onBack?: () => void;
  display: string;
  empty: boolean;
  hint: string;
  onMax: () => void;
  onKey: (key: string) => void;
  children: ReactNode;
  button: ReactNode;
}) {
  return (
    <Page
      title={title}
      onBack={onBack}
      footer={
        <>
          <Keypad onKey={onKey} />
          {button}
        </>
      }
    >
      <BigNumber value={display} dim={empty} />
      <View style={styles.hintRow}>
        <Text style={styles.hint}>{hint}</Text>
        <PillButton label="Max" onPress={onMax} outline small />
      </View>
      {children}
    </Page>
  );
}

const topInset = Platform.select({ web: 24, ios: 28, default: 52 });

const styles = StyleSheet.create({
  pressed: { opacity: 0.6 },
  action: { alignItems: 'center', width: 96 },
  actionCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink, marginTop: 8 },
  pill: {
    height: 60,
    borderRadius: 30,
    paddingHorizontal: 28,
    backgroundColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillOff: { backgroundColor: COLORS.line },
  pillOutline: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: COLORS.ink },
  pillOutlineOff: { borderColor: COLORS.line },
  pillSmall: { height: 44, borderRadius: 22, paddingHorizontal: 20 },
  pillText: { fontFamily: FONTS.bold, fontSize: 19, color: COLORS.white },
  pillTextSmall: { fontFamily: FONTS.semibold, fontSize: 16 },
  bar: { flexDirection: 'row', overflow: 'hidden', backgroundColor: COLORS.teal },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 16,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },
  rowLabel: { fontFamily: FONTS.medium, fontSize: 16, color: COLORS.grey, flexShrink: 1 },
  rowValue: { fontFamily: FONTS.bold, fontSize: 18, color: COLORS.ink },
  keypad: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 10 },
  key: { width: '33.333%', alignItems: 'center', justifyContent: 'center', borderRadius: 16 },
  keyPressed: { backgroundColor: COLORS.line },
  keyText: { fontFamily: FONTS.semibold, fontSize: 28, color: COLORS.ink },
  big: { fontFamily: FONTS.black, color: COLORS.ink },
  page: { flex: 1, backgroundColor: COLORS.paper, alignItems: 'center' },
  pageInner: { flex: 1, width: '100%', maxWidth: MAX_WIDTH },
  pageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 24,
    paddingTop: topInset,
    paddingBottom: 12,
  },
  pageTitle: { fontFamily: FONTS.bold, fontSize: 24, color: COLORS.ink },
  pageBody: { paddingHorizontal: 24, paddingBottom: 16, flexGrow: 1 },
  pageFooter: { paddingHorizontal: 24, paddingTop: 4, paddingBottom: 28 },
  hintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
    marginBottom: 18,
  },
  hint: { fontFamily: FONTS.medium, fontSize: 17, color: COLORS.grey, flexShrink: 1 },
});
