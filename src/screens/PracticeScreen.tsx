import React from 'react';
import { Alert, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { useAppSettings } from '../state/AppProvider';
import { useNavigation } from '../navigation/NavigationContext';
import { useAsync } from '../hooks/useAsync';
import { getDashboardStats } from '../db/progressRepo';
import { getPlanWordIds } from '../db/vocabularyRepo';
import { Screen } from '../components/Screen';
import { AppText } from '../components/AppText';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Badge } from '../components/Badge';
import { SectionHeader } from '../components/SectionHeader';
import type { DashboardStats } from '../types';

interface Action {
  key: string;
  title: string;
  detail: string;
  icon: keyof typeof Ionicons.glyphMap;
  tone: 'primary' | 'accent' | 'success' | 'warning';
  badge?: string;
  onPress: () => void;
}

export function PracticeScreen() {
  const theme = useTheme();
  const { settings } = useAppSettings();
  const navigation = useNavigation();
  const statsState = useAsync<DashboardStats>(() => getDashboardStats(settings.dailyTarget), [
    settings.dailyTarget,
  ]);
  const [busy, setBusy] = React.useState<string | null>(null);
  const stats = statsState.data;

  const startRevision = async () => {
    setBusy('revision');
    try {
      const ids = await getPlanWordIds('due', 30);
      if (ids.length === 0) {
        Alert.alert(
          'Nothing is due yet',
          'Revision cards appear after you study words and complete quizzes. You can still practise any mode below.',
        );
        return;
      }
      navigation.push({ name: 'revision' });
    } catch (error) {
      Alert.alert('Could not start revision', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setBusy(null);
    }
  };

  const actions: Action[] = [
    {
      key: 'quiz',
      title: 'Multiple-choice quiz',
      detail: 'Meanings, reverse meanings, collocations, and sentence gaps.',
      icon: 'help-circle-outline',
      tone: 'primary',
      badge: '9 questions',
      onPress: () => navigation.push({ name: 'quiz', kind: 'mcq' }),
    },
    {
      key: 'fill',
      title: 'Fill in the blanks',
      detail: 'Choose the missing word in a real office sentence.',
      icon: 'create-outline',
      tone: 'accent',
      onPress: () => navigation.push({ name: 'quiz', kind: 'fill' }),
    },
    {
      key: 'sentence',
      title: 'Write a sentence',
      detail: 'Use a target word and get an automated, limited review.',
      icon: 'pencil-outline',
      tone: 'success',
      onPress: () => navigation.push({ name: 'writeSentence' }),
    },
    {
      key: 'hi-en',
      title: 'Hindi → English',
      detail: 'Recall the English word or phrase from its Hindi meaning.',
      icon: 'swap-horizontal-outline',
      tone: 'primary',
      onPress: () => navigation.push({ name: 'translate', direction: 'hi-en' }),
    },
    {
      key: 'en-hi',
      title: 'English → Hindi',
      detail: 'Check that you understand the meaning, not just the spelling.',
      icon: 'language-outline',
      tone: 'accent',
      onPress: () => navigation.push({ name: 'translate', direction: 'en-hi' }),
    },
    {
      key: 'revision',
      title: 'Spaced revision',
      detail: 'Review only the words that are due, then rate your recall.',
      icon: 'refresh-circle-outline',
      tone: 'warning',
      badge: stats ? `${stats.dueCount} due` : undefined,
      onPress: startRevision,
    },
    {
      key: 'grammar',
      title: 'Grammar lessons',
      detail: 'Short lessons built around common Indian-office mistakes.',
      icon: 'school-outline',
      tone: 'success',
      onPress: () => navigation.push({ name: 'grammar' }),
    },
    {
      key: 'scenarios',
      title: 'Office scenarios',
      detail: 'Stand-ups, defect reports, email replies, and more.',
      icon: 'briefcase-outline',
      tone: 'primary',
      onPress: () => navigation.push({ name: 'scenarios' }),
    },
    {
      key: 'conversation',
      title: 'AI roleplay',
      detail: 'Optional conversation practice through your own secure backend.',
      icon: 'chatbubbles-outline',
      tone: 'accent',
      badge: settings.aiEnabled && settings.aiBackendUrl ? 'AI on' : 'Optional',
      onPress: () => navigation.push({ name: 'conversation' }),
    },
  ];

  return (
    <Screen title="Practice" subtitle="Use the words, not just recognise them.">
      <Card style={[styles.hero, { backgroundColor: theme.colors.primarySoft, borderColor: theme.colors.primary }]}>
        <View style={styles.heroText}>
          <AppText variant="subheading" color={theme.colors.primary}>
            {stats && stats.dueCount > 0
              ? `${stats.dueCount} word${stats.dueCount === 1 ? '' : 's'} ready for revision`
              : 'Build a small daily practice habit'}
          </AppText>
          <AppText variant="small" color={theme.colors.textMuted}>
            {stats
              ? `${stats.studiedToday} studied today · ${stats.quizCorrectToday}/${stats.quizTotalToday || 0} quiz answers correct`
              : 'Loading today’s activity…'}
          </AppText>
        </View>
        <Button
          label={stats && stats.dueCount > 0 ? 'Start revision' : 'Review when due'}
          onPress={startRevision}
          loading={busy === 'revision'}
          icon="refresh"
        />
      </Card>

      {statsState.error ? (
        <Card style={styles.error}>
          <AppText variant="small" color={theme.colors.danger}>
            {statsState.error}
          </AppText>
          <Button label="Reload" variant="ghost" onPress={statsState.reload} />
        </Card>
      ) : null}

      <SectionHeader title="Practice modes" subtitle="Every mode records real answers to your progress." />
      <View style={styles.grid}>
        {actions.map((action) => {
          const color =
            action.tone === 'accent'
              ? theme.colors.accent
              : action.tone === 'success'
                ? theme.colors.success
                : action.tone === 'warning'
                  ? theme.colors.warning
                  : theme.colors.primary;
          const soft =
            action.tone === 'accent'
              ? theme.colors.accentSoft
              : action.tone === 'success'
                ? theme.colors.successSoft
                : action.tone === 'warning'
                  ? theme.colors.warningSoft
                  : theme.colors.primarySoft;
          return (
            <Pressable
              key={action.key}
              onPress={action.onPress}
              accessibilityRole="button"
              accessibilityLabel={action.title}
              accessibilityHint={action.detail}
              style={({ pressed }) => [
                styles.tile,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <View style={styles.tileTop}>
                <View style={[styles.icon, { backgroundColor: soft }]}>
                  <Ionicons name={action.icon} size={21} color={color} />
                </View>
                {action.badge ? <Badge label={action.badge} tone={action.tone === 'accent' ? 'warning' : 'primary'} /> : null}
              </View>
              <AppText variant="subheading">{action.title}</AppText>
              <AppText variant="small" color={theme.colors.textMuted}>
                {action.detail}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      <Card style={styles.note}>
        <View style={styles.noteRow}>
          <Ionicons name="mic-off-outline" size={18} color={theme.colors.textSoft} />
          <AppText variant="smallStrong" style={styles.noteText}>
            {Platform.OS === 'web'
              ? 'Speaking practice uses your browser’s speech recognition.'
              : 'Speaking practice needs a development build or the APK.'}
          </AppText>
        </View>
        <AppText variant="small" color={theme.colors.textMuted}>
          {Platform.OS === 'web'
            ? 'Use Chrome or Edge over HTTPS (localhost works). The app compares recognised words with the target sentence; it cannot judge pronunciation or fluency.'
            : 'Text-to-speech works in Expo Go. Speech recognition uses a native module and compares recognised words only; it cannot judge pronunciation or fluency.'}
        </AppText>
        <Button
          label="Open speaking practice"
          variant="secondary"
          icon="mic-outline"
          onPress={() => navigation.switchTab('speak')}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { gap: 14, padding: 16 },
  heroText: { gap: 4 },
  error: { marginTop: 12, gap: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: {
    width: '48%',
    flexGrow: 1,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    gap: 7,
  },
  tileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginBottom: 2,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  note: { marginTop: 18, gap: 10 },
  noteRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  noteText: { flex: 1 },
});
