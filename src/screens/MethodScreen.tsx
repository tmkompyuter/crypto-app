import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import { useSettings } from '../state/SettingsContext';
import {
  Button,
  Card,
  ErrorBox,
  Input,
  Label,
  ResultBox,
  Screen,
  Subtitle,
  Title,
  ToggleRow,
  WarningList,
} from '../ui/Primitives';
import { FillMode } from '../algorithms/hill';
import { AlgoError, AlgoResult, Warning } from '../algorithms/types';
import { deriveRsa, methodById, RunParams } from '../methods/defs';

export default function MethodScreen({
  route,
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'Method'>) {
  const { palette, t } = useSettings();
  const method = methodById(route.params.id)!;

  const [text, setText] = useState('');
  const [key, setKey] = useState('');
  const [number, setNumber] = useState('');
  const [matrix, setMatrix] = useState<[string, string, string, string]>(['', '', '', '']);
  const [fill, setFill] = useState<FillMode>('rows');
  const [hexInput, setHexInput] = useState(false);
  const [compare, setCompare] = useState('');
  const [rsaP, setRsaP] = useState('');
  const [rsaQ, setRsaQ] = useState('');
  const [rsaE, setRsaE] = useState('');
  const [rsaN, setRsaN] = useState('');
  const [rsaD, setRsaD] = useState('');
  const [rsaMessage, setRsaMessage] = useState('');

  const [result, setResult] = useState<AlgoResult | null>(null);
  const [error, setError] = useState<string | undefined>();
  const [mode, setMode] = useState<'encrypt' | 'decrypt'>('encrypt');

  const params: RunParams = useMemo(
    () => ({
      text,
      key,
      decrypt: mode === 'decrypt',
      number,
      matrix,
      fill,
      hexInput,
      compare,
      rsa: { p: rsaP, q: rsaQ, e: rsaE, n: rsaN, d: rsaD, message: rsaMessage },
    }),
    [text, key, mode, number, matrix, fill, hexInput, compare, rsaP, rsaQ, rsaE, rsaN, rsaD, rsaMessage]
  );

  const run = (decrypt: boolean) => {
    setMode(decrypt ? 'decrypt' : 'encrypt');
    setError(undefined);
    try {
      const res = method.run({ ...params, decrypt });
      setResult(res);
    } catch (e) {
      setResult(null);
      if (e instanceof AlgoError) setError(t(e.key, e.params));
      else setError(e instanceof Error ? e.message : String(e));
    }
  };

  const applyExample = () => {
    setText(method.example.text);
    setKey(method.example.key ?? '');
    setNumber(method.example.number ?? '');
    if (method.example.matrix) setMatrix(method.example.matrix);
    if (method.example.rsa) {
      setRsaP(method.example.rsa.p);
      setRsaQ(method.example.rsa.q);
      setRsaE(method.example.rsa.e);
      setRsaN('');
      setRsaD('');
      setRsaMessage(method.example.text);
    }
    setResult(null);
    setError(undefined);
  };

  const buildRsaKey = () => {
    setError(undefined);
    try {
      const { n, d } = deriveRsa(rsaP, rsaQ, rsaE);
      setRsaN(n);
      setRsaD(d);
    } catch (e) {
      if (e instanceof AlgoError) setError(t(e.key, e.params));
      else setError(e instanceof Error ? e.message : String(e));
    }
  };

  const info = result?.info;
  const infoText = info ? t(info.key, info.params) : undefined;
  const infoColor =
    info?.key === 'info.sha.noMatch' ? palette.danger : palette.ok;

  return (
    <Screen>
      <Title>{t(method.titleKey)}</Title>
      <Subtitle>{t(method.descKey)}</Subtitle>

      <Card>
        <Label>
          {method.field === 'rsa' ? t('method.rsaMessage') : t('common.text')}
        </Label>
        <Input
          value={method.field === 'rsa' ? rsaMessage : text}
          onChangeText={method.field === 'rsa' ? setRsaMessage : setText}
          placeholder={
            method.field === 'rsa'
              ? t('method.rsaMessagePlaceholder')
              : t('method.textPlaceholder')
          }
          multiline
          autoCapitalize={method.field === 'rsa' ? 'none' : 'characters'}
        />

        {method.field === 'textKey' ? (
          <View style={{ gap: 8 }}>
            <Label>{t('common.key')}</Label>
            <Input
              value={key}
              onChangeText={setKey}
              placeholder={
                method.id === 'aes'
                  ? hexInput
                    ? t('method.aesKeyHexPlaceholder')
                    : t('method.aesKeyPlaceholder')
                  : t('method.keyPlaceholder')
              }
              autoCapitalize="none"
            />
            {method.id === 'aes' || method.id === 'blowfish' ? (
              <ToggleRow
                label={t('common.hexInput')}
                value={hexInput}
                onToggle={() => setHexInput((v) => !v)}
              />
            ) : null}
          </View>
        ) : null}

        {method.field === 'number' ? (
          <View style={{ gap: 8 }}>
            <Label>
              {method.id === 'railfence' ? t('common.rails') : t('common.shift')}
            </Label>
            <Input
              value={number}
              onChangeText={setNumber}
              placeholder="2"
              keyboardType="number-pad"
              autoCapitalize="none"
            />
          </View>
        ) : null}

        {method.field === 'matrix' ? (
          <View style={{ gap: 8 }}>
            <Label>{t('common.key')}</Label>
            <View style={styles.matrixRow}>
              {matrix.map((value, i) => (
                <Input
                  key={i}
                  value={value}
                  onChangeText={(v) =>
                    setMatrix((prev) => {
                      const next = [...prev] as [string, string, string, string];
                      next[i] = v;
                      return next;
                    })
                  }
                  placeholder={t('method.matrixPlaceholder')}
                  keyboardType="number-pad"
                  autoCapitalize="none"
                  style={{ flex: 1 }}
                />
              ))}
            </View>
            <Label>{t('method.fillMode')}</Label>
            <View style={styles.choiceRow}>
              <Button
                title={t('method.fillRows')}
                variant={fill === 'rows' ? 'primary' : 'secondary'}
                onPress={() => setFill('rows')}
                style={{ flex: 1 }}
              />
              <Button
                title={t('method.fillColumns')}
                variant={fill === 'columns' ? 'primary' : 'secondary'}
                onPress={() => setFill('columns')}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        ) : null}

        {method.field === 'elgamal' ? (
          <View style={styles.matrixRow}>
            {['p', 'g', 'x', 'k'].map((name, i) => (
              <Input
                key={name}
                value={matrix[i]}
                onChangeText={(v) =>
                  setMatrix((prev) => {
                    const next = [...prev] as [string, string, string, string];
                    next[i] = v;
                    return next;
                  })
                }
                placeholder={name}
                keyboardType="number-pad"
                autoCapitalize="none"
                style={{ flex: 1 }}
              />
            ))}
          </View>
        ) : null}
        {method.field === 'elgamal' ? <Subtitle>{t('method.elgamalHint')}</Subtitle> : null}

        {method.field === 'rsa' ? (
          <View style={{ gap: 8 }}>
            <Label>{t('method.rsaKeyTitle')}</Label>
            <View style={styles.matrixRow}>
              <Input
                value={rsaP}
                onChangeText={setRsaP}
                placeholder={t('method.rsaP')}
                keyboardType="number-pad"
                autoCapitalize="none"
                style={{ flex: 1 }}
              />
              <Input
                value={rsaQ}
                onChangeText={setRsaQ}
                placeholder={t('method.rsaQ')}
                keyboardType="number-pad"
                autoCapitalize="none"
                style={{ flex: 1 }}
              />
              <Input
                value={rsaE}
                onChangeText={setRsaE}
                placeholder={t('method.rsaE')}
                keyboardType="number-pad"
                autoCapitalize="none"
                style={{ flex: 1 }}
              />
            </View>
            <Button
              title={t('method.rsaGenerate')}
              variant="secondary"
              onPress={buildRsaKey}
            />
            <Subtitle>{t('method.rsaUsePair')}</Subtitle>
            <View style={styles.matrixRow}>
              <Input
                value={rsaN}
                onChangeText={setRsaN}
                placeholder={t('method.rsaN')}
                keyboardType="number-pad"
                autoCapitalize="none"
                style={{ flex: 1 }}
              />
              <Input
                value={rsaD}
                onChangeText={setRsaD}
                placeholder={t('method.rsaD')}
                keyboardType="number-pad"
                autoCapitalize="none"
                style={{ flex: 1 }}
              />
            </View>
            <Input
              value={rsaMessage}
              onChangeText={setRsaMessage}
              placeholder={t('method.rsaMessagePlaceholder')}
              autoCapitalize="none"
            />
          </View>
        ) : null}

        {method.field === 'hash' ? (
          <View style={{ gap: 8 }}>
            <Label>{t('method.shaCompareLabel')}</Label>
            <Input
              value={compare}
              onChangeText={setCompare}
              placeholder={t('method.shaComparePlaceholder')}
              autoCapitalize="none"
            />
          </View>
        ) : null}

        <View style={styles.choiceRow}>
          {method.hasDecrypt ? (
            <>
              <Button
                title={t('common.encrypt')}
                onPress={() => run(false)}
                style={{ flex: 1 }}
              />
              <Button
                title={t('common.decrypt')}
                variant="secondary"
                onPress={() => run(true)}
                style={{ flex: 1 }}
              />
            </>
          ) : (
            <Button
              title={t('common.compute')}
              onPress={() => run(false)}
              style={{ flex: 1 }}
            />
          )}
        </View>
        <Button
          title={t('common.example')}
          variant="ghost"
          onPress={applyExample}
        />
      </Card>

      <ErrorBox message={error} />

      {result ? (
        <Card>
          <ResultBox
            label={t('common.result')}
            value={result.output}
            copyLabel={t('common.copy')}
            copiedLabel={t('common.copied')}
          />
          {infoText ? (
            <Text style={[styles.info, { color: infoColor }]} selectable>
              {infoText}
            </Text>
          ) : null}
          <WarningList warnings={result.warnings as Warning[] | undefined} />
          <Button
            title={t('common.animate')}
            onPress={() =>
              navigation.navigate('Animate', {
                title: t(method.titleKey),
                steps: result.steps,
                id: method.id,
                params,
              })
            }
          />
          <Button
            variant="secondary"
            title={t('common.showSteps')}
            onPress={() =>
              navigation.navigate('Steps', {
                title: t(method.titleKey),
                steps: result.steps,
              })
            }
          />
        </Card>
      ) : (
        <Subtitle>{t('common.noResult')}</Subtitle>
      )}

      <Text style={{ color: palette.muted, fontSize: 12 }}>
        {t('common.alphabetNote')}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  matrixRow: { flexDirection: 'row', gap: 8 },
  choiceRow: { flexDirection: 'row', gap: 8 },
  info: { fontSize: 15, fontWeight: '600' },
});
