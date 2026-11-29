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
import { HeroBackdrop } from '../components/HeroBackdrop';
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
      detail: 'Easy lessons with simple words, office examples, and a quick check.',
      icon: 'school-outline',
      tone: 'success',
      onPress: () => navigation.push({ name: 'grammar' }),
    },
    {
      key: 'speak',
      title: 'Speaking warm-up',
      detail: 'Listen, repeat, and record one short office sentence.',
      icon: 'mic-outline',
      tone: 'accent',
      onPress: () => navigation.switchTab('speak'),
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
      <Card
        style={[
          styles.hero,
          {
            backgroundColor: theme.colors.hero,
            borderColor: theme.colors.hero,
            shadowColor: theme.colors.hero,
            shadowOpacity: theme.dark ? 0.5 : 0.24,
          },
        ]}
      >
        <HeroBackdrop />
        <View style={styles.heroText}>
          <View style={styles.heroLabelRow}>
            <Ionicons name="flash" size={13} color={theme.colors.accent} />
            <AppText variant="tiny" color={theme.colors.heroMuted}>
              READY TO PRACTISE
            </AppText>
          </View>
          <AppText variant="subheading" color={theme.colors.onHero}>
            {stats && stats.dueCount > 0
              ? `${stats.dueCount} word${stats.dueCount === 1 ? '' : 's'} ready for revision`
              : 'Build a small daily practice habit'}
          </AppText>
          <AppText variant="small" color={theme.colors.heroMuted}>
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
          variant="onPrimary"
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

      <SectionHeader
        title="Practice modes"
        subtitle="Every mode records real answers to your progress."
        icon="apps-outline"
      />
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
                  shadowColor: theme.colors.shadow,
                  shadowOpacity: theme.dark ? 0.3 : 0.06,
                  opacity: pressed ? 0.8 : 1,
                  transform: [{ scale: pressed ? 0.985 : 1 }],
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
              <View style={styles.tileCta}>
                <AppText variant="tiny" color={theme.colors.textMuted}>
                  Start practice
                </AppText>
                <Ionicons name="arrow-forward" size={14} color={color} />
              </View>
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
              : 'Speaking practice needs a native development build.'}
          </AppText>
        </View>
        <AppText variant="small" color={theme.colors.textMuted}>
          {Platform.OS === 'web'
            ? 'Use Chrome or Edge over HTTPS (localhost works). The app compares recognised words with the target sentence; it cannot judge pronunciation or fluency.'
            : 'Speech recognition requires a native development build and compares recognised words only; it cannot judge pronunciation or fluency.'}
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
  hero: {
    gap: 14,
    padding: 18,
    overflow: 'hidden',
    borderWidth: 1,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 9 },
    elevation: 4,
  },
  heroText: { gap: 5 },
  heroLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 2 },
  error: { marginTop: 12, gap: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: {
    width: '48%',
    flexGrow: 1,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    gap: 7,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  tileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginBottom: 2,
  },
  icon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  note: { marginTop: 18, gap: 10 },
  noteRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  noteText: { flex: 1 },
});
