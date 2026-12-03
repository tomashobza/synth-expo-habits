import * as DocumentPicker from 'expo-document-picker';

import type { BackupFiles } from './files';

export const expoBackupFiles: BackupFiles = {
  async save(fileName, json) {
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  },
  async pick() {
    const result = await DocumentPicker.getDocumentAsync({ type: 'application/json' });
    const asset = result.canceled ? undefined : result.assets[0];
    if (!asset) return null;
    return asset.file ? asset.file.text() : (await fetch(asset.uri)).text();
  },
};
