import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { useAppSettings } from '../state/AppProvider';
import { useNavigation } from '../navigation/NavigationContext';
import { useAsync } from '../hooks/useAsync';
import {
  countWords,
  getPlanWordIds,
  listCategories,
  listWords,
  type WordStatusFilter,
} from '../db/vocabularyRepo';
import { Screen } from '../components/Screen';
import { AppText } from '../components/AppText';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { WordCard } from '../components/WordCard';
import { EmptyState } from '../components/EmptyState';
import { SectionHeader } from '../components/SectionHeader';
import { CATEGORY_LABELS, categoryLabel } from '../constants';
import type { WordSummary } from '../types';

const PAGE_SIZE = 60;

const STATUS_OPTIONS: Array<{ key: WordStatusFilter; label: string }> = [
  { key: 'all', label: 'All words' },
  { key: 'new', label: 'New' },
  { key: 'learning', label: 'Learning' },
  { key: 'due', label: 'Due' },
  { key: 'difficult', label: 'Difficult' },
  { key: 'favorites', label: 'Favorites' },
];

const QUICK_PACKS: Array<{
  key: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}> = [
  { key: 'general', label: 'Everyday', icon: 'sunny-outline' },
  { key: 'communication', label: 'Conversation', icon: 'chatbubbles-outline' },
  { key: 'meetings', label: 'Meetings', icon: 'people-outline' },
  { key: 'emails', label: 'Email', icon: 'mail-outline' },
  { key: 'qa', label: 'QA', icon: 'bug-outline' },
];

interface LearnData {
  words: WordSummary[];
  total: number;
  categories: Array<{ category: string; count: number }>;
  newCount: number;
  dueCount: number;
}

export function LearnScreen() {
  const theme = useTheme();
  const { settings } = useAppSettings();
  const navigation = useNavigation();
  const [status, setStatus] = useState<WordStatusFilter>('all');
  const [category, setCategory] = useState('all');
  const [page, setPage] = useState(1);
  const [planBusy, setPlanBusy] = useState(false);

  useEffect(() => {
    setPage(1);
  }, [status, category]);

  const state = useAsync<LearnData>(
    async () => {
      const [words, total, categories, newCount, dueCount] = await Promise.all([
        listWords({ status, category, limit: page * PAGE_SIZE }),
        countWords({ status, category }),
        listCategories(),
        countWords({ status: 'new' }),
        countWords({ status: 'due' }),
      ]);
      return { words, total, categories, newCount, dueCount };
    },
    [status, category, page],
  );

  const categoryOptions = useMemo(() => {
    const known = Object.keys(CATEGORY_LABELS).map((key) => ({ key, label: CATEGORY_LABELS[key] }));
    const extra = (state.data?.categories ?? [])
      .filter((item) => !CATEGORY_LABELS[item.category])
      .map((item) => ({ key: item.category, label: categoryLabel(item.category) }));
    return [{ key: 'all', label: 'All categories' }, ...known, ...extra];
  }, [state.data?.categories]);

  const startNew = async () => {
    setPlanBusy(true);
    try {
      const ids = await getPlanWordIds('new', settings.dailyTarget);
      if (ids.length === 0) {
        Alert.alert('No new words', 'You have started every word in the list. Try revisions or import more words.');
        return;
      }
      navigation.push({
        name: 'learnSession',
        wordIds: ids,
        title: `Learn ${ids.length} new word${ids.length === 1 ? '' : 's'}`,
        mode: 'new',
      });
    } catch (error) {
      Alert.alert('Could not start', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setPlanBusy(false);
    }
  };

  const startDue = () => {
    if (!state.data?.dueCount) {
      Alert.alert('Nothing due', 'Your due words will appear here after your first study session.');
      return;
    }
    navigation.push({ name: 'revision' });
  };

  const header = (
    <View>
      <Card
        style={[
          styles.plan,
          {
            backgroundColor: theme.colors.primarySoft,
            borderColor: theme.colors.primary,
            shadowColor: theme.colors.primary,
            shadowOpacity: theme.dark ? 0.35 : 0.14,
          },
        ]}
      >
        <View
          pointerEvents="none"
          style={[styles.planGlow, { backgroundColor: theme.colors.primary }]}
        />
        <View style={styles.planText}>
          <View style={styles.planLabelRow}>
            <Ionicons name="sunny-outline" size={14} color={theme.colors.primary} />
            <AppText variant="tiny" color={theme.colors.primary}>
              TODAY’S LEARNING PLAN
            </AppText>
          </View>
          <AppText variant="subheading" color={theme.colors.primary}>
            {state.data?.newCount ?? 0} new words available
          </AppText>
          <AppText variant="small" color={theme.colors.textMuted}>
            {state.data?.dueCount ?? 0} due for revision · a little every day works best
          </AppText>
        </View>
        <View style={styles.planActions}>
          <Button label={`New (${Math.min(settings.dailyTarget, state.data?.newCount ?? 0)})`} onPress={startNew} loading={planBusy} icon="book-outline" style={styles.planButton} />
          <Button label={`Review (${state.data?.dueCount ?? 0})`} onPress={startDue} variant="secondary" icon="refresh" style={styles.planButton} />
        </View>
      </Card>

      <Pressable
        onPress={() => navigation.push({ name: 'search' })}
        accessibilityRole="search"
        accessibilityLabel="Search vocabulary"
        style={({ pressed }) => [
          styles.search,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
            opacity: pressed ? 0.8 : 1,
          },
        ]}
      >
        <Ionicons name="search" size={19} color={theme.colors.textSoft} />
        <AppText variant="small" color={theme.colors.textSoft} style={styles.searchText}>
          Search English or Hindi…
        </AppText>
        <Ionicons name="options-outline" size={18} color={theme.colors.textSoft} />
      </Pressable>

      <View style={styles.linkRow}>
        <Pressable
          onPress={() => navigation.push({ name: 'collections' })}
          style={({ pressed }) => [
            styles.linkCard,
            { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, opacity: pressed ? 0.75 : 1 },
          ]}
        >
          <View style={[styles.linkIcon, { backgroundColor: theme.colors.primarySoft }]}>
            <Ionicons name="albums-outline" size={18} color={theme.colors.primary} />
          </View>
          <AppText variant="smallStrong" style={styles.linkText}>Collections</AppText>
          <Ionicons name="chevron-forward" size={16} color={theme.colors.textSoft} />
        </Pressable>
        <Pressable
          onPress={() => navigation.push({ name: 'grammar' })}
          style={({ pressed }) => [
            styles.linkCard,
            { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, opacity: pressed ? 0.75 : 1 },
          ]}
        >
          <View style={[styles.linkIcon, { backgroundColor: theme.colors.successSoft }]}>
            <Ionicons name="school-outline" size={18} color={theme.colors.success} />
          </View>
          <AppText variant="smallStrong" style={styles.linkText}>Grammar</AppText>
          <Ionicons name="chevron-forward" size={16} color={theme.colors.textSoft} />
        </Pressable>
      </View>

      <View style={styles.packHeader}>
        <AppText variant="tiny" color={theme.colors.textSoft}>
          QUICK WORD PACKS
        </AppText>
        <AppText variant="tiny" color={theme.colors.textSoft}>
          Tap to filter
        </AppText>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.packs}>
        {QUICK_PACKS.map((pack) => {
          const count =
            state.data?.categories.find((entry) => entry.category === pack.key)?.count ?? 0;
          const selected = category === pack.key;
          return (
            <Pressable
              key={pack.key}
              onPress={() => setCategory(selected ? 'all' : pack.key)}
              accessibilityRole="button"
              accessibilityLabel={`${pack.label} pack, ${count} words`}
              accessibilityState={{ selected }}
              style={({ pressed }) => [
                styles.pack,
                {
                  backgroundColor: selected ? theme.colors.primary : theme.colors.surface,
                  borderColor: selected ? theme.colors.primary : theme.colors.border,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <Ionicons
                name={pack.icon}
                size={17}
                color={selected ? theme.colors.onPrimary : theme.colors.primary}
              />
              <AppText
                variant="smallStrong"
                color={selected ? theme.colors.onPrimary : theme.colors.text}
              >
                {pack.label}
              </AppText>
              <AppText
                variant="tiny"
                color={selected ? theme.colors.onPrimary : theme.colors.textSoft}
              >
                {count}
              </AppText>
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {STATUS_OPTIONS.map((option) => (
          <Chip
            key={option.key}
            label={option.label}
            selected={status === option.key}
            onPress={() => setStatus(option.key)}
          />
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {categoryOptions.map((option) => (
          <Chip
            key={option.key}
            label={option.label}
            selected={category === option.key}
            onPress={() => setCategory(option.key)}
          />
        ))}
      </ScrollView>

      <SectionHeader
        title="Vocabulary"
        icon="library-outline"
        subtitle={
          state.data
            ? `${state.data.words.length} shown of ${state.data.total} matching word${state.data.total === 1 ? '' : 's'}`
            : 'Loading…'
        }
        actionLabel="Add word"
        onAction={() => navigation.push({ name: 'editWord' })}
      />
    </View>
  );

  return (
    <Screen title="Learn" subtitle="Your words, examples, and revision queue." scroll={false}>
      <FlatList
        data={state.data?.words ?? []}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => (
          <WordCard
            word={item}
            showHindi={settings.showHindi}
            onPress={() => navigation.push({ name: 'wordDetail', wordId: item.id })}
          />
        )}
        ListHeaderComponent={header}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        onEndReachedThreshold={0.35}
        onEndReached={() => {
          if (state.data && state.data.words.length < state.data.total && !state.loading) {
            setPage((value) => value + 1);
          }
        }}
        ListEmptyComponent={
          state.loading ? (
            <ActivityIndicator color={theme.colors.primary} style={styles.loader} />
          ) : state.error ? (
            <EmptyState
              icon="alert-circle-outline"
              title="Could not load words"
              message={state.error}
              actionLabel="Try again"
              onAction={state.reload}
            />
          ) : (
            <EmptyState
              icon="library-outline"
              title="No words match these filters"
              message="Change the filters, search for a word, or import your list."
              actionLabel="Import vocabulary"
              onAction={() => navigation.push({ name: 'import' })}
            />
          )
        }
        ListFooterComponent={
          state.loading && (state.data?.words.length ?? 0) > 0 ? (
            <ActivityIndicator color={theme.colors.primary} style={styles.footerLoader} />
          ) : (
            <View style={{ height: 18 }} />
          )
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 30,
  },
  plan: {
    gap: 12,
    padding: 18,
    overflow: 'hidden',
    borderWidth: 1,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 3,
  },
  planGlow: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: 85,
    right: -55,
    top: -85,
    opacity: 0.1,
  },
  planText: { gap: 4 },
  planLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 1 },
  planActions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  planButton: { flexGrow: 1 },
  search: {
    marginTop: 14,
    minHeight: 50,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    shadowColor: '#1E293B',
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 1,
  },
  searchText: { flex: 1 },
  linkRow: { flexDirection: 'row', gap: 10, marginTop: 10 },
  linkCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 52,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 11,
  },
  linkIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkText: { flex: 1 },
  packHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
    paddingHorizontal: 2,
  },
  packs: { gap: 8, paddingVertical: 8, paddingRight: 4 },
  pack: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    borderRadius: 13,
    borderWidth: 1,
    paddingHorizontal: 11,
  },
  chips: { gap: 8, paddingVertical: 10, paddingRight: 4 },
  loader: { marginTop: 30 },
  footerLoader: { paddingVertical: 18 },
});
