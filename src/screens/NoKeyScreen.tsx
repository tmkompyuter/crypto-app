import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSettings } from '../state/SettingsContext';
import {
  Button,
  Card,
  ErrorBox,
  Input,
  Label,
  Screen,
  Subtitle,
  Title,
} from '../ui/Primitives';
import { caesarBruteForce } from '../algorithms/caesar';
import { railFenceBruteForce } from '../algorithms/railfence';
import { AlgoError } from '../algorithms/types';

type Mode = 'caesar' | 'railfence';

export default function NoKeyScreen() {
  const { palette, t } = useSettings();
  const [mode, setMode] = useState<Mode>('caesar');
  const [cipher, setCipher] = useState('');
  const [rows, setRows] = useState<{ label: string; text: string }[]>([]);
  const [error, setError] = useState<string | undefined>();

  const run = () => {
    setError(undefined);
    try {
      if (mode === 'caesar') {
        setRows(
          caesarBruteForce(cipher).map((r) => ({
            label: `${t('common.shift')} ${r.shift}`,
            text: r.text,
          }))
        );
      } else {
        setRows(
          railFenceBruteForce(cipher).map((r) => ({
            label: `${t('common.rails')}: ${r.rails}`,
            text: r.text,
          }))
        );
      }
    } catch (e) {
      setRows([]);
      if (e instanceof AlgoError) setError(t(e.key, e.params));
      else setError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <Screen>
      <Title>{t('nokey.title')}</Title>
      <Subtitle>{t('nokey.hint')}</Subtitle>

      <Card>
        <Label>{t('nokey.method')}</Label>
        <View style={styles.row}>
          <Button
            title={t('methods.caesar')}
            variant={mode === 'caesar' ? 'primary' : 'secondary'}
            onPress={() => setMode('caesar')}
            style={{ flex: 1 }}
          />
          <Button
            title={t('methods.railfence')}
            variant={mode === 'railfence' ? 'primary' : 'secondary'}
            onPress={() => setMode('railfence')}
            style={{ flex: 1 }}
          />
        </View>

        <Label>{t('nokey.cipherLabel')}</Label>
        <Input value={cipher} onChangeText={setCipher} multiline />
        <Button title={t('common.compute')} onPress={run} />
      </Card>

      <ErrorBox message={error} />

      {rows.length > 0 ? (
        <Card>
          <Label>
            {mode === 'caesar'
              ? t('nokey.caesarResult')
              : t('nokey.railResult')}
          </Label>
          {rows.map((r, i) => (
            <View
              key={i}
              style={[styles.rowBox, { borderColor: palette.border }]}
            >
              <Text style={[styles.rowLabel, { color: palette.muted }]}>
                {r.label}
              </Text>
              <Text selectable style={[styles.rowText, { color: palette.text }]}>
                {r.text}
              </Text>
            </View>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  rowBox: { borderTopWidth: 1, paddingVertical: 8, gap: 2 },
  rowLabel: { fontSize: 12, fontWeight: '600' },
  rowText: { fontSize: 14, fontFamily: 'monospace', lineHeight: 20 },
});
