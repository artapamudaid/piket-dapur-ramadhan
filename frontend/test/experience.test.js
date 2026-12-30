import { describe, expect, it } from 'bun:test';
import {
  getAbandonedXp,
  getMistakeXp,
  getServiceXp,
} from '../src/lib/experience.js';

describe('customer experience points', () => {
  it('rewards higher-priority customers more XP', () => {
    expect(getServiceXp('santri', false)).toBe(10);
    expect(getServiceXp('ustadz', false)).toBe(20);
    expect(getServiceXp('kyai', false)).toBe(30);
    expect(getServiceXp('kyai', true)).toBe(35);
  });

  it('applies role-based XP penalties for wrong and abandoned service', () => {
    expect(getMistakeXp('santri')).toBe(3);
    expect(getMistakeXp('ustadz')).toBe(5);
    expect(getMistakeXp('kyai')).toBe(8);
    expect(getAbandonedXp('santri')).toBe(2);
    expect(getAbandonedXp('ustadz')).toBe(4);
    expect(getAbandonedXp('kyai')).toBe(6);
  });

  it('rejects unknown customer types', () => {
    expect(() => getServiceXp('guest', false)).toThrow();
  });
});
