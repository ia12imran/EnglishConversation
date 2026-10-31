import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { Platform } from 'react-native';
import * as XLSX from 'xlsx';
import type { ImportPreview } from '../types';
import { getExtension, parseCsvOrText, parsePlainText, parseTabularRows } from '../lib/importParser';

export interface PickedFile {
  fileName: string;
  preview: ImportPreview;
}

const SUPPORTED_EXTENSIONS = ['.csv', '.txt', '.text', '.tsv', '.xlsx', '.xls'];

export async function pickVocabularyFile(): Promise<PickedFile | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: '*/*',
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled || !result.assets?.[0]) return null;

  const asset = result.assets[0];
  const extension = getExtension(asset.name);
  if (!SUPPORTED_EXTENSIONS.includes(extension)) {
    throw new Error(
      `Unsupported file type “${extension || 'unknown'}”. Choose a CSV, TXT, XLSX, or XLS file.`,
    );
  }
  if (asset.size && asset.size > 20 * 1024 * 1024) {
    throw new Error('The file is larger than 20 MB. Split it into smaller files.');
  }

  let preview: ImportPreview;

  if (extension === '.xlsx' || extension === '.xls') {
    let workbook: XLSX.WorkBook;
    try {
      if (Platform.OS === 'web' && asset.file) {
        // expo-file-system is native-only; the web picker exposes a File object.
        workbook = XLSX.read(await asset.file.arrayBuffer(), { type: 'array' });
      } else {
        const base64 = await new File(asset.uri).base64();
        workbook = XLSX.read(base64, { type: 'base64' });
      }
    } catch {
      throw new Error('This Excel file could not be read. Try saving it as CSV and importing again.');
    }
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) throw new Error('The Excel file does not contain any sheets.');
    const sheet = workbook.Sheets[sheetName];
    const rawRows = XLSX.utils.sheet_to_json<Array<string | number | null>>(sheet, {
      header: 1,
      raw: false,
      defval: '',
      blankrows: false,
    });
    const rows = rawRows.map((row) => row.map((cell) => (cell === null ? '' : String(cell))));
    preview = parseTabularRows(rows, { format: 'excel' });
  } else {
    const text =
      Platform.OS === 'web' && asset.file
        ? await asset.file.text()
        : await new File(asset.uri).text();
    if (extension === '.tsv') {
      const rows = text
        .replace(/^\uFEFF/, '')
        .split(/\r?\n/)
        .filter((line) => line.trim().length > 0)
        .map((line) => line.split('\t'));
      preview = parseTabularRows(rows, { format: 'text' });
    } else if (extension === '.txt' || extension === '.text') {
      preview = parsePlainText(text);
    } else {
      preview = parseCsvOrText(text, extension);
    }
  }

  if (preview.rows.length === 0) {
    throw new Error(
      preview.invalidRows.length > 0
        ? 'No valid rows were found. Check that the first column contains the English word.'
        : 'No rows were found in this file.',
    );
  }

  return { fileName: asset.name, preview };
}
