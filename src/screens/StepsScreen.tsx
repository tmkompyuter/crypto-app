import React, { useMemo } from 'react';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import { buildLesson } from '../animation/lesson';
import { toSteps } from '../animation/summary';
import { Screen, StepList, Subtitle, Title } from '../ui/Primitives';

export default function StepsScreen({ route }: NativeStackScreenProps<RootStackParamList, 'Steps'>) {
  const { title, id, params, steps, output } = route.params;
  const list = useMemo(() => toSteps(buildLesson(id, params, steps, output)), [id, params, steps, output]);
  return (
    <Screen>
      <Title>{title}</Title>
      <Subtitle>{params.text}</Subtitle>
      <StepList steps={list} />
    </Screen>
  );
}
