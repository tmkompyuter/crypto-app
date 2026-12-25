import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSettings } from '../state/SettingsContext';
import { Button, Card, Label, Screen, Subtitle, Title } from '../ui/Primitives';
import { LANGS } from '../i18n';

export default function SettingsScreen() {
  const { lang, theme, palette, setLang, setTheme, t } = useSettings();

  return (
    <Screen>
      <Title>{t('settings.title')}</Title>

      <Card>
        <Label>{t('settings.language')}</Label>
        <View style={{ gap: 8 }}>
          {LANGS.map((code) => (
            <Button
              key={code}
              title={`${t(`settings.lang.${code}`)}${lang === code ? '  ✓' : ''}`}
              variant={lang === code ? 'primary' : 'secondary'}
              onPress={() => setLang(code)}
            />
          ))}
        </View>
      </Card>

      <Card>
        <Label>{t('settings.theme')}</Label>
        <View style={styles.row}>
          <Button
            title={t('common.light')}
            variant={theme === 'light' ? 'primary' : 'secondary'}
            onPress={() => setTheme('light')}
            style={{ flex: 1 }}
          />
          <Button
            title={t('common.dark')}
            variant={theme === 'dark' ? 'primary' : 'secondary'}
            onPress={() => setTheme('dark')}
            style={{ flex: 1 }}
          />
        </View>
      </Card>

      <Card>
        <Label>{t('settings.about')}</Label>
        <Subtitle>{t('settings.aboutText')}</Subtitle>
        <Text style={{ color: palette.muted, fontSize: 12 }}>
          {t('common.offline')}
        </Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
});
