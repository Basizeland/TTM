// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useNow } from './useNow';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-08-20T00:00:00.000Z'));
});

afterEach(() => vi.useRealTimers());

it('refreshes the operational clock every minute', () => {
  const { result } = renderHook(() => useNow());
  expect(result.current.toISOString()).toBe('2026-08-20T00:00:00.000Z');

  act(() => {
    vi.advanceTimersByTime(60_000);
  });

  expect(result.current.toISOString()).toBe('2026-08-20T00:01:00.000Z');
});
