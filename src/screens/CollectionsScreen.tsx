import React, { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { useNavigation } from '../navigation/NavigationContext';
import { useAsync } from '../hooks/useAsync';
import {
  addWordToCollection,
  createCollection,
  deleteCollection,
  getCollectionsForWord,
  listCollections,
} from '../db/contentRepo';
import type { Collection } from '../types';
import { Screen } from '../components/Screen';
import { AppText } from '../components/AppText';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Badge } from '../components/Badge';
import { TextField } from '../components/TextField';
import { EmptyState } from '../components/EmptyState';

interface Data {
  collections: Collection[];
  memberIds: Set<number>;
}

export function CollectionsScreen({ wordId }: { wordId?: number }) {
  const theme = useTheme();
  const navigation = useNavigation();
  const state = useAsync<Data>(async () => {
    const [collections, memberships] = await Promise.all([
      listCollections(),
      wordId ? getCollectionsForWord(wordId) : Promise.resolve([]),
    ]);
    return { collections, memberIds: new Set(memberships.map((item) => item.id)) };
  }, [wordId]);
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const create = async () => {
    if (!name.trim()) {
      Alert.alert('Name needed', 'Give the collection a short name, such as “Client calls”.');
      return;
    }
    setCreating(true);
    try {
      const id = await createCollection(name);
      if (wordId) await addWordToCollection(id, wordId);
      setName('');
      setShowCreate(false);
      state.reload();
    } catch (error) {
      Alert.alert('Could not create collection', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setCreating(false);
    }
  };

  const addWord = async (collection: Collection) => {
    if (!wordId) return;
    setBusyId(collection.id);
    try {
      await addWordToCollection(collection.id, wordId);
      state.reload();
    } catch (error) {
      Alert.alert('Could not add the word', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setBusyId(null);
    }
  };

  const removeCollection = (collection: Collection) => {
    Alert.alert(`Delete “${collection.name}”?`, 'The words stay in your vocabulary; only this collection is removed.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteCollection(collection.id);
            state.reload();
          } catch (error) {
            Alert.alert('Could not delete', error instanceof Error ? error.message : 'Try again.');
          }
        },
      },
    ]);
  };

  return (
    <Screen
      title="Collections"
      back
      subtitle={wordId ? 'Choose a collection for this word.' : 'Group words for a project, client, or goal.'}
    >
      {state.data?.collections.length ? (
        state.data.collections.map((collection) => {
          const included = state.data?.memberIds.has(collection.id);
          return (
            <Card key={collection.id} style={styles.collectionCard}>
              <Pressable
                onPress={() =>
                  navigation.push({
                    name: 'collectionDetail',
                    collectionId: collection.id,
                    collectionName: collection.name,
                  })
                }
                accessibilityRole="button"
                accessibilityLabel={`Open ${collection.name}`}
                style={({ pressed }) => [styles.collectionMain, { opacity: pressed ? 0.75 : 1 }]}
              >
                <View style={[styles.icon, { backgroundColor: theme.colors.primarySoft }]}>
                  <Ionicons name="albums-outline" size={21} color={theme.colors.primary} />
                </View>
                <View style={styles.flex}>
                  <AppText variant="subheading">{collection.name}</AppText>
                  <AppText variant="small" color={theme.colors.textMuted}>
                    {collection.wordCount} word{collection.wordCount === 1 ? '' : 's'}
                  </AppText>
                </View>
                <Ionicons name="chevron-forward" size={18} color={theme.colors.textSoft} />
              </Pressable>
              <View style={styles.collectionActions}>
                {wordId ? (
                  <Button
                    label={included ? 'Added' : 'Add this word'}
                    variant={included ? 'ghost' : 'secondary'}
                    icon={included ? 'checkmark' : 'add'}
                    disabled={included}
                    loading={busyId === collection.id}
                    onPress={() => addWord(collection)}
                    style={styles.flex}
                  />
                ) : null}
                <Pressable
                  onPress={() => removeCollection(collection)}
                  accessibilityRole="button"
                  accessibilityLabel={`Delete ${collection.name}`}
                  style={({ pressed }) => [styles.deleteButton, { opacity: pressed ? 0.6 : 1 }]}
                >
                  <Ionicons name="trash-outline" size={18} color={theme.colors.danger} />
                </Pressable>
              </View>
            </Card>
          );
        })
      ) : state.loading ? (
        <ActivityIndicator color={theme.colors.primary} style={styles.loader} />
      ) : (
        <Card>
          <EmptyState
            icon="albums-outline"
            title="No collections yet"
            message="Create a collection for a client, a project, or the words you want to practise this week."
            actionLabel="Create a collection"
            onAction={() => setShowCreate(true)}
          />
        </Card>
      )}

      {showCreate || state.data?.collections.length ? (
        <Card style={styles.createCard}>
          <AppText variant="subheading">{showCreate ? 'New collection' : 'Add another collection'}</AppText>
          {showCreate ? (
            <>
              <TextField
                value={name}
                onChangeText={setName}
                placeholder="e.g. Client calls"
                autoCapitalize="sentences"
                maxLength={60}
                onSubmitEditing={create}
                returnKeyType="done"
              />
              <View style={styles.createActions}>
                <Button label="Create" onPress={create} loading={creating} style={styles.flex} />
                <Button
                  label="Cancel"
                  variant="secondary"
                  onPress={() => {
                    setShowCreate(false);
                    setName('');
                  }}
                  style={styles.flex}
                />
              </View>
            </>
          ) : (
            <Button
              label="New collection"
              variant="secondary"
              icon="add"
              onPress={() => setShowCreate(true)}
            />
          )}
        </Card>
      ) : null}

      <View style={styles.notice}>
        <Ionicons name="information-circle-outline" size={17} color={theme.colors.textSoft} />
        <AppText variant="small" color={theme.colors.textSoft} style={styles.flex}>
          A collection is a shortcut, not a duplicate. Removing a collection never deletes words or progress.
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  collectionCard: { marginBottom: 10, gap: 9, padding: 12 },
  collectionMain: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  icon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  collectionActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  deleteButton: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loader: { marginTop: 30 },
  createCard: { marginTop: 8, gap: 10 },
  createActions: { flexDirection: 'row', gap: 9 },
  notice: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', marginTop: 18 },
});
