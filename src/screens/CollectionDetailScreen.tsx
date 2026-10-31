import React from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { useAppSettings } from '../state/AppProvider';
import { useNavigation } from '../navigation/NavigationContext';
import { useAsync } from '../hooks/useAsync';
import { getCollectionWordIds, removeWordFromCollection } from '../db/contentRepo';
import { getWordsByIds } from '../db/vocabularyRepo';
import type { VocabularyWord } from '../types';
import { Screen } from '../components/Screen';
import { AppText } from '../components/AppText';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { WordCard } from '../components/WordCard';
import { EmptyState } from '../components/EmptyState';

export function CollectionDetailScreen({
  collectionId,
  collectionName,
}: {
  collectionId: number;
  collectionName: string;
}) {
  const theme = useTheme();
  const { settings } = useAppSettings();
  const navigation = useNavigation();
  const state = useAsync<VocabularyWord[]>(async () => {
    const ids = await getCollectionWordIds(collectionId);
    return getWordsByIds(ids);
  }, [collectionId]);

  const remove = (word: VocabularyWord) => {
    Alert.alert(`Remove “${word.word}” from this collection?`, 'The word and its progress stay in your vocabulary.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await removeWordFromCollection(collectionId, word.id);
            state.reload();
          } catch (error) {
            Alert.alert('Could not remove', error instanceof Error ? error.message : 'Try again.');
          }
        },
      },
    ]);
  };

  const words = state.data ?? [];

  const header = (
    <View>
      <Card style={[styles.hero, { backgroundColor: theme.colors.primarySoft, borderColor: theme.colors.primary }]}>
        <View style={styles.heroRow}>
          <View style={styles.flex}>
            <AppText variant="subheading" color={theme.colors.primary}>
              {words.length} word{words.length === 1 ? '' : 's'} in this collection
            </AppText>
            <AppText variant="small" color={theme.colors.textMuted}>
              Study the collection as a focused session, or open individual words.
            </AppText>
          </View>
          <Ionicons name="albums" size={28} color={theme.colors.primary} />
        </View>
        <Button
          label="Study this collection"
          icon="play"
          disabled={words.length === 0}
          onPress={() =>
            navigation.push({
              name: 'learnSession',
              wordIds: words.map((word) => word.id),
              title: collectionName,
              mode: 'custom',
            })
          }
        />
      </Card>

      <View style={styles.linkRow}>
        <Button
          label="Search vocabulary"
          variant="secondary"
          icon="search"
          onPress={() =>
            navigation.push({ name: 'search', collectionId, collectionName })
          }
          style={styles.flex}
        />
        <Button
          label="Add from a word page"
          variant="secondary"
          icon="add-circle-outline"
          onPress={() => navigation.push({ name: 'collections' })}
          style={styles.flex}
        />
      </View>

      {state.loading ? <ActivityIndicator color={theme.colors.primary} style={styles.loader} /> : null}
      {!state.loading && words.length > 0 ? (
        <AppText variant="subheading" style={styles.listTitle}>
          Words
        </AppText>
      ) : null}
    </View>
  );

  return (
    <Screen title={collectionName} back scroll={false}>
      <FlatList
        data={words}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={header}
        renderItem={({ item }) => (
          <View>
            <WordCard
              word={item}
              showHindi={settings.showHindi}
              onPress={() => navigation.push({ name: 'wordDetail', wordId: item.id })}
            />
            <Pressable
              onPress={() => remove(item)}
              accessibilityRole="button"
              accessibilityLabel={`Remove ${item.word} from this collection`}
              style={({ pressed }) => [
                styles.removeRow,
                { borderColor: theme.colors.border, opacity: pressed ? 0.65 : 1 },
              ]}
            >
              <Ionicons name="remove-circle-outline" size={16} color={theme.colors.danger} />
              <AppText variant="tiny" color={theme.colors.danger}>
                Remove from collection
              </AppText>
            </Pressable>
          </View>
        )}
        ListEmptyComponent={
          state.loading ? (
            <View />
          ) : (
            <Card>
              <EmptyState
                icon="albums-outline"
                title="This collection is empty"
                message="Open a word and use “Add to a collection”, or choose one of the options above."
                actionLabel="Search vocabulary"
                onAction={() =>
                  navigation.push({ name: 'search', collectionId, collectionName })
                }
              />
            </Card>
          )
        }
        ListFooterComponent={<View style={{ height: 20 }} />}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: { gap: 12, padding: 15 },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  linkRow: { flexDirection: 'row', gap: 9, marginTop: 10 },
  loader: { marginTop: 24 },
  list: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 30 },
  listTitle: { marginTop: 22, marginBottom: 6 },
  removeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 5,
    paddingVertical: 4,
    marginTop: -6,
    marginBottom: 8,
  },
});
