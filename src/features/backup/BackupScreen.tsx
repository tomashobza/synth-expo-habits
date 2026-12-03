import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { confirm } from '@/components/confirm';
import { Screen } from '@/components/Screen';
import { Section } from '@/components/Section';
import { SegmentedControl } from '@/components/SegmentedControl';
import { TextField } from '@/components/TextField';
import { ThemedText } from '@/components/ThemedText';
import { parseBackup, serializeBackup, type Backup, type BackupError, type ImportMode } from '@/domain/backup';
import { localDateOf } from '@/domain/date/timezone';
import { formatMediumDate } from '@/i18n/format';
import { useI18n } from '@/i18n/I18nProvider';
import type { MessageKey, Translate } from '@/i18n/translate';
import { useAppStore, useServices } from '@/state/StoreProvider';

import { backupFileName, type BackupFiles } from './files';

type Status = { kind: 'info' | 'error'; text: string } | null;

function describeError(error: BackupError, t: Translate): string[] {
  const head = t(`backup.error.${error.code}`);
  return error.code === 'invalidData' ? [head, ...error.issues] : [head];
}

function describeWarning(warning: string, t: Translate): string {
  const [code, count] = warning.split(':');
  return t(`backup.warning.${code}` as MessageKey, { count: Number(count) });
}

export function BackupScreen({ files }: { files: BackupFiles }) {
  const { t, locale } = useI18n();
  const { repos, clock, onError } = useServices();
  const importBackup = useAppStore((s) => s.importBackup);
  const [text, setText] = useState('');
  const [parsed, setParsed] = useState<{ backup: Backup; warnings: string[] } | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [mode, setMode] = useState<ImportMode>('merge');
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState<'export' | 'import' | null>(null);

  const onExport = async () => {
    setBusy('export');
    setStatus(null);
    try {
      const now = new Date(clock.now());
      const backup = await repos.backup.export(now);
      await files.save(backupFileName(now), serializeBackup(backup));
      setStatus({ kind: 'info', text: t('backup.exported') });
    } catch (e) {
      onError?.(e, 'exportBackup');
      setStatus({ kind: 'error', text: t('backup.exportFailed') });
    } finally {
      setBusy(null);
    }
  };

  const check = (source: string) => {
    setStatus(null);
    const result = parseBackup(source);
    if (result.ok) {
      setParsed({ backup: result.backup, warnings: result.warnings });
      setErrors([]);
    } else {
      setParsed(null);
      setErrors(describeError(result.error, t));
    }
  };

  const onPick = async () => {
    try {
      const content = await files.pick();
      if (content === null) return;
      setText(content);
      check(content);
    } catch (e) {
      onError?.(e, 'pickBackup');
      setErrors([t('backup.error.invalidJson')]);
    }
  };

  const onImport = async () => {
    if (!parsed) return;
    if (mode === 'replace') {
      const ok = await confirm(t('backup.replaceTitle'), t('backup.replaceBody'), {
        confirm: t('backup.mode.replace'),
        cancel: t('common.cancel'),
      });
      if (!ok) return;
    }
    setBusy('import');
    try {
      const plan = await importBackup(parsed.backup, mode);
      setStatus({
        kind: 'info',
        text: t('backup.imported', {
          added: plan.summary.habitsAdded,
          updated: plan.summary.habitsUpdated,
          checkIns: plan.summary.checkIns,
        }),
      });
      setParsed(null);
      setText('');
    } catch (e) {
      onError?.(e, 'importBackup');
      setStatus({ kind: 'error', text: t('backup.importFailed') });
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen>
      <Section title={t('backup.export')}>
        <ThemedText variant="muted">{t('backup.exportBody')}</ThemedText>
        <Button label={t('backup.exportButton')} onPress={onExport} busy={busy === 'export'} />
      </Section>

      <Section title={t('backup.import')}>
        <ThemedText variant="muted">{t('backup.importBody')}</ThemedText>
        <Button label={t('backup.pickFile')} variant="secondary" onPress={onPick} />
        <TextField
          label={t('backup.pasteLabel')}
          value={text}
          onChangeText={setText}
          multiline
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Button
          label={t('backup.check')}
          variant="secondary"
          disabled={text.trim() === ''}
          onPress={() => check(text)}
        />

        {errors.length > 0 ? (
          <View role="alert" style={{ gap: 2 }}>
            {errors.map((e, i) => (
              <ThemedText key={i} variant="error">
                {e}
              </ThemedText>
            ))}
          </View>
        ) : null}

        {parsed ? (
          <View style={{ gap: 8 }}>
            <ThemedText>
              {t('backup.preview', {
                date: formatMediumDate(localDateOf(Date.parse(parsed.backup.exportedAt), clock.timeZone()), locale),
                habits: t('backup.habitCount', { count: parsed.backup.habits.length }),
                checkIns: t('backup.checkInCount', { count: parsed.backup.checkIns.length }),
              })}
            </ThemedText>
            {parsed.warnings.map((w) => (
              <ThemedText key={w} variant="small">
                {describeWarning(w, t)}
              </ThemedText>
            ))}
            <SegmentedControl
              label={t('backup.mode')}
              segments={[
                { value: 'merge', label: t('backup.mode.merge') },
                { value: 'replace', label: t('backup.mode.replace') },
              ]}
              value={mode}
              onChange={setMode}
            />
            <ThemedText variant="small">
              {t(mode === 'merge' ? 'backup.mode.mergeHint' : 'backup.mode.replaceHint')}
            </ThemedText>
            <Button
              label={t('backup.apply')}
              variant={mode === 'replace' ? 'danger' : 'primary'}
              onPress={onImport}
              busy={busy === 'import'}
            />
          </View>
        ) : null}
      </Section>

      {status ? (
        <ThemedText role="alert" variant={status.kind === 'error' ? 'error' : 'body'}>
          {status.text}
        </ThemedText>
      ) : null}
    </Screen>
  );
}
