/** Small presentational building blocks shared by the screens. */
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  ViewStyle,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useSettings } from '../state/SettingsContext';
import { Step, Warning } from '../algorithms/types';

export function Screen({
  children,
  scroll = true,
}: {
  children: React.ReactNode;
  scroll?: boolean;
}) {
  const { palette } = useSettings();
  const content = (
    <View style={[styles.screenInner, { paddingBottom: 40 }]}>{children}</View>
  );
  if (!scroll) return <View style={[styles.flex, { backgroundColor: palette.bg }]}>{content}</View>;
  return (
    <ScrollView
      style={{ backgroundColor: palette.bg }}
      contentContainerStyle={styles.flexGrow}
      keyboardShouldPersistTaps="handled"
    >
      {content}
    </ScrollView>
  );
}

export function Card({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  const { palette } = useSettings();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: palette.card, borderColor: palette.border },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Title({ children }: { children: React.ReactNode }) {
  const { palette } = useSettings();
  return (
    <Text style={[styles.title, { color: palette.text }]}>{children}</Text>
  );
}

export function Subtitle({ children }: { children: React.ReactNode }) {
  const { palette } = useSettings();
  return (
    <Text style={[styles.subtitle, { color: palette.muted }]}>{children}</Text>
  );
}

export function Label({ children }: { children: React.ReactNode }) {
  const { palette } = useSettings();
  return <Text style={[styles.label, { color: palette.muted }]}>{children}</Text>;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost';
  disabled?: boolean;
  style?: ViewStyle;
}) {
  const { palette } = useSettings();
  const bg =
    variant === 'primary'
      ? palette.primary
      : variant === 'secondary'
      ? palette.cardAlt
      : 'transparent';
  const fg = variant === 'primary' ? palette.primaryText : palette.text;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: bg,
          borderColor: variant === 'ghost' ? palette.border : bg,
          opacity: disabled ? 0.45 : pressed ? 0.8 : 1,
        },
        style,
      ]}
    >
      <Text style={[styles.buttonText, { color: fg }]} numberOfLines={1}>
        {title}
      </Text>
    </Pressable>
  );
}

export function Input({
  value,
  onChangeText,
  placeholder,
  multiline,
  keyboardType,
  autoCapitalize = 'characters',
  maxLength,
  style,
  monospace,
}: {
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  multiline?: boolean;
  keyboardType?: 'default' | 'number-pad';
  autoCapitalize?: 'none' | 'characters';
  maxLength?: number;
  style?: ViewStyle;
  monospace?: boolean;
}) {
  const { palette } = useSettings();
  return (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={palette.muted}
      multiline={multiline}
      keyboardType={keyboardType}
      autoCapitalize={autoCapitalize}
      autoCorrect={false}
      maxLength={maxLength}
      style={[
        styles.input,
        {
          backgroundColor: palette.cardAlt,
          borderColor: palette.border,
          color: palette.text,
          minHeight: multiline ? 92 : 46,
          fontFamily: monospace ? 'monospace' : undefined,
        },
        style,
      ]}
    />
  );
}

export function ToggleRow({
  label,
  value,
  onToggle,
}: {
  label: string;
  value: boolean;
  onToggle: () => void;
}) {
  const { palette } = useSettings();
  return (
    <Pressable
      onPress={onToggle}
      style={styles.toggleRow}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
    >
      <View
        style={[
          styles.checkbox,
          {
            borderColor: value ? palette.primary : palette.border,
            backgroundColor: value ? palette.primary : 'transparent',
          },
        ]}
      >
        {value ? (
          <Text style={[styles.checkMark, { color: palette.primaryText }]}>✓</Text>
        ) : null}
      </View>
      <Text style={[styles.toggleLabel, { color: palette.text }]}>{label}</Text>
    </Pressable>
  );
}

export function ResultBox({
  value,
  label,
  copyLabel,
  copiedLabel,
}: {
  value: string;
  label: string;
  copyLabel: string;
  copiedLabel: string;
}) {
  const { palette } = useSettings();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await Clipboard.setStringAsync(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      // clipboard unavailable
    }
  };
  return (
    <View style={{ gap: 8 }}>
      <Label>{label}</Label>
      <View
        style={[
          styles.resultBox,
          { backgroundColor: palette.gridCell, borderColor: palette.primary },
        ]}
      >
        <Text
          selectable
          style={[styles.resultText, { color: palette.primary }]}
        >
          {value}
        </Text>
      </View>
      <Button
        title={copied ? copiedLabel : copyLabel}
        variant="secondary"
        onPress={copy}
      />
    </View>
  );
}

export function WarningList({ warnings }: { warnings?: Warning[] }) {
  const { palette, t } = useSettings();
  if (!warnings || warnings.length === 0) return null;
  return (
    <View style={{ gap: 8 }}>
      {warnings.map((w, i) => (
        <View
          key={`${w.key}-${i}`}
          style={[
            styles.warnBox,
            { backgroundColor: palette.cardAlt, borderColor: palette.warn },
          ]}
        >
          <Text style={[styles.warnTitle, { color: palette.warn }]}>
            {t('common.warning')}
          </Text>
          <Text style={{ color: palette.text }}>{t(w.key, w.params)}</Text>
        </View>
      ))}
    </View>
  );
}

export function ErrorBox({ message }: { message?: string }) {
  const { palette } = useSettings();
  if (!message) return null;
  return (
    <View
      style={[
        styles.warnBox,
        { backgroundColor: palette.cardAlt, borderColor: palette.danger },
      ]}
    >
      <Text style={{ color: palette.danger }}>{message}</Text>
    </View>
  );
}

export function Grid({ rows }: { rows: string[][] }) {
  const { palette } = useSettings();
  return (
    <View style={{ gap: 4 }}>
      {rows.map((row, r) => (
        <View key={r} style={styles.gridRow}>
          {row.map((cell, c) => (
            <View
              key={c}
              style={[
                styles.gridCell,
                {
                  backgroundColor: palette.gridCell,
                  borderColor: palette.border,
                },
              ]}
            >
              <Text style={[styles.gridText, { color: palette.primary }]}>{cell}</Text>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

/** Renders the translated steps of an algorithm result. */
function StepItem({ step, initial, depth = 0 }: { step: Step; initial: boolean; depth?: number }) {
  const { palette, t } = useSettings();
  const [open, setOpen] = React.useState(initial && depth < 2); // "open all" stops at two levels
  return (
    <View
      style={[
        styles.stepBox,
        { borderColor: palette.border, borderLeftColor: palette.primary, backgroundColor: palette.cardAlt },
      ]}
    >
      <Pressable onPress={() => setOpen((v) => !v)} accessibilityRole="button" accessibilityState={{ expanded: open }}>
        <Text style={[styles.stepTitle, { color: palette.text }]}>
          {open ? '▾ ' : '▸ '}
          {t(step.key, step.params)}
        </Text>
      </Pressable>
      {open && step.note ? (
        <Text style={{ color: palette.text, fontSize: 14, lineHeight: 20 }}>{t(step.note)}</Text>
      ) : null}
      {open && step.grid ? <Grid rows={step.grid} /> : null}
      {open && step.lines && step.lines.length > 0 ? (
        <View style={{ gap: 2 }}>
          {step.lines.map((line, j) => (
            <Text key={j} selectable style={[styles.stepLine, { color: palette.muted }]}>
              {line}
            </Text>
          ))}
        </View>
      ) : null}
      {/* closed children are not mounted, which keeps long traces fast */}
      {open && step.details ? (
        <View style={{ gap: 8 }}>
          {step.details.map((child, i) => (
            <StepItem key={`${child.key}-${i}`} step={child} initial={initial} depth={depth + 1} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

export function StepList({ steps }: { steps: Step[] }) {
  const { t } = useSettings();
  // changing the version remounts the list in the requested state
  const [view, setView] = React.useState({ version: 0, open: false });
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button title={t('common.expandAll')} variant="secondary" style={{ flex: 1 }}
          onPress={() => setView((v) => ({ version: v.version + 1, open: true }))} />
        <Button title={t('common.collapseAll')} variant="ghost" style={{ flex: 1 }}
          onPress={() => setView((v) => ({ version: v.version + 1, open: false }))} />
      </View>
      {steps.map((step, i) => (
        <StepItem key={`${view.version}-${i}`} step={step} initial={view.open} />
      ))}
    </View>
  );
}

export function Loading({ visible }: { visible: boolean }) {
  const { palette } = useSettings();
  if (!visible) return null;
  return <ActivityIndicator color={palette.primary} style={{ marginVertical: 12 }} />;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  flexGrow: { flexGrow: 1 },
  screenInner: { padding: 16, gap: 14 },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  title: { fontSize: 24, fontWeight: '800', fontFamily: 'monospace' },
  subtitle: { fontSize: 14, lineHeight: 20 },
  label: { fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: '600' },
  button: {
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  buttonText: { fontSize: 15, fontWeight: '700', fontFamily: 'monospace', letterSpacing: 0.5 },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    textAlignVertical: 'top',
  },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkMark: { fontSize: 14, fontWeight: '700' },
  toggleLabel: { fontSize: 15 },
  resultBox: { borderRadius: 10, borderWidth: 1, padding: 12 },
  resultText: { fontSize: 16, fontFamily: 'monospace', lineHeight: 22 },
  warnBox: { borderRadius: 10, borderLeftWidth: 4, padding: 10, gap: 4 },
  warnTitle: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase' },
  gridRow: { flexDirection: 'row', gap: 4 },
  gridCell: {
    minWidth: 42,
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
  },
  gridText: { fontSize: 13, fontFamily: 'monospace' },
  stepBox: { borderRadius: 12, borderWidth: 1, borderLeftWidth: 4, padding: 12, gap: 8 },
  stepTitle: { fontSize: 14, fontWeight: '700' },
  stepLine: { fontSize: 13, fontFamily: 'monospace', lineHeight: 19 },
});
