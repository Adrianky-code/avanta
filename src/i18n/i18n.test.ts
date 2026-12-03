/// <reference types="node" />
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { RECIPES } from '@/data/recipes';
import { STEPS_BG } from '@/data/recipe-steps-bg';
import { formatAmount, formatEuro } from '@/engine/pricing';

import { BG } from './bg';
import { setLang, t, tn } from './index';

const SRC = join(__dirname, '..');

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return files(p);
    return /\.tsx?$/.test(f) && !f.endsWith('.test.ts') ? [p] : [];
  });
}

/** Every literal passed to t(), tn() or msg() in the app. */
export function interfaceStrings() {
  const out = new Set<string>();
  const lit = `'((?:[^'\\\\]|\\\\.)*)'`;
  const patterns = [new RegExp(`\\b(?:t|msg)\\(${lit}`, 'g'), new RegExp(`\\btn\\([^,]+,\\s*${lit},\\s*${lit}`, 'g')];
  for (const f of files(SRC)) {
    const code = readFileSync(f, 'utf8');
    for (const re of patterns) {
      for (const m of code.matchAll(re)) {
        for (const s of m.slice(1)) if (s != null) out.add(s.replace(/\\n/g, '\n').replace(/\\'/g, "'"));
      }
    }
  }
  return [...out];
}

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

test('every interface string has a Bulgarian translation with the same placeholders', () => {
  const keys = interfaceStrings();
  assert.ok(keys.length > 200, `found ${keys.length} strings`);
  const missing = keys.filter((k) => !(k in BG));
  assert.deepEqual(missing, [], `missing Bulgarian for:\n${missing.join('\n')}`);
  for (const k of keys) assert.deepEqual(placeholders(BG[k]), placeholders(k), `placeholders differ: ${k}`);
});

test('no unused Bulgarian entries', () => {
  const keys = new Set(interfaceStrings());
  const unused = Object.keys(BG).filter((k) => !keys.has(k));
  assert.deepEqual(unused, []);
});

test('every recipe has Bulgarian steps, one for each English step', () => {
  for (const r of RECIPES) assert.equal(STEPS_BG[r.id]?.length, r.steps.length, r.id);
});

test('Bulgarian formats money, amounts and counts', () => {
  setLang('bg');
  try {
    assert.equal(formatEuro(24.5), '24,50 €');
    assert.equal(formatAmount(1.5, 'kg'), '1,5 кг');
    assert.equal(formatAmount(0.3, 'kg'), '300 г');
    assert.equal(tn(1, '{n} item', '{n} items'), '1 продукт');
    assert.equal(tn(3, '{n} item', '{n} items'), '3 продукта');
    assert.equal(t('Weekly budget {amount}', { amount: formatEuro(60) }), 'Седмичен бюджет 60,00 €');
  } finally {
    setLang('en');
  }
  assert.equal(formatEuro(24.5), '€24.50');
});
