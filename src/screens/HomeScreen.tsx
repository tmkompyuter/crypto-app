import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import { useSettings } from '../state/SettingsContext';
import { Button, Card, Screen, Subtitle, Title } from '../ui/Primitives';
import { METHODS, Category } from '../methods/defs';

const CATEGORIES: Category[] = ['classical', 'modern', 'publickey', 'hash'];

const ACCENT: Record<Category, { color: string; icon: string }> = {
  classical: { color: '#39FF88', icon: 'Aa' },
  modern: { color: '#22D3EE', icon: '01' },
  publickey: { color: '#C084FC', icon: 'PK' },
  hash: { color: '#FFD166', icon: '#' },
};

export default function HomeScreen({
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'Home'>) {
  const { palette, t, theme } = useSettings();
  // neon accents are unreadable on white, so the light theme uses one dark green
  const accent = (c: Category) => (theme === 'dark' ? ACCENT[c].color : palette.primary);

  return (
    <Screen>
      <View style={{ gap: 4 }}>
        <Text style={[styles.prompt, { color: palette.primary }]}>&gt;_ crypto</Text>
        <Title>{t('app.title')}</Title>
        <Subtitle>{t('app.subtitle')}</Subtitle>
      </View>

      <Card>
        <Subtitle>{t('common.offline')}</Subtitle>
        <Subtitle>{t('common.alphabetNote')}</Subtitle>
      </Card>

      <Card style={{ borderColor: palette.primary }}>
        <Title>{t('common.lessons')}</Title>
        <Subtitle>{t('common.lessons.desc')}</Subtitle>
        <Button title={t('common.animate')} onPress={() => navigation.navigate('Lessons')} />
      </Card>

      <Subtitle>{t('home.chooseCategory')}</Subtitle>

      {CATEGORIES.map((cat) => (
        <Card key={cat} style={{ borderColor: accent(cat) }}>
          <Title>{t(`home.${cat}`)}</Title>
          <Subtitle>{t(`home.${cat}.desc`)}</Subtitle>
          <View style={{ gap: 8 }}>
            {METHODS.filter((m) => m.category === cat).map((m) => (
              <Pressable
                key={m.id}
                onPress={() => navigation.navigate('Method', { id: m.id })}
                style={({ pressed }) => [
                  styles.methodRow,
                  {
                    backgroundColor: palette.cardAlt,
                    borderColor: palette.border,
                    opacity: pressed ? 0.75 : 1,
                  },
                ]}
              >
                <View style={[styles.badge, { borderColor: accent(cat) }]}>
                  <Text style={[styles.badgeText, { color: accent(cat) }]}>{ACCENT[cat].icon}</Text>
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.methodTitle, { color: palette.text }]}>
                    {t(m.titleKey)}
                  </Text>
                  <Text style={{ color: palette.muted, fontSize: 13 }}>
                    {t(m.descKey)}
                  </Text>
                </View>
                <Text style={{ color: accent(cat), fontSize: 24 }}>›</Text>
              </Pressable>
            ))}
          </View>
        </Card>
      ))}

      <Card>
        <Title>{t('home.noKey')}</Title>
        <Subtitle>{t('home.noKey.desc')}</Subtitle>
        <Button
          title={t('home.noKey')}
          onPress={() => navigation.navigate('NoKey')}
        />
      </Card>

      <Card>
        <Title>{t('home.settings')}</Title>
        <Subtitle>{t('home.settings.desc')}</Subtitle>
        <Button
          title={t('common.settings')}
          variant="secondary"
          onPress={() => navigation.navigate('Settings')}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  methodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  methodTitle: { fontSize: 16, fontWeight: '700' },
  prompt: { fontFamily: 'monospace', fontSize: 13, letterSpacing: 2 },
  badge: { width: 40, height: 40, borderRadius: 10, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontFamily: 'monospace', fontWeight: '800', fontSize: 14 },
});
