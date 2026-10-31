import React, { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { useAppSettings } from '../state/AppProvider';
import { useNavigation } from '../navigation/NavigationContext';
import { useAsync } from '../hooks/useAsync';
import { countWords, listWords, type WordStatusFilter } from '../db/vocabularyRepo';
import { getCollectionWordIds } from '../db/contentRepo';
import { Screen } from '../components/Screen';
import { AppText } from '../components/AppText';
import { Chip } from '../components/Chip';
import { WordCard } from '../components/WordCard';
import { EmptyState } from '../components/EmptyState';

const FILTERS: Array<{ key: WordStatusFilter; label: string }> = [
  { key: 'all', label: 'All words' },
  { key: 'new', label: 'New' },
  { key: 'due', label: 'Due' },
  { key: 'difficult', label: 'Difficult' },
  { key: 'favorites', label: 'Favorites' },
  { key: 'mastered', label: 'Mastered' },
];

export function SearchScreen({
  collectionId,
  collectionName,
}: {
  collectionId?: number;
  collectionName?: string;
}) {
  const theme = useTheme();
  const { settings } = useAppSettings();
  const navigation = useNavigation();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<WordStatusFilter>('all');

  const state = useAsync<{ words: Awaited<ReturnType<typeof listWords>>; total: number }>(async () => {
    const ids = collectionId ? await getCollectionWordIds(collectionId) : undefined;
    const filters = { query, status, ids, limit: 150 };
    const [words, total] = await Promise.all([listWords(filters), countWords(filters)]);
    return { words, total };
  }, [query, status, collectionId]);

  return (
    <Screen
      title={collectionName ? `Search in ${collectionName}` : 'Search vocabulary'}
      back
      scroll={false}
    >
      <View style={styles.header}>
        <View
          style={[
            styles.searchBar,
            { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
          ]}
        >
          <Ionicons name="search" size={19} color={theme.colors.textSoft} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search English or Hindi…"
            placeholderTextColor={theme.colors.textSoft}
            selectionColor={theme.colors.primary}
            style={[styles.input, { color: theme.colors.text }]}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            autoFocus
            accessibilityLabel="Search English or Hindi vocabulary"
          />
          {query ? (
            <Pressable
              onPress={() => setQuery('')}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              hitSlop={8}
            >
              <Ionicons name="close-circle" size={19} color={theme.colors.textSoft} />
            </Pressable>
          ) : null}
        </View>

        <FlatList
          horizontal
          data={FILTERS}
          keyExtractor={(item) => item.key}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
          renderItem={({ item }) => (
            <Chip label={item.label} selected={status === item.key} onPress={() => setStatus(item.key)} />
          )}
        />

        <AppText variant="small" color={theme.colors.textMuted} style={styles.count}>
          {state.data
            ? `${state.data.total} matching word${state.data.total === 1 ? '' : 's'}`
            : 'Searching…'}
          {query ? ` for “${query}”` : ''}
        </AppText>
      </View>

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
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          state.loading ? (
            <ActivityIndicator color={theme.colors.primary} style={styles.loader} />
          ) : (
            <EmptyState
              icon={query ? 'search-outline' : 'library-outline'}
              title={query ? 'No words matched' : status === 'favorites' ? 'No favorites yet' : 'No words here'}
              message={
                query
                  ? 'Try a shorter spelling, a Hindi word, or a different filter.'
                  : status === 'favorites'
                    ? 'Tap the star on a word to keep it here.'
                    : 'Import a vocabulary file or add a word manually.'
              }
              actionLabel={query ? 'Clear search' : 'Import vocabulary'}
              onAction={() => (query ? setQuery('') : navigation.push({ name: 'import' }))}
            />
          )
        }
        ListFooterComponent={<View style={{ height: 16 }} />}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 6 },
  searchBar: {
    minHeight: 50,
    borderRadius: 15,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  input: { flex: 1, fontSize: 16, paddingVertical: 10 },
  chips: { gap: 7, paddingVertical: 10 },
  count: { marginBottom: 2 },
  list: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 30 },
  loader: { marginTop: 30 },
});
