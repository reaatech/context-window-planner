import { describe, expect, it } from 'vitest';

import { PlaceholderSummarizer } from '../src/summarizer/placeholder.js';
import type { ContextItem } from '../src/types/context-item.js';
import { Priority } from '../src/types/priority.js';

function createItem(overrides: Partial<ContextItem> = {}): ContextItem {
  return {
    id: 'original-id',
    type: 'rag_chunk',
    priority: Priority.High,
    tokenCount: 200,
    metadata: { source: 'test' },
    canSummarize: () => true,
    ...overrides,
  };
}

describe('PlaceholderSummarizer', () => {
  it('uses the default target for ordinary items', () => {
    const summarizer = new PlaceholderSummarizer();
    expect(summarizer.name).toBe('placeholder');
    expect(summarizer.estimate(createItem())).toBe(50);
    expect(summarizer.estimate(createItem({ tokenCount: 20 }))).toBe(20);
  });

  it('accepts a custom default target', () => {
    expect(new PlaceholderSummarizer({ defaultTargetTokens: 25 }).estimate(createItem())).toBe(25);
  });

  it('uses a summarizable item estimate capped by its original tokens', () => {
    const summarizer = new PlaceholderSummarizer();
    const summarizable = { ...createItem(), estimatedSummarizedTokenCount: 80 };
    expect(summarizer.estimate(summarizable)).toBe(80);
    expect(
      summarizer.estimate({ ...summarizable, tokenCount: 40, estimatedSummarizedTokenCount: 80 }),
    ).toBe(40);
  });

  it('returns a non-summarizable copy with provenance metadata', () => {
    const original = createItem();
    const result = new PlaceholderSummarizer().summarize(original);

    expect(result.id).not.toBe(original.id);
    expect(result.type).toBe(original.type);
    expect(result.priority).toBe(original.priority);
    expect(result.tokenCount).toBe(50);
    expect(result.metadata).toEqual({
      source: 'test',
      summarized: true,
      originalId: original.id,
      originalTokenCount: original.tokenCount,
    });
    expect(result.canSummarize()).toBe(false);
    expect(original.tokenCount).toBe(200);
  });

  it('honors explicit targets without exceeding the original token count', () => {
    const summarizer = new PlaceholderSummarizer();
    expect(summarizer.summarize(createItem(), 75).tokenCount).toBe(75);
    expect(summarizer.summarize(createItem(), 500).tokenCount).toBe(200);
  });
});
