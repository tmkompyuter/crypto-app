import React from 'react';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import { useSettings } from '../state/SettingsContext';
import { Card, Screen, StepList, Subtitle, Title } from '../ui/Primitives';

export default function StepsScreen({
  route,
}: NativeStackScreenProps<RootStackParamList, 'Steps'>) {
  const { t } = useSettings();
  const { title, steps } = route.params;

  return (
    <Screen>
      <Title>{title}</Title>
      <Subtitle>
        {t('common.steps')} · {steps.length}
      </Subtitle>
      <Card>
        <StepList steps={steps} />
      </Card>
    </Screen>
  );
}
