import React from 'react';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import { METHODS, MethodDef, RunParams } from '../methods/defs';
import { useSettings } from '../state/SettingsContext';
import { Button, Card, Screen, Subtitle, Title } from '../ui/Primitives';

/** Every lesson runs on the method's own example. */
export function exampleParams(m: MethodDef): RunParams {
  const e = m.example;
  return {
    text: e.text,
    key: e.key ?? '',
    decrypt: false,
    number: e.number ?? '',
    matrix: e.matrix ?? ['', '', '', ''],
    fill: 'rows',
    hexInput: false,
    compare: '',
    rsa: { p: '', q: '', e: '', n: '', d: '', ...e.rsa, message: e.rsa ? e.text : '' },
  };
}

// the four methods that have the most detailed lessons come first
const FIRST = ['sha256', 'aes', 'blowfish', 'elgamal'];

export default function LessonsScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'Lessons'>) {
  const { t } = useSettings();
  const list = [...METHODS].sort(
    (a, b) => (FIRST.indexOf(a.id) + 1 || 99) - (FIRST.indexOf(b.id) + 1 || 99)
  );
  return (
    <Screen>
      <Title>{t('common.lessons')}</Title>
      <Subtitle>{t('common.lessons.desc')}</Subtitle>
      <Card>
        {list.map((m) => (
          <Button
            key={m.id}
            title={t(m.titleKey)}
            variant="secondary"
            onPress={() => {
              const params = exampleParams(m);
              const res = m.run(params);
              navigation.navigate('Animate', {
                title: t(m.titleKey), id: m.id, params, steps: res.steps, output: res.output,
              });
            }}
          />
        ))}
      </Card>
    </Screen>
  );
}
