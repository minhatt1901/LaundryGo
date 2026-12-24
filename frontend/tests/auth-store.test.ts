import { describe, it, expect, beforeEach } from 'vitest';
import { useAuthStore } from '../src/lib/auth-store';

describe('Tab-isolated Auth Store', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    useAuthStore.getState().clearAuth();
  });

  it('persists JWT in sessionStorage only so 3 demo tabs do not overwrite each other', () => {
    useAuthStore.getState().setAuth('jwt-tab-1', {
      id: 'u1',
      email: 'customer@laundrygo.demo',
      fullName: 'Sinh Vien A',
      phone: '0901000001',
      role: 'CUSTOMER',
    });
    expect(sessionStorage.getItem('laundrygo_tab_auth')).toContain('jwt-tab-1');
    expect(localStorage.length).toBe(0);
  });
});
