import * as Notifications from 'expo-notifications';

import { planReminders } from '@/domain/reminders';
import { parseLocalTime } from '@/domain/date/timezone';

import { makeHabit } from '../../../domain/__tests__/fixtures';
import { createExpoScheduler } from '../expoScheduler';

jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DAILY: 'daily', WEEKLY: 'weekly' },
  AndroidImportance: { DEFAULT: 3 },
  IosAuthorizationStatus: { PROVISIONAL: 3 },
  setNotificationChannelAsync: jest.fn(async () => null),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getAllScheduledNotificationsAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
  cancelScheduledNotificationAsync: jest.fn(async () => undefined),
}));

const mocked = jest.mocked(Notifications);

beforeEach(() => jest.clearAllMocks());

describe('createExpoScheduler', () => {
  it('maps permission responses', async () => {
    const scheduler = createExpoScheduler('android');
    mocked.getPermissionsAsync.mockResolvedValueOnce({ granted: true, canAskAgain: true } as never);
    expect(await scheduler.getPermission()).toBe('granted');
    mocked.getPermissionsAsync.mockResolvedValueOnce({ granted: false, canAskAgain: true } as never);
    expect(await scheduler.getPermission()).toBe('undetermined');
    mocked.getPermissionsAsync.mockResolvedValueOnce({ granted: false, canAskAgain: false } as never);
    expect(await scheduler.getPermission()).toBe('denied');
  });

  it('schedules weekly triggers with Sunday-first weekdays on the Android channel', async () => {
    const scheduler = createExpoScheduler('android');
    const [plan] = planReminders(
      makeHabit({
        schedule: { kind: 'weekdays', days: [7] },
        reminder: { time: parseLocalTime('21:15'), enabled: true },
      }),
    );
    await scheduler.schedule(plan!, 'Keep the streak going');
    expect(mocked.setNotificationChannelAsync).toHaveBeenCalledTimes(1);
    expect(mocked.scheduleNotificationAsync).toHaveBeenCalledWith({
      identifier: 'habit-h1-w7',
      content: { title: '📚 Read', body: 'Keep the streak going', data: { habitId: 'h1', signature: plan!.signature } },
      trigger: { type: 'weekly', weekday: 1, hour: 21, minute: 15, channelId: 'habit-reminders' },
    });
  });

  it('creates the Android channel only once', async () => {
    const scheduler = createExpoScheduler('android');
    const [plan] = planReminders(makeHabit({ reminder: { time: parseLocalTime('08:00'), enabled: true } }));
    await scheduler.schedule(plan!, 'x');
    await scheduler.schedule(plan!, 'x');
    expect(mocked.setNotificationChannelAsync).toHaveBeenCalledTimes(1);
  });

  it('lists only this app’s reminders and reads their signature', async () => {
    mocked.getAllScheduledNotificationsAsync.mockResolvedValueOnce([
      { identifier: 'habit-a-daily', content: { data: { signature: 'sig' } } },
      { identifier: 'habit-b-daily', content: { data: null } },
      { identifier: 'other-lib', content: { data: {} } },
    ] as never);
    expect(await createExpoScheduler('android').listScheduled()).toEqual([
      { id: 'habit-a-daily', signature: 'sig' },
      { id: 'habit-b-daily', signature: null },
    ]);
  });

  it('cancels by identifier', async () => {
    await createExpoScheduler('android').cancel('habit-a-daily');
    expect(mocked.cancelScheduledNotificationAsync).toHaveBeenCalledWith('habit-a-daily');
  });
});

describe('on web', () => {
  it('reports unsupported', () => {
    expect(createExpoScheduler('web').supported).toBe(false);
    expect(createExpoScheduler('ios').supported).toBe(true);
  });
});
