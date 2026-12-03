import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import type { BackupFiles } from './files';

export const expoBackupFiles: BackupFiles = {
  async save(fileName, json) {
    const file = new File(Paths.cache, fileName);
    file.create({ overwrite: true });
    await file.write(json);
    if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device');
    await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json', dialogTitle: fileName });
  },
  async pick() {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['application/json', 'text/plain', '*/*'],
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets[0]) return null;
    return new File(result.assets[0].uri).text();
  },
};
