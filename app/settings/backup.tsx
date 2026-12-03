import { BackupScreen } from '@/features/backup/BackupScreen';
import { expoBackupFiles } from '@/features/backup/expoFiles';

export default function BackupRoute() {
  return <BackupScreen files={expoBackupFiles} />;
}
