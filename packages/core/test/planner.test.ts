/**
 * Tests for ContextPlanner
 *
 * @vitest
 */

import { beforeEach, describe, expect, it } from 'vitest';

import { BudgetExceededError } from '../src/errors.js';
import { createConversationTurn } from '../src/items/conversation-turn.js';
import { GenerationBuffer } from '../src/items/generation-buffer.js';
import { createSystemPrompt } from '../src/items/system-prompt.js';
import { ContextPlanner } from '../src/planner.js';
import { createPriorityGreedyStrategy } from '../src/strategies/priority-greedy.js';
import { createMockTokenizer } from '../src/tokenizer/mock.js';
import { Priority } from '../src/types/priority.js';

describe('ContextPlanner', () => {
  let planner: ContextPlanner;
  let tokenizer: ReturnType<typeof createMockTokenizer>;

  beforeEach(() => {
    tokenizer = createMockTokenizer();
    planner = new ContextPlanner({
      budget: 10000,
      tokenizer,
      strategy: createPriorityGreedyStrategy(),
    });
  });

  describe('construction', () => {
    it('should create planner with valid budget', () => {
      expect(planner).toBeInstanceOf(ContextPlanner);
      expect(planner.getBudget().total).toBe(10000);
    });

    it('should throw on invalid budget', () => {
      expect(
        () =>
          new ContextPlanner({
            budget: 0,
            tokenizer,
            strategy: createPriorityGreedyStrategy(),
          }),
      ).toThrow();
    });

    it('should throw on negative budget', () => {
      expect(
        () =>
          new ContextPlanner({
            budget: -100,
            tokenizer,
            strategy: createPriorityGreedyStrategy(),
          }),
      ).toThrow();
    });
  });

  describe('adding items', () => {
    it('should add a single item', () => {
      const item = createSystemPrompt({ content: 'Test prompt' }, tokenizer);
      planner.add(item);

      expect(planner.getItems()).toHaveLength(1);
      expect(planner.getItems()[0].id).toBe(item.id);
    });

    it('should add multiple items', () => {
      const items = [
        createSystemPrompt({ content: 'Prompt' }, tokenizer),
        createConversationTurn({ role: 'user', content: 'Hello' }, tokenizer),
      ];
      planner.addAll(items);

      expect(planner.getItems()).toHaveLength(2);
    });

    it('should support method chaining', () => {
      const item1 = createSystemPrompt({ content: 'Prompt' }, tokenizer);
      const item2 = new GenerationBuffer({ reservedTokens: 100 });

      planner.add(item1).add(item2);

      expect(planner.getItems()).toHaveLength(2);
    });
  });

  describe('removing items', () => {
    it('should remove item by ID', () => {
      const item = createSystemPrompt({ content: 'Test' }, tokenizer);
      planner.add(item);
      planner.remove(item.id);

      expect(planner.getItems()).toHaveLength(0);
    });

    it('should remove items by type', () => {
      const prompt = createSystemPrompt({ content: 'Prompt' }, tokenizer);
      const turn = createConversationTurn({ role: 'user', content: 'Hi' }, tokenizer);

      planner.addAll([prompt, turn]);
      planner.removeByType('system_prompt');

      expect(planner.getItems()).toHaveLength(1);
      expect(planner.getItems()[0].type).toBe('conversation_turn');
    });
  });

  describe('packing', () => {
    it('should include items that fit in budget', () => {
      const prompt = createSystemPrompt({ content: 'Short' }, tokenizer);
      planner.add(prompt);

      const result = planner.pack();

      expect(result.included).toHaveLength(1);
      expect(result.dropped).toHaveLength(0);
    });

    it('should drop items that exceed budget', () => {
      const largeContent = 'word '.repeat(10000);
      const largeItem = createSystemPrompt({ content: largeContent }, tokenizer);

      planner.add(largeItem);

      const result = planner.pack();

      expect(result.dropped).toHaveLength(1);
      expect(result.included).toHaveLength(0);
    });

    it('should prioritize critical items', () => {
      const critical = createSystemPrompt(
        {
          content: 'Important',
          priority: Priority.Critical,
        },
        tokenizer,
      );
      const low = createConversationTurn(
        {
          role: 'user',
          content: 'Trivial',
          priority: Priority.Low,
        },
        tokenizer,
      );

      planner = new ContextPlanner({
        budget: 50,
        tokenizer,
        strategy: createPriorityGreedyStrategy(),
      });
      planner.addAll([critical, low]);

      const result = planner.pack();

      expect(result.included.some((i) => i.id === critical.id)).toBe(true);
    });
  });

  describe('token usage', () => {
    it('should calculate total tokens', () => {
      const item1 = createSystemPrompt({ content: 'Hello world' }, tokenizer);
      const item2 = createConversationTurn({ role: 'user', content: 'Hi there' }, tokenizer);

      planner.addAll([item1, item2]);

      const usage = planner.getTokenUsage();
      expect(usage.used).toBeGreaterThan(0);
    });

    it('should check if items fit in budget', () => {
      const item = createSystemPrompt({ content: 'Short' }, tokenizer);
      planner.add(item);

      expect(planner.fitsInBudget()).toBe(true);
    });
  });

  describe('summary', () => {
    it('should generate summary', () => {
      planner.add(createSystemPrompt({ content: 'Test' }, tokenizer));
      planner.add(createConversationTurn({ role: 'user', content: 'Hi' }, tokenizer));

      const summary = planner.getSummary();

      expect(summary.totalItems).toBe(2);
      expect(summary.byType.system_prompt).toHaveLength(1);
      expect(summary.byType.conversation_turn).toHaveLength(1);
    });
  });

  describe('removeByType edge cases', () => {
    it('should be a no-op when removing a nonexistent type', () => {
      const item = createSystemPrompt({ content: 'Test' }, tokenizer);
      planner.add(item);
      planner.removeByType('nonexistent_type');
      expect(planner.getItems()).toHaveLength(1);
    });
  });

  describe('budget exceeded', () => {
    it('should throw BudgetExceededError when strategy exceeds budget', () => {
      const mockStrategy = {
        name: 'bad-strategy',
        execute: () => ({
          included: [],
          summarize: [],
          dropped: [],
          usedTokens: 99999,
          remainingTokens: 0,
          warnings: [],
        }),
      };

      const badPlanner = new ContextPlanner({
        budget: 100,
        tokenizer,
        strategy: mockStrategy,
      });

      expect(() => badPlanner.pack()).toThrow(BudgetExceededError);
    });
  });

  describe('clearing', () => {
    it('should clear all items', () => {
      planner.add(createSystemPrompt({ content: 'Test' }, tokenizer));
      planner.clear();

      expect(planner.getItems()).toHaveLength(0);
    });
  });

  describe('configuration and state', () => {
    it.each([Number.NaN, Number.POSITIVE_INFINITY, -0.1, 1.1])(
      'rejects invalid safety margin %s',
      (safetyMargin) => {
        expect(
          () =>
            new ContextPlanner({
              budget: 1000,
              safetyMargin,
              tokenizer,
              strategy: createPriorityGreedyStrategy(),
            }),
        ).toThrow('Safety margin must be between 0 and 1');
      },
    );

    it('supports explicit reservations and no safety margin', () => {
      const configured = new ContextPlanner({
        budget: 1000,
        reserved: 100,
        safetyMargin: 0,
        tokenizer,
        strategy: createPriorityGreedyStrategy(),
      });
      const budget = configured.getBudget();

      expect(budget.reserved).toBe(100);
      expect(budget.available).toBe(900);
      expect(budget).not.toBe(configured.getBudget());
    });

    it('tracks dirty state across packing and mutations', () => {
      expect(planner.isDirty).toBe(true);
      planner.pack();
      expect(planner.isDirty).toBe(false);

      planner.add(createSystemPrompt({ content: 'Test' }, tokenizer));
      expect(planner.isDirty).toBe(true);
      planner.repack();
      expect(planner.isDirty).toBe(false);
      planner.remove('missing');
      expect(planner.isDirty).toBe(true);
      planner.clear();
      expect(planner.isDirty).toBe(true);
    });

    it('reuses a cached result until items change', () => {
      let executions = 0;
      const delegate = createPriorityGreedyStrategy();
      const cachingPlanner = new ContextPlanner({
        budget: 1000,
        tokenizer,
        strategy: {
          name: delegate.name,
          execute(context) {
            executions += 1;
            return delegate.execute(context);
          },
        },
      });
      cachingPlanner.add(createSystemPrompt({ content: 'Test' }, tokenizer));

      const first = cachingPlanner.pack();
      expect(cachingPlanner.repack()).toBe(first);
      expect(executions).toBe(1);
      cachingPlanner.removeByType('system_prompt');
      expect(cachingPlanner.pack()).not.toBe(first);
      expect(executions).toBe(2);
    });
  });

  describe('queries and turn planning', () => {
    it('filters items by type and priority', () => {
      const prompt = createSystemPrompt({ content: 'Prompt' }, tokenizer);
      const turn = createConversationTurn({ role: 'user', content: 'Hello' }, tokenizer);
      planner.addAll([prompt, turn]);

      expect(planner.getItemsByType('conversation_turn')).toEqual([turn]);
      expect(planner.getItemsByPriority(turn.priority)).toEqual([turn]);
      expect(planner.getItemsByType('missing')).toEqual([]);
    });

    it('uses the default turn estimate for an empty planner', () => {
      expect(planner.plan(5)).toEqual({
        turnCount: 5,
        tokensPerTurn: 200,
        remainingForStatic: 8500,
        feasible: true,
      });
    });

    it('uses average turn tokens and accounts for static items', () => {
      const turns = [
        createConversationTurn({ role: 'user', content: 'short' }, tokenizer),
        createConversationTurn({ role: 'assistant', content: 'a longer answer' }, tokenizer),
      ];
      const prompt = createSystemPrompt({ content: 'instructions' }, tokenizer);
      planner.addAll([prompt, ...turns]);

      const result = planner.plan(1);
      const average = Math.ceil(
        turns.reduce((sum, turn) => sum + turn.tokenCount, 0) / turns.length,
      );
      expect(result.turnCount).toBe(1);
      expect(result.tokensPerTurn).toBe(average);
      expect(result.feasible).toBe(true);
    });

    it('reports infeasible plans when no turns fit or static items exhaust the budget', () => {
      expect(planner.plan(0).feasible).toBe(false);

      const prompt = createSystemPrompt({ content: 'x'.repeat(1000) }, tokenizer);
      const constrained = new ContextPlanner({
        budget: prompt.tokenCount,
        safetyMargin: 0,
        tokenizer,
        strategy: createPriorityGreedyStrategy(),
      });
      constrained.add(prompt);
      expect(constrained.plan()).toEqual({
        turnCount: 0,
        tokensPerTurn: 200,
        remainingForStatic: prompt.tokenCount,
        feasible: false,
      });
    });

    it('reports false when current items exceed the available budget', () => {
      planner.add(new GenerationBuffer({ reservedTokens: 20000 }));
      expect(planner.fitsInBudget()).toBe(false);
      expect(planner.getTokenUsage().remaining).toBe(0);
    });

    it('groups summary entries by every priority', () => {
      const prompt = createSystemPrompt(
        { content: 'Critical', priority: Priority.Critical },
        tokenizer,
      );
      const turn = createConversationTurn(
        { role: 'user', content: 'Low', priority: Priority.Low },
        tokenizer,
      );
      planner.addAll([prompt, turn]);

      const summary = planner.getSummary();
      expect(summary.totalTokens).toBe(prompt.tokenCount + turn.tokenCount);
      expect(summary.byPriority[Priority.Critical]).toEqual([prompt]);
      expect(summary.byPriority[Priority.Low]).toEqual([turn]);
      expect(summary.byPriority[Priority.Disposable]).toEqual([]);
    });
  });
});
