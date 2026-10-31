import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { useNavigation } from '../navigation/NavigationContext';
import { pickVocabularyFile } from '../services/fileImport';
import { importVocabularyRows, summarizePreview } from '../services/importService';
import type { ImportPreview, ImportResult } from '../types';
import { Screen } from '../components/Screen';
import { AppText } from '../components/AppText';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Badge } from '../components/Badge';

export function ImportScreen() {
  const theme = useTheme();
  const navigation = useNavigation();
  const [fileName, setFileName] = useState<string | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [busy, setBusy] = useState(false);

  const chooseFile = async () => {
    setBusy(true);
    try {
      const picked = await pickVocabularyFile();
      if (!picked) return;
      setFileName(picked.fileName);
      setPreview(picked.preview);
      setResult(null);
    } catch (error) {
      Alert.alert('Could not read the file', error instanceof Error ? error.message : 'Try another file.');
    } finally {
      setBusy(false);
    }
  };

  const runImport = async () => {
    if (!preview || !fileName) return;
    setBusy(true);
    try {
      const imported = await importVocabularyRows(preview.rows, {
        fileName,
        invalidCount: preview.invalidRows.length,
      });
      setResult(imported);
      setPreview(null);
      setFileName(null);
    } catch (error) {
      Alert.alert('Import failed', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setFileName(null);
    setPreview(null);
    setResult(null);
  };

  return (
    <Screen title="Import vocabulary" back subtitle="CSV, Excel, or plain text. Your Hindi text is preserved.">
      {result ? (
        <Card style={[styles.resultCard, { borderColor: theme.colors.success }]}>
          <View style={[styles.resultIcon, { backgroundColor: theme.colors.successSoft }]}>
            <Ionicons name="checkmark-done" size={30} color={theme.colors.success} />
          </View>
          <AppText variant="title">Import complete</AppText>
          <View style={styles.resultGrid}>
            <View style={styles.resultStat}>
              <AppText variant="heading" color={theme.colors.success}>
                {result.imported}
              </AppText>
              <AppText variant="tiny" color={theme.colors.textMuted}>
                New words
              </AppText>
            </View>
            <View style={styles.resultStat}>
              <AppText variant="heading">{result.duplicates}</AppText>
              <AppText variant="tiny" color={theme.colors.textMuted}>
                Duplicates skipped
              </AppText>
            </View>
            <View style={styles.resultStat}>
              <AppText variant="heading" color={theme.colors.warning}>
                {result.meaningsFilled}
              </AppText>
              <AppText variant="tiny" color={theme.colors.textMuted}>
                Meanings filled
              </AppText>
            </View>
            <View style={styles.resultStat}>
              <AppText variant="heading" color={theme.colors.danger}>
                {result.invalid}
              </AppText>
              <AppText variant="tiny" color={theme.colors.textMuted}>
                Invalid rows
              </AppText>
            </View>
          </View>
          <AppText variant="small" color={theme.colors.textMuted}>
            Existing Hindi meanings were not overwritten. A meaning was filled only when the existing word had
            none. Examples were added only when the existing word had no examples.
          </AppText>
          <View style={styles.actionRow}>
            <Button
              label="View words"
              icon="library-outline"
              onPress={() => navigation.switchTab('learn')}
              style={styles.flex}
            />
            <Button label="Import another" variant="secondary" onPress={reset} style={styles.flex} />
          </View>
        </Card>
      ) : (
        <>
          <Card style={styles.dropCard}>
            <View style={[styles.dropIcon, { backgroundColor: theme.colors.primarySoft }]}>
              <Ionicons name="cloud-upload-outline" size={32} color={theme.colors.primary} />
            </View>
            <AppText variant="heading">Choose a vocabulary file</AppText>
            <AppText variant="small" color={theme.colors.textMuted} align="center">
              Supported: .csv, .xlsx, .xls, .tsv, .txt. Maximum 20 MB per file.
            </AppText>
            <Button
              label={preview ? 'Choose a different file' : 'Choose file'}
              icon="folder-open-outline"
              onPress={chooseFile}
              loading={busy}
            />
          </Card>

          <Card style={styles.formatCard}>
            <AppText variant="subheading">Expected format</AppText>
            <AppText variant="small" color={theme.colors.textMuted}>
              The first column should be the English word and the second the Hindi meaning. Extra columns are
              detected by their headers.
            </AppText>
            <View style={styles.codeBlock}>
              <AppText variant="tiny" color={theme.colors.textMuted}>
                English Word,Hindi Meaning,Definition,Part of Speech,Category,Example
              </AppText>
              <AppText variant="tiny" color={theme.colors.textMuted}>
                escalate,किसी विषय को ऊपर उठाना,To raise an issue to a higher level,verb,qa,I escalated the defect.
              </AppText>
            </View>
            <AppText variant="small" color={theme.colors.textMuted}>
              Plain text also works: one word per line, with the Hindi meaning after a tab, pipe, dash, equals
              sign, colon, or comma.
            </AppText>
            <View style={styles.codeBlock}>
              <AppText variant="tiny" color={theme.colors.textMuted}>
                escalate - किसी विषय को ऊपर उठाना{'\n'}
                deadline | समय सीमा
              </AppText>
            </View>
          </Card>

          {preview && fileName ? (
            <Card style={styles.previewCard}>
              <View style={styles.previewHeader}>
                <View style={styles.flex}>
                  <AppText variant="subheading" numberOfLines={1}>
                    {fileName}
                  </AppText>
                  <AppText variant="small" color={theme.colors.textMuted}>
                    {summarizePreview(preview)}
                  </AppText>
                </View>
                <Badge label={preview.format.toUpperCase()} tone="primary" />
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View>
                  <View style={[styles.tableRow, { backgroundColor: theme.colors.surfaceAlt }]}>
                    <AppText variant="tiny" style={styles.wordCell}>
                      WORD
                    </AppText>
                    <AppText variant="tiny" style={styles.meaningCell}>
                      HINDI
                    </AppText>
                    <AppText variant="tiny" style={styles.categoryCell}>
                      CATEGORY
                    </AppText>
                  </View>
                  {preview.rows.slice(0, 8).map((row, index) => (
                    <View
                      key={`${row.word}-${index}`}
                      style={[styles.tableRow, { borderColor: theme.colors.border }]}
                    >
                      <AppText variant="small" style={styles.wordCell} numberOfLines={1}>
                        {row.word}
                      </AppText>
                      <AppText
                        variant="small"
                        color={row.hindiMeaning ? theme.colors.hindi : theme.colors.warning}
                        style={styles.meaningCell}
                        numberOfLines={1}
                      >
                        {row.hindiMeaning || 'missing'}
                      </AppText>
                      <AppText variant="small" color={theme.colors.textSoft} style={styles.categoryCell} numberOfLines={1}>
                        {row.category}
                      </AppText>
                    </View>
                  ))}
                </View>
              </ScrollView>

              {preview.rows.some((row) => !row.hindiMeaning.trim()) ? (
                <View style={styles.warningRow}>
                  <Ionicons name="alert-circle-outline" size={17} color={theme.colors.warning} />
                  <AppText variant="small" color={theme.colors.warning} style={styles.flex}>
                    Some rows have no Hindi meaning. They will be imported with an empty meaning. The app will
                    not invent one.
                  </AppText>
                </View>
              ) : null}

              {preview.invalidRows.length > 0 ? (
                <View style={styles.invalidBlock}>
                  <AppText variant="smallStrong" color={theme.colors.danger}>
                    Invalid rows
                  </AppText>
                  {preview.invalidRows.slice(0, 4).map((row) => (
                    <AppText key={`${row.row}-${row.reason}`} variant="small" color={theme.colors.textMuted}>
                      Row {row.row}: {row.reason}
                    </AppText>
                  ))}
                  {preview.invalidRows.length > 4 ? (
                    <AppText variant="tiny" color={theme.colors.textSoft}>
                      +{preview.invalidRows.length - 4} more
                    </AppText>
                  ) : null}
                </View>
              ) : null}

              <View style={styles.actionRow}>
                <Button
                  label={`Import ${preview.rows.length} word${preview.rows.length === 1 ? '' : 's'}`}
                  icon="checkmark"
                  onPress={runImport}
                  loading={busy}
                  style={styles.flex}
                />
                <Button label="Cancel" variant="secondary" onPress={reset} style={styles.flex} />
              </View>
            </Card>
          ) : null}

          <Card style={styles.manualCard}>
            <View style={styles.manualRow}>
              <Ionicons name="create-outline" size={20} color={theme.colors.primary} />
              <View style={styles.flex}>
                <AppText variant="smallStrong">Add a word manually</AppText>
                <AppText variant="small" color={theme.colors.textMuted}>
                  Use the same full fields: Hindi meaning, definition, examples, collocations, and mistakes.
                </AppText>
              </View>
            </View>
            <Button
              label="Add a word"
              variant="secondary"
              icon="add"
              onPress={() => navigation.push({ name: 'editWord' })}
            />
          </Card>

          <View style={styles.notice}>
            <Ionicons name="shield-checkmark-outline" size={17} color={theme.colors.textSoft} />
            <AppText variant="small" color={theme.colors.textSoft} style={styles.flex}>
              Import runs entirely on your device. Duplicate detection ignores capital letters, spacing, and
              hyphens. Existing Hindi meanings are never replaced.
            </AppText>
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  resultCard: { alignItems: 'center', gap: 11, borderWidth: 1, paddingVertical: 24 },
  resultIcon: {
    width: 64,
    height: 64,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultGrid: { flexDirection: 'row', flexWrap: 'wrap', width: '100%', gap: 10, marginVertical: 4 },
  resultStat: { width: '47%', flexGrow: 1, alignItems: 'center', gap: 1, padding: 8 },
  actionRow: { flexDirection: 'row', gap: 9, marginTop: 12, width: '100%' },
  dropCard: { alignItems: 'center', gap: 11, paddingVertical: 28 },
  dropIcon: {
    width: 68,
    height: 68,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  formatCard: { marginTop: 12, gap: 9 },
  codeBlock: {
    gap: 4,
    padding: 11,
    borderRadius: 11,
    backgroundColor: 'rgba(120,134,153,0.09)',
  },
  previewCard: { marginTop: 12, gap: 11 },
  previewHeader: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 8,
    borderRadius: 0,
  },
  wordCell: { width: 120, paddingRight: 8 },
  meaningCell: { width: 190, paddingRight: 8 },
  categoryCell: { width: 90 },
  warningRow: { flexDirection: 'row', gap: 7, alignItems: 'flex-start' },
  invalidBlock: { gap: 3 },
  manualCard: { marginTop: 12, gap: 11 },
  manualRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  notice: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', marginTop: 18, paddingHorizontal: 3 },
});
