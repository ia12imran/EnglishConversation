import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { AppText } from './AppText';
import { Badge } from './Badge';
import { Card } from './Card';
import { ProgressBar } from './ProgressBar';
import type { WordSummary } from '../types';
import { categoryLabel } from '../constants';

export function stateLabel(word: WordSummary): { label: string; tone: 'neutral' | 'primary' | 'success' | 'warning' } {
  if (word.progress.state === 'mastered') return { label: 'Mastered', tone: 'success' };
  if (word.progress.reviewCount === 0) return { label: 'New', tone: 'primary' };
  if (word.progress.dueAt && new Date(word.progress.dueAt).getTime() <= Date.now()) {
    return { label: 'Due for review', tone: 'warning' };
  }
  if (word.progress.state === 'review') return { label: 'Reviewing', tone: 'neutral' };
  return { label: 'Learning', tone: 'neutral' };
}

export function WordCard({
  word,
  onPress,
  showHindi = true,
  compact = false,
}: {
  word: WordSummary;
  onPress: () => void;
  showHindi?: boolean;
  compact?: boolean;
}) {
  const theme = useTheme();
  const state = stateLabel(word);

  return (
    <Card onPress={onPress} accessibilityLabel={`Open ${word.word}`} style={styles.card}>
      <View style={styles.header}>
        <View style={styles.wordBlock}>
          <View style={styles.titleRow}>
            <AppText variant="heading" numberOfLines={1} style={styles.word}>
              {word.word}
            </AppText>
            {word.isFavorite ? <Ionicons name="star" size={15} color={theme.colors.accent} /> : null}
          </View>
          <View style={styles.metaRow}>
            {word.partOfSpeech ? (
              <AppText variant="tiny" color={theme.colors.textSoft}>
                {word.partOfSpeech}
              </AppText>
            ) : null}
            <View style={[styles.dot, { backgroundColor: theme.colors.textSoft }]} />
            <AppText variant="tiny" color={theme.colors.textSoft}>
              {categoryLabel(word.category)}
            </AppText>
          </View>
        </View>
        <Badge label={state.label} tone={state.tone} />
      </View>

      {showHindi ? (
        word.hindiMeaning ? (
          <AppText variant="hindi" color={theme.colors.hindi} style={styles.hindi} numberOfLines={1}>
            {word.hindiMeaning}
          </AppText>
        ) : (
          <View style={styles.missingRow}>
            <Ionicons name="alert-circle-outline" size={14} color={theme.colors.warning} />
            <AppText variant="small" color={theme.colors.warning}>
              Hindi meaning missing — tap to add it
            </AppText>
          </View>
        )
      ) : null}

      {!compact && word.definition ? (
        <AppText variant="small" color={theme.colors.textMuted} numberOfLines={2} style={styles.definition}>
          {word.definition}
        </AppText>
      ) : null}

      {word.progress.reviewCount > 0 ? (
        <View style={styles.progress}>
          <View style={styles.progressLabel}>
            <AppText variant="tiny" color={theme.colors.textSoft}>
              Learning progress estimate
            </AppText>
            <AppText variant="tiny" color={theme.colors.text}>
              {Math.round(word.progress.masteryScore)}%
            </AppText>
          </View>
          <ProgressBar value={word.progress.masteryScore / 100} height={5} />
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: 10,
    gap: 8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  wordBlock: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  word: { flexShrink: 1 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 },
  dot: { width: 3, height: 3, borderRadius: 2 },
  hindi: { marginTop: -1 },
  missingRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  definition: { marginTop: -2 },
  progress: { gap: 5, marginTop: 2 },
  progressLabel: { flexDirection: 'row', justifyContent: 'space-between' },
});
