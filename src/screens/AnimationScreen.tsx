import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, ScrollView, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import { useSettings } from '../state/SettingsContext';
import { Button, Card, Screen, Subtitle, Title } from '../ui/Primitives';
import { buildFrames, skipSection } from '../animation/frames';
import { buildVisuals, sboxBoard, traceVisuals } from '../animation/visuals';

const SPEEDS = [1400, 700, 250];

export default function AnimationScreen({ route }: NativeStackScreenProps<RootStackParamList, 'Animate'>) {
  const { palette, t } = useSettings();
  const { title, steps, id, params } = route.params;
  // pictures first, then every calculation
  const frames = useMemo(
    () => [...buildVisuals(id, params), ...traceVisuals(id, steps), ...buildFrames(steps)],
    [id, params, steps]
  );
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const pop = useRef(new Animated.Value(1)).current;
  const frame = frames[index];

  useEffect(() => {
    pop.setValue(0);
    Animated.timing(pop, { toValue: 1, duration: 220, useNativeDriver: true }).start();
  }, [index, pop]);

  useEffect(() => {
    if (!playing) return;
    if (index >= frames.length - 1) {
      setPlaying(false);
      return;
    }
    const id = setTimeout(() => setIndex((i) => i + 1), SPEEDS[speed]);
    return () => clearTimeout(id);
  }, [playing, index, speed, frames.length]);

  const go = (i: number) => {
    setPlaying(false);
    setIndex(Math.max(0, Math.min(frames.length - 1, i)));
  };
  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [1.35, 1] });
  const slide = pop.interpolate({ inputRange: [0, 1], outputRange: [32, 0] });
  if (!frame) return null;
  // while SubBytes runs, show where the current byte is found in the S-box
  const boards = frame.boards ?? (frame.step.key === 'steps.aes.subBytes' && frame.active && !params.decrypt
    ? [sboxBoard(parseInt(frame.lines[0].slice(0, 2), 16))]
    : []);

  return (
    <Screen>
      <Title>{title}</Title>
      <Subtitle>
        {index + 1} / {frames.length}
      </Subtitle>
      <Card>
        {frame.path.length > 0 ? (
          <Subtitle>{frame.path.map((s) => t(s.key, s.params)).join(' › ')}</Subtitle>
        ) : null}
        <Text style={{ color: palette.primary, fontSize: 18, fontWeight: '700' }}>
          {t(frame.step.key, frame.step.params)}
        </Text>
        {frame.step.note ? (
          <Text style={{ color: palette.text, lineHeight: 20 }}>{t(frame.step.note)}</Text>
        ) : null}
        {frame.grid ? (
          <View style={{ gap: 4, alignSelf: 'center' }}>
            {frame.grid.map((row, r) => (
              <View key={r} style={{ flexDirection: 'row', gap: 4 }}>
                {row.map((cell, c) => {
                  const on = frame.active?.[0] === r && (frame.active[1] === c || frame.active[1] === -1);
                  const moving = on && frame.active![1] === -1;
                  return (
                    <Animated.View
                      key={c}
                      style={{
                        minWidth: 44,
                        paddingVertical: 10,
                        paddingHorizontal: 4,
                        borderRadius: 8,
                        borderWidth: 1,
                        alignItems: 'center',
                        borderColor: on ? palette.primary : palette.border,
                        backgroundColor: on ? palette.primary : palette.gridCell,
                        transform: moving ? [{ translateX: slide }] : on ? [{ scale }] : [],
                      }}
                    >
                      <Text style={{ fontFamily: 'monospace', fontSize: 16, color: on ? palette.primaryText : palette.primary }}>
                        {cell}
                      </Text>
                    </Animated.View>
                  );
                })}
              </View>
            ))}
          </View>
        ) : null}
        {boards.map((board, b) => (
          <View key={b} style={{ gap: 4 }}>
            {board.label ? <Subtitle>{board.label}</Subtitle> : null}
            <ScrollView horizontal contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}>
              <View style={{ gap: board.small ? 1 : 4 }}>
                {board.cells.map((row, r) => (
                  <View key={r} style={{ flexDirection: 'row', gap: board.small ? 1 : 4 }}>
                    {row.map((cell, c) => {
                      const on = board.hot?.some(([hr, hc]) => hr === r && hc === c);
                      return (
                        <Animated.View
                          key={c}
                          style={{
                            width: board.small ? (board.cells.length > 10 ? 18 : 21) : undefined,
                            minWidth: board.small ? undefined : 40,
                            paddingVertical: board.small ? 2 : 8,
                            paddingHorizontal: board.small ? 0 : 6,
                            alignItems: 'center',
                            borderRadius: 4,
                            backgroundColor: on ? palette.primary : palette.gridCell,
                            opacity: on ? pop : 1,
                          }}
                        >
                          <Text style={{ fontFamily: 'monospace', fontSize: board.small ? (board.cells.length > 10 ? 9 : 13) : 13, color: on ? palette.primaryText : palette.primary }}>
                            {cell}
                          </Text>
                        </Animated.View>
                      );
                    })}
                  </View>
                ))}
              </View>
            </ScrollView>
          </View>
        ))}
        <Animated.View style={{ opacity: pop, gap: 2 }}>
          {frame.lines.map((line, i) => (
            <Text key={i} selectable style={{ fontFamily: 'monospace', fontSize: 12, color: palette.muted }}>
              {line}
            </Text>
          ))}
        </Animated.View>
      </Card>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        <Button title="⏮" variant="secondary" style={{ flex: 1 }} onPress={() => go(skipSection(frames, index, -1))} />
        <Button title="◀" variant="secondary" style={{ flex: 1 }} onPress={() => go(index - 1)} />
        <Button title={playing ? '⏸' : '▶'} style={{ flex: 2 }} onPress={() => setPlaying((v) => !v)} />
        <Button title="▷" variant="secondary" style={{ flex: 1 }} onPress={() => go(index + 1)} />
        <Button title="⏭" variant="secondary" style={{ flex: 1 }} onPress={() => go(skipSection(frames, index, 1))} />
      </View>
      <Button title={['×0.5', '×1', '×3'][speed]} variant="ghost" onPress={() => setSpeed((s) => (s + 1) % 3)} />
    </Screen>
  );
}
