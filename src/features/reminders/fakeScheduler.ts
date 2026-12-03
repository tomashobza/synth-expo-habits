import type { ReminderPlan } from '@/domain/reminders';

import type { PermissionState, ReminderScheduler } from './scheduler';

export interface FakeScheduler extends ReminderScheduler {
  scheduled: Map<string, { plan: ReminderPlan; body: string }>;
  permission: PermissionState;
  /** What `requestPermission` resolves to. */
  nextPermission: PermissionState;
  calls: string[];
}

/** In-memory scheduler for tests and for platforms without local notifications. */
export function createFakeScheduler(initial: PermissionState = 'granted', supported = true): FakeScheduler {
  const fake: FakeScheduler = {
    supported,
    scheduled: new Map(),
    permission: initial,
    nextPermission: 'granted',
    calls: [],
    async getPermission() {
      return fake.permission;
    },
    async requestPermission() {
      fake.calls.push('requestPermission');
      fake.permission = fake.nextPermission;
      return fake.permission;
    },
    async listScheduled() {
      return [...fake.scheduled.values()].map(({ plan }) => ({ id: plan.id, signature: plan.signature }));
    },
    async schedule(plan, body) {
      fake.calls.push(`schedule:${plan.id}`);
      fake.scheduled.set(plan.id, { plan, body });
    },
    async cancel(id) {
      fake.calls.push(`cancel:${id}`);
      fake.scheduled.delete(id);
    },
  };
  return fake;
}
