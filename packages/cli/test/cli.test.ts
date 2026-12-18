import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const artifact = fileURLToPath(new URL('../dist/index.js', import.meta.url));

describe('packed CLI entry point', () => {
  it('starts with a Node shebang for npm executable shims', () => {
    expect(readFileSync(artifact, 'utf8').startsWith('#!/usr/bin/env node\n')).toBe(true);
  });

  it('reads a plan from stdin and writes JSON to stdout', () => {
    const input = {
      budget: 100,
      reserved: 0,
      model: 'mock',
      items: [{ id: 'one', type: 'custom', content: 'hello world', priority: 50 }],
    };
    const executed = spawnSync(process.execPath, [artifact], {
      input: JSON.stringify(input),
      encoding: 'utf8',
    });

    expect(executed.status).toBe(0);
    expect(executed.stderr).toBe('');
    expect(JSON.parse(executed.stdout)).toMatchObject({
      packing: { included: 1, dropped: 0 },
    });
  });

  it('reports empty stdin as a CLI error', () => {
    const executed = spawnSync(process.execPath, [artifact], { encoding: 'utf8' });
    expect(executed.status).toBe(1);
    expect(executed.stderr).toContain('No input received on stdin');
  });
});
