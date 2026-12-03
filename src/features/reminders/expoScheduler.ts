import * as Notifications from 'expo-notifications';
import { AndroidImportance, IosAuthorizationStatus } from 'expo-notifications';
import { Platform } from 'react-native';

import { toExpoWeekday, type ReminderPlan } from '@/domain/reminders';

import { REMINDER_CHANNEL_ID, REMINDER_ID_PREFIX, type PermissionState, type ReminderScheduler } from './scheduler';

function toPermission(status: Notifications.NotificationPermissionsStatus): PermissionState {
  if (status.granted || status.ios?.status === IosAuthorizationStatus.PROVISIONAL) return 'granted';
  return status.canAskAgain ? 'undetermined' : 'denied';
}

function toTrigger(plan: ReminderPlan, os: string): Notifications.NotificationTriggerInput {
  const channelId = os === 'android' ? REMINDER_CHANNEL_ID : undefined;
  return plan.trigger.kind === 'daily'
    ? {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: plan.trigger.hour,
        minute: plan.trigger.minute,
        channelId,
      }
    : {
        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
        weekday: toExpoWeekday(plan.trigger.weekday),
        hour: plan.trigger.hour,
        minute: plan.trigger.minute,
        channelId,
      };
}

export function configureNotificationHandler(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

export function createExpoScheduler(os: string = Platform.OS): ReminderScheduler {
  let channelReady: Promise<unknown> | null = null;
  const ensureChannel = () => {
    if (os !== 'android') return Promise.resolve();
    channelReady ??= Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
      name: 'Habit reminders',
      importance: AndroidImportance.DEFAULT,
    });
    return channelReady;
  };

  return {
    // note: expo-notifications cannot schedule local notifications on web
    supported: os !== 'web',
    async getPermission() {
      return toPermission(await Notifications.getPermissionsAsync());
    },
    async requestPermission() {
      await ensureChannel();
      return toPermission(await Notifications.requestPermissionsAsync());
    },
    async listScheduled() {
      const requests = await Notifications.getAllScheduledNotificationsAsync();
      return requests
        .filter((r) => r.identifier.startsWith(REMINDER_ID_PREFIX))
        .map((r) => {
          const signature = r.content.data?.signature;
          return { id: r.identifier, signature: typeof signature === 'string' ? signature : null };
        });
    },
    async schedule(plan, body) {
      await ensureChannel();
      await Notifications.scheduleNotificationAsync({
        identifier: plan.id,
        content: { title: plan.title, body, data: { habitId: plan.habitId, signature: plan.signature } },
        trigger: toTrigger(plan, os),
      });
    },
    async cancel(id) {
      await Notifications.cancelScheduledNotificationAsync(id);
    },
  };
}
