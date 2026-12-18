/**
 * Tests for validation utilities
 *
 * @vitest
 */

import { fc } from '@fast-check/vitest';
import { describe, expect, it } from 'vitest';

import { ValidationError } from '../src/errors.js';
import type { ContextItem } from '../src/types/index.js';
import { Priority } from '../src/types/priority.js';
import { TokenBudget } from '../src/types/token-budget.js';
import {
  createBudget,
  truncateContent,
  validateBudget,
  validateContextItem,
  validateModel,
} from '../src/utils/validation.js';

describe('validateBudget', () => {
  it('should accept valid budget', () => {
    expect(() => validateBudget({ total: 1000, reserved: 100 })).not.toThrow();
  });

  it('should throw on zero total', () => {
    expect(() => validateBudget({ total: 0, reserved: 0 })).toThrow(ValidationError);
  });

  it('should throw on negative total', () => {
    expect(() => validateBudget({ total: -1, reserved: 0 })).toThrow(ValidationError);
  });

  it('should throw on negative reserved', () => {
    expect(() => validateBudget({ total: 100, reserved: -1 })).toThrow(ValidationError);
  });

  it('should throw when reserved >= total', () => {
    expect(() => validateBudget({ total: 100, reserved: 100 })).toThrow(ValidationError);
    expect(() => validateBudget({ total: 100, reserved: 150 })).toThrow(ValidationError);
  });
});

describe('createBudget', () => {
  it('should return a TokenBudget', () => {
    const budget = createBudget(1000, 100);
    expect(budget).toBeInstanceOf(TokenBudget);
    expect(budget.total).toBe(1000);
    expect(budget.reserved).toBe(100);
    expect(budget.available).toBe(900);
  });

  it('should default reserved to 0', () => {
    const budget = createBudget(500);
    expect(budget.reserved).toBe(0);
  });
});

describe('validateContextItem', () => {
  it('should accept valid item', () => {
    const item: ContextItem = {
      id: 'abc',
      type: 'custom',
      priority: Priority.Medium,
      tokenCount: 10,
      metadata: undefined,
      canSummarize: () => false,
    };
    expect(() => validateContextItem(item)).not.toThrow();
  });

  it('should throw on missing id', () => {
    const item: ContextItem = {
      id: '',
      type: 'custom',
      priority: Priority.Medium,
      tokenCount: 10,
      metadata: undefined,
      canSummarize: () => false,
    };
    expect(() => validateContextItem(item)).toThrow(ValidationError);
  });

  it('should throw on invalid type', () => {
    const item: ContextItem = {
      id: 'abc',
      type: '',
      priority: Priority.Medium,
      tokenCount: 10,
      metadata: undefined,
      canSummarize: () => false,
    };
    expect(() => validateContextItem(item)).toThrow(ValidationError);
  });

  it('should throw on invalid priority', () => {
    const item = {
      id: 'abc',
      type: 'custom',
      priority: 'high',
      tokenCount: 10,
      metadata: undefined,
      canSummarize: () => false,
    };
    expect(() => validateContextItem(item as unknown as ContextItem)).toThrow(ValidationError);
  });

  it('should throw on negative token count', () => {
    const item: ContextItem = {
      id: 'abc',
      type: 'custom',
      priority: Priority.Medium,
      tokenCount: -1,
      metadata: undefined,
      canSummarize: () => false,
    };
    expect(() => validateContextItem(item)).toThrow(ValidationError);
  });

  it('should throw on non-finite token count', () => {
    const item: ContextItem = {
      id: 'abc',
      type: 'custom',
      priority: Priority.Medium,
      tokenCount: Number.POSITIVE_INFINITY,
      metadata: undefined,
      canSummarize: () => false,
    };
    expect(() => validateContextItem(item)).toThrow(ValidationError);
  });
});

describe('validateModel', () => {
  it('should accept valid model', () => {
    expect(() => validateModel('gpt-4')).not.toThrow();
  });

  it('should throw on empty string', () => {
    expect(() => validateModel('')).toThrow(ValidationError);
  });

  it('should throw on non-string', () => {
    expect(() => validateModel(42 as unknown as string)).toThrow(ValidationError);
  });

  it('should throw on too-long model name', () => {
    expect(() => validateModel('a'.repeat(101))).toThrow(ValidationError);
  });

  it('should accept model at max length', () => {
    expect(() => validateModel('a'.repeat(100))).not.toThrow();
  });
});

describe('truncateContent', () => {
  it('should truncate content proportionally', () => {
    const result = truncateContent('hello world this is long', 10, 5);
    expect(result.length).toBeLessThan('hello world this is long'.length);
    expect(result).toMatch(/…$/);
  });

  it('should return original content when no truncation needed', () => {
    expect(truncateContent('hello', 10, 10)).toBe('hello');
    expect(truncateContent('hello', 5, 10)).toBe('hello');
  });

  it('should return original when originalTokens is zero', () => {
    expect(truncateContent('hello', 0, 5)).toBe('hello');
  });

  it('should produce at least one character', () => {
    const result = truncateContent('hello world', 100, 1);
    expect(result.length).toBeGreaterThanOrEqual(1);
  });

  it('should return empty content for a zero target budget', () => {
    expect(truncateContent('hello world', 100, 0)).toBe('');
  });

  it('should not split a multi-byte code point', () => {
    const result = truncateContent('😀'.repeat(20), 40, 1);
    expect(result).toBe('…');
    expect(() => encodeURIComponent(result)).not.toThrow();
  });

  describe('Postmill model-limit integration contract', () => {
    const modelLimits: Readonly<Record<string, number>> = {
      'gpt-4.1': 32000,
      'gpt-4o': 128000,
    };

    function enforceContextWindow(prompt: string, modelId: string): string {
      const maxTokens =
        modelLimits[modelId] ?? modelLimits[modelId.slice(modelId.indexOf('/') + 1)] ?? 8000;
      const estimatedTokens = Math.ceil(prompt.length / 4);
      if (estimatedTokens <= maxTokens) return prompt;
      return truncateContent(prompt, estimatedTokens, Math.floor(maxTokens * 0.9));
    }

    it('uses the 8000-token fallback for unknown models', () => {
      const result = enforceContextWindow('x'.repeat(40000), 'unknown-model');
      expect(Math.ceil(result.length / 4)).toBeLessThanOrEqual(7200);
      expect(result.endsWith('…')).toBe(true);
    });

    it('uses the unprefixed model limit for hub-prefixed models', () => {
      const prompt = 'x'.repeat(40000);
      expect(enforceContextWindow(prompt, 'openai/gpt-4o')).toBe(prompt);
    });

    it('preserves prompts at the exact model budget', () => {
      const prompt = 'x'.repeat(32000 * 4);
      expect(enforceContextWindow(prompt, 'gpt-4.1')).toBe(prompt);
    });

    it('handles empty and oversized prompts', () => {
      expect(enforceContextWindow('', 'unknown-model')).toBe('');
      const result = enforceContextWindow('x'.repeat(128000 * 4 + 4), 'openai/gpt-4o');
      expect(Math.ceil(result.length / 4)).toBeLessThanOrEqual(115200);
    });

    it('respects the estimated token budget without producing malformed Unicode', () => {
      fc.assert(
        fc.property(
          fc
            .array(fc.constantFrom('a', 'é', '😀', '中', '🚀', '\n'), { maxLength: 256 })
            .map((characters) => characters.join('')),
          fc.integer({ min: 0, max: 256 }),
          (content, targetTokens) => {
            const originalTokens = Math.ceil(content.length / 4);
            const result = truncateContent(content, originalTokens, targetTokens);
            expect(Math.ceil(result.length / 4)).toBeLessThanOrEqual(
              Math.max(originalTokens, targetTokens),
            );
            if (originalTokens > targetTokens) {
              expect(Math.ceil(result.length / 4)).toBeLessThanOrEqual(targetTokens);
            }
            expect(() => encodeURIComponent(result)).not.toThrow();
          },
        ),
      );
    });
  });
});
