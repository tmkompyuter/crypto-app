import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import { useSettings } from '../state/SettingsContext';
import { Button, Card, Screen, Subtitle, Title } from '../ui/Primitives';
import { METHODS, Category } from '../methods/defs';

const CATEGORIES: Category[] = ['classical', 'modern', 'publickey', 'hash'];

export default function HomeScreen({
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'Home'>) {
  const { palette, t } = useSettings();

  return (
    <Screen>
      <View style={{ gap: 4 }}>
        <Title>{t('app.title')}</Title>
        <Subtitle>{t('app.subtitle')}</Subtitle>
      </View>

      <Card>
        <Subtitle>{t('common.offline')}</Subtitle>
        <Subtitle>{t('common.alphabetNote')}</Subtitle>
      </Card>

      <Subtitle>{t('home.chooseCategory')}</Subtitle>

      {CATEGORIES.map((cat) => (
        <Card key={cat}>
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
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.methodTitle, { color: palette.text }]}>
                    {t(m.titleKey)}
                  </Text>
                  <Text style={{ color: palette.muted, fontSize: 13 }}>
                    {t(m.descKey)}
                  </Text>
                </View>
                <Text style={{ color: palette.primary, fontSize: 20 }}>›</Text>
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
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  methodTitle: { fontSize: 15, fontWeight: '600' },
});
