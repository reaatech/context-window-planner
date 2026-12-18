import { describe, expect, it } from 'vitest';

import { PriorityResolver } from '../src/priority-resolver.js';
import type { ContextItem } from '../src/types/context-item.js';
import { Priority } from '../src/types/priority.js';

function createItem(overrides: Partial<ContextItem> = {}): ContextItem {
  return {
    id: 'item-1',
    type: 'conversation_turn',
    priority: Priority.Medium,
    tokenCount: 100,
    metadata: undefined,
    canSummarize: () => false,
    ...overrides,
  };
}

describe('PriorityResolver', () => {
  it('preserves static priority with default options', () => {
    const item = createItem();
    expect(new PriorityResolver().resolve(item)).toBe(Priority.Medium);
  });

  it('applies type overrides before a custom resolver', () => {
    const item = createItem();
    const resolver = new PriorityResolver({
      typeOverrides: { conversation_turn: Priority.High },
      customResolver: (received, original) => {
        expect(received).toBe(item);
        expect(original).toBe(Priority.High);
        return Priority.Low;
      },
    });
    expect(resolver.resolve(item)).toBe(Priority.Low);
  });

  it('keeps the overridden priority when a custom resolver skips an item', () => {
    const resolver = new PriorityResolver({
      typeOverrides: { conversation_turn: Priority.Critical },
      customResolver: () => undefined,
    });
    expect(resolver.resolve(createItem())).toBe(Priority.Critical);
  });

  it('returns adjusted copies without mutating inputs', () => {
    const items = [createItem(), createItem({ id: 'item-2', type: 'system_prompt' })];
    const resolver = new PriorityResolver({ typeOverrides: { conversation_turn: Priority.High } });
    const resolved = resolver.resolveAll(items);

    expect(resolved).not.toBe(items);
    expect(resolved[0]).not.toBe(items[0]);
    expect(resolved[0]?.priority).toBe(Priority.High);
    expect(resolved[1]?.priority).toBe(Priority.Medium);
    expect(items[0]?.priority).toBe(Priority.Medium);
  });

  it('applies group inheritance before individual adjustments', () => {
    const items = [createItem({ priority: Priority.Disposable })];
    const resolved = new PriorityResolver({ recencyBoost: 10 }).resolveGroup(
      items.map((item) => ({
        ...item,
        metadata: { timestamp: Date.now() },
      })),
      Priority.High,
    );
    expect(resolved[0]?.priority).toBe(Priority.High + 10);
    expect(items[0]?.priority).toBe(Priority.Disposable);
  });

  it('boosts recent numeric timestamps and clamps at critical', () => {
    const resolver = new PriorityResolver({ recencyBoost: 50, recentWindowMs: 1000 });
    const recent = createItem({
      priority: Priority.Critical,
      metadata: { timestamp: Date.now() },
    });
    expect(resolver.resolve(recent)).toBe(Priority.Critical);
  });

  it('accepts ISO timestamps for recency boosts', () => {
    const resolver = new PriorityResolver({ recencyBoost: 10 });
    const recent = createItem({ metadata: { timestamp: new Date().toISOString() } });
    expect(resolver.resolve(recent)).toBe(Priority.Medium + 10);
  });

  it('does not boost old, missing, or malformed timestamps', () => {
    const resolver = new PriorityResolver({ recencyBoost: 10, recentWindowMs: 1000 });
    const old = createItem({ metadata: { timestamp: Date.now() - 2000 } });
    const missing = createItem({ metadata: {} });
    const malformed = createItem({ metadata: { timestamp: true } });
    const noMetadata = createItem();

    expect(resolver.resolve(old)).toBe(Priority.Medium);
    expect(resolver.resolve(missing)).toBe(Priority.Medium);
    expect(resolver.resolve(malformed)).toBe(Priority.Medium);
    expect(resolver.resolve(noMetadata)).toBe(Priority.Medium);
  });

  it('does not inspect timestamps when recency boosting is disabled', () => {
    const item = createItem({ metadata: { timestamp: Date.now() } });
    expect(new PriorityResolver().resolve(item)).toBe(Priority.Medium);
  });

  it('applies age decay and clamps at disposable', () => {
    const oneHourOld = createItem({ metadata: { timestamp: Date.now() - 3600000 } });
    const ancient = createItem({ metadata: { timestamp: Date.now() - 36000000 } });
    const resolver = new PriorityResolver({ ageDecay: 0.5 });

    expect(resolver.resolve(oneHourOld)).toBe(Priority.Low);
    expect(resolver.resolve(ancient)).toBe(Priority.Disposable);
  });

  it('supports string timestamps for age decay', () => {
    const item = createItem({
      metadata: { timestamp: new Date(Date.now() - 7200000).toISOString() },
    });
    expect(new PriorityResolver({ ageDecay: 0.25 }).resolve(item)).toBe(Priority.Low);
  });

  it('skips age decay when disabled or when no timestamp exists', () => {
    const withoutTimestamp = createItem();
    const withTimestamp = createItem({ metadata: { timestamp: Date.now() } });

    expect(new PriorityResolver({ ageDecay: 0.5 }).resolve(withoutTimestamp)).toBe(Priority.Medium);
    expect(new PriorityResolver().resolve(withTimestamp)).toBe(Priority.Medium);
  });

  it('rounds and clamps custom priorities to the public range', () => {
    expect(
      new PriorityResolver({ customResolver: () => -20 as Priority }).resolve(createItem()),
    ).toBe(Priority.Disposable);
    expect(
      new PriorityResolver({ customResolver: () => 49.6 as Priority }).resolve(createItem()),
    ).toBe(Priority.Medium);
  });
});
