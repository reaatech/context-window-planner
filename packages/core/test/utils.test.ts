import { describe, expect, it } from 'vitest';

import type { ContextItem } from '../src/types/context-item.js';
import type { PackingResult } from '../src/types/packing-result.js';
import { Priority } from '../src/types/priority.js';
import { TokenBudget } from '../src/types/token-budget.js';
import { PackingMemoizer } from '../src/utils/memoize.js';
import { TokenCache } from '../src/utils/token-cache.js';

const item: ContextItem = {
  id: 'item-1',
  type: 'custom',
  priority: Priority.Medium,
  tokenCount: 10,
  metadata: undefined,
  canSummarize: () => false,
};

const result: PackingResult = {
  included: [item],
  summarize: [],
  dropped: [],
  usedTokens: 10,
  remainingTokens: 90,
  warnings: [],
};

describe('TokenCache', () => {
  it('stores, retrieves, invalidates, and clears entries', () => {
    const cache = new TokenCache(2);
    expect(cache.get('missing')).toBeUndefined();
    expect(cache.size).toBe(0);

    cache.set('a', 1);
    cache.set('b', 2);
    expect(cache.get('a')).toBe(1);
    expect(cache.getStats()).toEqual({ size: 2, limit: 2 });

    cache.invalidate('a');
    expect(cache.get('a')).toBeUndefined();
    cache.clear();
    expect(cache.size).toBe(0);
  });

  it('evicts the oldest entry at its size limit', () => {
    const cache = new TokenCache(1);
    cache.set('first', 1);
    cache.set('second', 2);
    expect(cache.get('first')).toBeUndefined();
    expect(cache.get('second')).toBe(2);
  });
});

describe('PackingMemoizer', () => {
  it('fingerprints item and budget state', () => {
    const memoizer = new PackingMemoizer();
    expect(memoizer.fingerprint([item], new TokenBudget(100, 0))).toBe('100:0:item-1:50:10');
    expect(memoizer.fingerprint([], new TokenBudget(200, 20))).toBe('200:20:');
  });

  it('returns only a result matching the current fingerprint', () => {
    const memoizer = new PackingMemoizer();
    const budget = new TokenBudget(100, 0);

    expect(memoizer.hasResult).toBe(false);
    expect(memoizer.get([item], budget)).toBeNull();
    memoizer.set([item], budget, result);
    expect(memoizer.hasResult).toBe(true);
    expect(memoizer.get([item], budget)).toBe(result);
    expect(memoizer.get([{ ...item, tokenCount: 11 }], budget)).toBeNull();

    memoizer.invalidate();
    expect(memoizer.hasResult).toBe(false);
    expect(memoizer.get([item], budget)).toBeNull();
  });
});
