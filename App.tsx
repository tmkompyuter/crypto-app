import AnimationScreen from './src/screens/AnimationScreen';
import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SettingsProvider, useSettings } from './src/state/SettingsContext';
import { RootStackParamList } from './src/navigation/types';
import HomeScreen from './src/screens/HomeScreen';
import MethodScreen from './src/screens/MethodScreen';
import StepsScreen from './src/screens/StepsScreen';
import NoKeyScreen from './src/screens/NoKeyScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import { translate } from './src/i18n';

const Stack = createNativeStackNavigator<RootStackParamList>();

function Navigator() {
  const { palette, theme, lang } = useSettings();
  const base = theme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      background: palette.bg,
      card: palette.card,
      text: palette.text,
      primary: palette.primary,
      border: palette.border,
    },
  };

  return (
    <NavigationContainer theme={navTheme}>
      <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: palette.card },
          headerTintColor: palette.text,
          headerTitleStyle: { color: palette.text },
          contentStyle: { backgroundColor: palette.bg },
        }}
      >
        <Stack.Screen
          name="Home"
          component={HomeScreen}
          options={{ title: translate(lang, 'app.title') }}
        />
        <Stack.Screen
          name="Method"
          component={MethodScreen}
          options={{ title: translate(lang, 'common.text') }}
        />
        <Stack.Screen
          name="Steps"
          component={StepsScreen}
          options={{ title: translate(lang, 'common.steps') }}
        />
        <Stack.Screen name="Animate" component={AnimationScreen} options={{ title: '▶' }} />
        <Stack.Screen
          name="NoKey"
          component={NoKeyScreen}
          options={{ title: translate(lang, 'nokey.title') }}
        />
        <Stack.Screen
          name="Settings"
          component={SettingsScreen}
          options={{ title: translate(lang, 'settings.title') }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <SettingsProvider>
        <Navigator />
      </SettingsProvider>
    </SafeAreaProvider>
  );
}
