import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { useNavigation } from '../navigation/NavigationContext';
import { useAsync } from '../hooks/useAsync';
import { getCompletedScenarioIds } from '../db/contentRepo';
import { SCENARIOS } from '../content/scenarios';
import { Screen } from '../components/Screen';
import { AppText } from '../components/AppText';
import { Card } from '../components/Card';
import { Badge } from '../components/Badge';
import { ProgressBar } from '../components/ProgressBar';
import { SectionHeader } from '../components/SectionHeader';

export function ScenariosScreen() {
  const theme = useTheme();
  const navigation = useNavigation();
  const state = useAsync(() => getCompletedScenarioIds(), []);
  const completed = state.data ?? new Set<string>();
  const categories = Array.from(new Set(SCENARIOS.map((scenario) => scenario.category)));

  return (
    <Screen title="Office scenarios" back subtitle="Practise the conversations you actually have at work.">
      <Card style={[styles.hero, { backgroundColor: theme.colors.primarySoft, borderColor: theme.colors.primary }]}>
        <View style={styles.heroRow}>
          <View style={styles.flex}>
            <AppText variant="subheading" color={theme.colors.primary}>
              {completed.size} of {SCENARIOS.length} scenarios practised
            </AppText>
            <AppText variant="small" color={theme.colors.textMuted}>
              Read the dialogue, listen, then write your own version. Completion is based on your own answer.
            </AppText>
          </View>
          <Ionicons name="briefcase" size={29} color={theme.colors.primary} />
        </View>
        <ProgressBar value={completed.size / SCENARIOS.length} height={7} />
      </Card>

      {categories.map((category) => {
        const scenarios = SCENARIOS.filter((scenario) => scenario.category === category);
        return (
          <View key={category}>
            <SectionHeader title={category} subtitle={`${scenarios.length} scenario${scenarios.length === 1 ? '' : 's'}`} />
            {scenarios.map((scenario) => {
              const done = completed.has(scenario.id);
              return (
                <Card
                  key={scenario.id}
                  onPress={() => navigation.push({ name: 'scenario', scenarioId: scenario.id })}
                  style={styles.card}
                >
                  <View style={styles.cardHeader}>
                    <View
                      style={[
                        styles.icon,
                        { backgroundColor: done ? theme.colors.successSoft : theme.colors.surfaceAlt },
                      ]}
                    >
                      <Ionicons
                        name={done ? 'checkmark-circle' : 'chatbubbles-outline'}
                        size={21}
                        color={done ? theme.colors.success : theme.colors.primary}
                      />
                    </View>
                    <View style={styles.flex}>
                      <AppText variant="subheading">{scenario.title}</AppText>
                      <AppText variant="small" color={theme.colors.textMuted}>
                        {scenario.subtitle}
                      </AppText>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={theme.colors.textSoft} />
                  </View>
                  <View style={styles.metaRow}>
                    <Badge label={`${scenario.minutes} min`} tone="neutral" icon="time-outline" />
                    <Badge label={`${scenario.dialogue.length} lines`} tone="primary" />
                    <Badge label={`${scenario.phrases.length} phrases`} tone="neutral" />
                    {done ? <Badge label="Practised" tone="success" /> : null}
                  </View>
                </Card>
              );
            })}
          </View>
        );
      })}

      <AppText variant="tiny" color={theme.colors.textSoft} style={styles.footer}>
        Scenarios use realistic office situations. Adapt names, tools, and details to your own workplace.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: { gap: 12, padding: 16 },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  card: { marginBottom: 10, gap: 9 },
  cardHeader: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  icon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  footer: { marginTop: 20, paddingHorizontal: 3 },
});
