import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { useAppSettings } from '../state/AppProvider';
import { useNavigation } from '../navigation/NavigationContext';
import { markScenarioComplete } from '../db/contentRepo';
import { recordContentActivity } from '../db/progressRepo';
import { compareTranslation, type TranslationComparison } from '../lib/translation';
import { speakEnglish } from '../services/tts';
import { SCENARIOS } from '../content/scenarios';
import type { Scenario } from '../types';
import { Screen } from '../components/Screen';
import { AppText } from '../components/AppText';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Badge } from '../components/Badge';
import { TextField } from '../components/TextField';
import { EmptyState } from '../components/EmptyState';

export function ScenarioScreen({ scenarioId }: { scenarioId: string }) {
  const theme = useTheme();
  const { settings } = useAppSettings();
  const navigation = useNavigation();
  const scenario: Scenario | undefined = SCENARIOS.find((entry) => entry.id === scenarioId);
  const [answer, setAnswer] = useState('');
  const [comparison, setComparison] = useState<TranslationComparison | null>(null);
  const [checking, setChecking] = useState(false);
  const [saved, setSaved] = useState(false);

  if (!scenario) {
    return (
      <Screen title="Scenario" back>
        <Card>
          <EmptyState
            icon="briefcase-outline"
            title="Scenario not found"
            message="This scenario may have changed in a newer app version."
            actionLabel="Back to scenarios"
            onAction={navigation.pop}
          />
        </Card>
      </Screen>
    );
  }

  const check = async () => {
    if (!answer.trim()) {
      Alert.alert('Write a response first', 'Use the prompt to write your own version before checking.');
      return;
    }
    setChecking(true);
    try {
      const result = compareTranslation(answer, scenario.yourTurn.modelAnswer);
      setComparison(result);
      const outcome = result.verdict === 'strong' ? 'correct' : result.verdict === 'partial' ? 'partial' : 'incorrect';
      await Promise.all([
        markScenarioComplete(scenario.id),
        recordContentActivity('scenario', outcome, result.score, {
          scenarioId: scenario.id,
          category: scenario.category,
        }),
      ]);
      setSaved(true);
    } catch {
      // Keep the visible feedback even if saving progress fails.
    } finally {
      setChecking(false);
    }
  };

  return (
    <Screen title={scenario.title} back subtitle={`${scenario.category} · ${scenario.minutes} min`}>
      <Card style={[styles.goal, { backgroundColor: theme.colors.primarySoft }]}>
        <View style={styles.goalRow}>
          <Ionicons name="flag-outline" size={20} color={theme.colors.primary} />
          <View style={styles.flex}>
            <AppText variant="smallStrong">Your goal</AppText>
            <AppText variant="small" color={theme.colors.textMuted}>
              {scenario.goal}
            </AppText>
          </View>
        </View>
      </Card>

      <AppText variant="subheading" style={styles.sectionTitle}>
        Dialogue
      </AppText>
      {scenario.dialogue.map((line, index) => {
        const firstSpeaker = index === 0 || scenario.dialogue[index - 1]?.speaker !== line.speaker;
        return (
          <Card
            key={`${line.speaker}-${index}`}
            style={[
              styles.dialogueCard,
              {
                alignSelf: firstSpeaker ? 'flex-start' : 'flex-start',
                backgroundColor: firstSpeaker ? theme.colors.surface : theme.colors.surfaceAlt,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <View style={styles.dialogueHeader}>
              <AppText variant="tiny" color={theme.colors.primary}>
                {line.speaker.toUpperCase()}
              </AppText>
              <Pressable
                onPress={() => speakEnglish(line.english, settings.ttsRate)}
                accessibilityRole="button"
                accessibilityLabel={`Hear ${line.speaker}`}
                hitSlop={8}
              >
                <Ionicons name="volume-medium-outline" size={18} color={theme.colors.textSoft} />
              </Pressable>
            </View>
            <AppText variant="body">{line.english}</AppText>
            {settings.showHindi && line.hindi ? (
              <AppText variant="small" color={theme.colors.textMuted}>
                {line.hindi}
              </AppText>
            ) : null}
          </Card>
        );
      })}

      <AppText variant="subheading" style={styles.sectionTitle}>
        Useful phrases
      </AppText>
      {scenario.phrases.map((phrase) => (
        <Card key={phrase.english} style={styles.phraseCard}>
          <View style={styles.phraseHeader}>
            <AppText variant="smallStrong" style={styles.flex}>
              {phrase.english}
            </AppText>
            <Pressable
              onPress={() => speakEnglish(phrase.english, settings.ttsRate)}
              accessibilityRole="button"
              accessibilityLabel="Hear this phrase"
              hitSlop={8}
            >
              <Ionicons name="volume-medium-outline" size={18} color={theme.colors.textSoft} />
            </Pressable>
          </View>
          {settings.showHindi && phrase.hindi ? (
            <AppText variant="small" color={theme.colors.hindi}>
              {phrase.hindi}
            </AppText>
          ) : null}
          <AppText variant="tiny" color={theme.colors.textMuted}>
            {phrase.note}
          </AppText>
        </Card>
      ))}

      <AppText variant="subheading" style={styles.sectionTitle}>
        Your turn
      </AppText>
      <Card style={styles.practiceCard}>
        <AppText variant="bodyStrong">{scenario.yourTurn.prompt}</AppText>
        {scenario.yourTurn.hindi ? (
          <AppText variant="small" color={theme.colors.textMuted}>
            {scenario.yourTurn.hindi}
          </AppText>
        ) : null}
        <TextField
          label="Your response"
          value={answer}
          onChangeText={(value) => {
            setAnswer(value);
            setComparison(null);
          }}
          multiline
          minHeight={104}
          placeholder="Write what you would actually say…"
          editable={!checking}
        />
        {!comparison ? (
          <Button
            label="Compare with a model answer"
            icon="checkmark-circle-outline"
            onPress={check}
            loading={checking}
            disabled={!answer.trim()}
          />
        ) : (
          <View
            style={[
              styles.comparison,
              {
                backgroundColor:
                  comparison.verdict === 'strong' ? theme.colors.successSoft : theme.colors.warningSoft,
                borderColor:
                  comparison.verdict === 'strong' ? theme.colors.success : theme.colors.warning,
              },
            ]}
          >
            <View style={styles.comparisonHeader}>
              <AppText variant="smallStrong">
                {comparison.verdict === 'strong'
                  ? 'Strong word match'
                  : comparison.verdict === 'partial'
                    ? 'Partly matches'
                    : 'Different wording'}
              </AppText>
              <Badge
                label={`${comparison.score}% overlap`}
                tone={comparison.verdict === 'strong' ? 'success' : 'warning'}
              />
            </View>
            <AppText variant="tiny" color={theme.colors.textMuted}>
              {comparison.note}
            </AppText>
            <View style={styles.modelBox}>
              <AppText variant="tiny" color={theme.colors.textSoft}>
                MODEL ANSWER
              </AppText>
              <AppText variant="smallStrong">{scenario.yourTurn.modelAnswer}</AppText>
            </View>
            <Button
              label="Try another answer"
              variant="secondary"
              icon="refresh"
              onPress={() => {
                setComparison(null);
                setAnswer('');
              }}
            />
          </View>
        )}
        {saved ? (
          <AppText variant="tiny" color={theme.colors.success}>
            Scenario saved as practised. The comparison checks word overlap, not perfect meaning.
          </AppText>
        ) : null}
      </Card>

      <Card style={styles.aiCard}>
        <View style={styles.aiRow}>
          <Ionicons name="chatbubbles-outline" size={21} color={theme.colors.primary} />
          <View style={styles.flex}>
            <AppText variant="smallStrong">Want a back-and-forth roleplay?</AppText>
            <AppText variant="small" color={theme.colors.textMuted}>
              AI conversation is optional and needs your own secure backend. The scenario above works fully
              offline.
            </AppText>
          </View>
        </View>
        <Button
          label="Open AI roleplay"
          variant="secondary"
          icon="sparkles-outline"
          onPress={() =>
            navigation.push({ name: 'conversation', scenarioId: scenario.id, title: scenario.title })
          }
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  goal: { padding: 14 },
  goalRow: { flexDirection: 'row', gap: 9, alignItems: 'flex-start' },
  sectionTitle: { marginTop: 24, marginBottom: 8 },
  dialogueCard: { marginBottom: 8, gap: 4, padding: 13, width: '100%' },
  dialogueHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  phraseCard: { marginBottom: 8, gap: 4 },
  phraseHeader: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' },
  practiceCard: { gap: 10 },
  comparison: { gap: 9, borderWidth: 1, borderRadius: 14, padding: 12 },
  comparisonHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  modelBox: { gap: 2, padding: 10, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.45)' },
  aiCard: { marginTop: 14, gap: 11 },
  aiRow: { flexDirection: 'row', gap: 9, alignItems: 'flex-start' },
});
