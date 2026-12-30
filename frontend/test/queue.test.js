import { describe, expect, it } from 'bun:test';
import {
  getArrivalInterval,
  getPatienceDrainRate,
  selectCustomerType,
  selectQueueForArrival,
} from '../src/lib/queue.js';

describe('random queue arrivals', () => {
  it('selects each of the three queue lines independently', () => {
    expect(selectQueueForArrival(() => 0)).toBe(0);
    expect(selectQueueForArrival(() => 0.5)).toBe(1);
    expect(selectQueueForArrival(() => 0.99)).toBe(2);
  });

  it('uses weighted roles regardless of which queue line is selected', () => {
    expect(selectCustomerType(() => 0.69)).toBe('santri');
    expect(selectCustomerType(() => 0.7)).toBe('ustadz');
    expect(selectCustomerType(() => 0.92)).toBe('kyai');
  });

  it('increases arrival frequency while customer patience drains faster over time', () => {
    expect(getArrivalInterval(() => 0)).toBeCloseTo(3.4);
    expect(getArrivalInterval(() => 0.5)).toBe(3.5);
    expect(getArrivalInterval(() => 1)).toBeCloseTo(3.6);
    expect(getPatienceDrainRate(0)).toBe(1);
    expect(getPatienceDrainRate(8)).toBe(1.1);
    expect(getPatienceDrainRate(56)).toBe(1.7);
    expect(getPatienceDrainRate(80)).toBe(1.7);
  });
});
