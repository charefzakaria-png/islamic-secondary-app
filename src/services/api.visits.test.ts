import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockStore = vi.hoisted(() => {
  const store = new Map<string, string>();
  const mockLocalStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };

  Object.defineProperty(globalThis, 'localStorage', {
    value: mockLocalStorage,
    configurable: true,
    writable: true,
  });

  Object.defineProperty(globalThis, 'sessionStorage', {
    value: mockLocalStorage,
    configurable: true,
    writable: true,
  });

  Object.defineProperty(globalThis, 'location', {
    value: { hash: '' },
    configurable: true,
    writable: true,
  });

  Object.defineProperty(globalThis, 'document', {
    value: {
      documentElement: { style: { setProperty: () => {} } },
      head: { appendChild: () => {} },
      createElement: () => ({ style: {} }),
      addEventListener: () => {},
    },
    configurable: true,
    writable: true,
  });

  Object.defineProperty(globalThis, 'window', {
    value: {
      localStorage: mockLocalStorage,
      sessionStorage: mockLocalStorage,
      location: { hash: '' },
      addEventListener: () => {},
      removeEventListener: () => {},
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
    },
    configurable: true,
    writable: true,
  });

  return { store };
});

import {
  adminDeleteVisit,
  adminMarkVisitsRead,
  bootstrapPlatform,
  fetchAdminDashboardData,
  saveProfile,
  verifyLocalAdminCode,
} from './api';

describe('Admin-only platform visit notifications', () => {
  beforeEach(() => {
    mockStore.store.clear();
  });

  it('records visitor account visits, hides unread count from students, and exposes notifications to admin only', async () => {
    // 1) Student/visitor opens platform
    const studentBoot = await bootstrapPlatform();
    expect(studentBoot.role).toBe('student');
    expect(studentBoot.unreadVisitsCount).toBe(0);

    // Register student profile name so visitor notification updates with real name
    await saveProfile({
      fullName: 'أحمد بن يوسف',
      classGroup: '3 علوم تجريبية 1',
      school: 'ثانوية الشهيد محمد الطاهر قدوري',
    });

    // 2) Unlock admin dashboard and inspect notifications
    const unlocked = verifyLocalAdminCode('CHAREF2027');
    expect(unlocked).toBe(true);

    const adminData = await fetchAdminDashboardData();
    expect(adminData.visits.length).toBeGreaterThanOrEqual(1);
    const latest = adminData.visits[0];
    expect(latest.accountName).toContain('أحمد بن يوسف');
    expect(latest.studentName).toBe('أحمد بن يوسف');
    expect(latest.isRead).toBe(false);
    expect(adminData.overview.unreadVisitsCount).toBe(1);

    // 3) Mark visit notification as read
    await adminMarkVisitsRead(latest.id);
    const afterRead = await fetchAdminDashboardData();
    expect(afterRead.overview.unreadVisitsCount).toBe(0);
    expect(afterRead.visits[0].isRead).toBe(true);

    // 4) Delete visit notification cleanly
    await adminDeleteVisit(latest.id);
    const afterDelete = await fetchAdminDashboardData();
    expect(afterDelete.visits.some((v) => v.id === latest.id)).toBe(false);
  });
});
