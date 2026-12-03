import { screen, userEvent, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { parseBackup, serializeBackup } from '@/domain/backup';
import type { LocalDate } from '@/domain/date/localDate';
import { renderWithApp } from '@/testing/renderWithApp';
import { createTestContext, habitDraft, type TestContext } from '@/testing/testServices';

import { BackupScreen } from '../BackupScreen';
import type { BackupFiles } from '../files';

const d = (s: string) => s as LocalDate;
let ctx: TestContext;

function fakeFiles(pickResult: string | null = null): BackupFiles & { saved: { name: string; json: string }[] } {
  const saved: { name: string; json: string }[] = [];
  return {
    saved,
    save: async (name, json) => {
      saved.push({ name, json });
    },
    pick: async () => pickResult,
  };
}

async function sampleBackupText(): Promise<string> {
  const other = await createTestContext();
  await other.repos.habits.create(habitDraft({ name: 'Imported' }), 1, 'imp');
  await other.repos.checkIns.add('imp', d('2026-03-02'), 1);
  await other.repos.checkIns.add('imp', d('2026-03-03'), 1);
  return serializeBackup(await other.repos.backup.export(new Date('2026-03-05T12:00:00Z')));
}

beforeEach(async () => {
  ctx = await createTestContext({ today: d('2026-03-10') });
  await ctx.repos.habits.create(habitDraft({ name: 'Local' }), 1, 'local');
});

describe('BackupScreen export', () => {
  it('writes a valid backup file', async () => {
    const user = userEvent.setup();
    const files = fakeFiles();
    await renderWithApp(ctx, <BackupScreen files={files} />);
    await user.press(screen.getByRole('button', { name: 'Export backup' }));
    expect(await screen.findByText('Backup exported.')).toBeOnTheScreen();
    expect(files.saved[0]!.name).toBe('habits-backup-2026-03-10.json');
    const parsed = parseBackup(files.saved[0]!.json);
    expect(parsed.ok && parsed.backup.habits.map((h) => h.name)).toEqual(['Local']);
  });

  it('reports export failures', async () => {
    const user = userEvent.setup();
    const files = { ...fakeFiles(), save: async () => Promise.reject(new Error('no share sheet')) };
    await renderWithApp(ctx, <BackupScreen files={files} />);
    await user.press(screen.getByRole('button', { name: 'Export backup' }));
    expect(await screen.findByText('Export failed.')).toBeOnTheScreen();
    expect(ctx.errors.map((e) => e.context)).toEqual(['exportBackup']);
  });
});

describe('BackupScreen import', () => {
  it('shows validation errors for bad input', async () => {
    const user = userEvent.setup();
    await renderWithApp(ctx, <BackupScreen files={fakeFiles()} />);
    expect(screen.getByRole('button', { name: 'Check backup' })).toBeDisabled();
    await user.paste(screen.getByLabelText('Backup JSON'), '{"format":"nope"}');
    await user.press(screen.getByRole('button', { name: 'Check backup' }));
    expect(screen.getByText('This is not a Habits backup file.')).toBeOnTheScreen();
  });

  it('lists schema issues', async () => {
    const user = userEvent.setup();
    await renderWithApp(ctx, <BackupScreen files={fakeFiles()} />);
    const bad = JSON.stringify({
      format: 'expo-habits-backup',
      version: 1,
      exportedAt: 'yesterday',
      habits: [],
      checkIns: [],
    });
    await user.paste(screen.getByLabelText('Backup JSON'), bad);
    await user.press(screen.getByRole('button', { name: 'Check backup' }));
    expect(screen.getByText('The backup contains invalid data:')).toBeOnTheScreen();
    expect(screen.getByText(/^exportedAt: /)).toBeOnTheScreen();
  });

  it('merges a picked file after previewing it', async () => {
    const user = userEvent.setup();
    await renderWithApp(ctx, <BackupScreen files={fakeFiles(await sampleBackupText())} />);
    await user.press(screen.getByRole('button', { name: 'Choose file' }));
    expect(await screen.findByText('Backup from Mar 5, 2026: 1 habit and 2 check-ins.')).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Import' }));
    expect(await screen.findByText('Imported: 1 added, 0 updated, 2 new check-ins.')).toBeOnTheScreen();
    expect((await ctx.repos.habits.list()).map((h) => h.name).sort()).toEqual(['Imported', 'Local']);
    expect(ctx.store.getState().habits).toHaveLength(2);
  });

  it('replaces all data only after confirmation', async () => {
    const user = userEvent.setup();
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
      buttons?.find((b) => b.style === 'destructive')?.onPress?.();
    });
    await renderWithApp(ctx, <BackupScreen files={fakeFiles(await sampleBackupText())} />);
    await user.press(screen.getByRole('button', { name: 'Choose file' }));
    await user.press(await screen.findByRole('radio', { name: 'Replace' }));
    expect(screen.getByText('Deletes all current data first.')).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Import' }));
    await waitFor(async () => expect((await ctx.repos.habits.list()).map((h) => h.name)).toEqual(['Imported']));
    expect(alert).toHaveBeenCalledWith('Replace all data?', expect.any(String), expect.any(Array), expect.any(Object));
    alert.mockRestore();
  });

  it('reports skipped check-ins as warnings', async () => {
    const user = userEvent.setup();
    const text = await sampleBackupText();
    const raw = JSON.parse(text);
    raw.checkIns.push({ habitId: 'ghost', date: '2026-03-01', createdAt: 1 });
    await renderWithApp(ctx, <BackupScreen files={fakeFiles(JSON.stringify(raw))} />);
    await user.press(screen.getByRole('button', { name: 'Choose file' }));
    expect(await screen.findByText('1 check-in for a missing habit was skipped.')).toBeOnTheScreen();
  });

  it('does nothing when the file picker is cancelled', async () => {
    const user = userEvent.setup();
    await renderWithApp(ctx, <BackupScreen files={fakeFiles(null)} />);
    await user.press(screen.getByRole('button', { name: 'Choose file' }));
    expect(screen.queryByRole('button', { name: 'Import' })).not.toBeOnTheScreen();
  });
});
