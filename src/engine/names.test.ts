/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { tidyName as tidy } from './names';

/** Spaces for reading the tests; the real output keeps a number and its unit together. */
const tidyName = (s: string) => tidy(s).replace(/\u00A0/g, ' ');

test('shouted names become sentence case; Latin brand words stay as written', () => {
  assert.equal(tidyName('КИСЕЛО МЛЯКО ВЕРЕЯ 2.9% 400ГР'), 'Кисело мляко верея 2.9% 400 г');
  assert.equal(tidyName('ЯЙЦА M6 ПОДОВО ОТГЛЕЖДАНЕ'), 'Яйца M6 подово отглеждане');
});

test('a pack size at the start moves to the end', () => {
  assert.equal(tidyName('500ГР МЛЯНО КАФЕ GOLD TIRA'), 'Мляно кафе GOLD TIRA, 500 г');
  assert.equal(tidyName('1Л ЗЛАТНО ДОБРУДЖАНСКО ОЛИО'), 'Златно добруджанско олио, 1 л');
});

test('names already in normal case keep their case; units get a space', () => {
  assert.equal(tidyName('Верея Кисело мляко 2% 400 гр'), 'Верея Кисело мляко 2% 400 г');
  assert.equal(tidyName('Банани на кг'), 'Банани на кг');
  assert.equal(tidyName('Lacmi шоколад млечен 90г'), 'Lacmi шоколад млечен 90 г');
  assert.equal(tidyName('ПРЯСНО МЛЯКО 3% 1Л  БУТИЛКА'), 'Прясно мляко 3% бутилка, 1 л');
});

test('a number stays with its unit; a size in the middle moves to the end', () => {
  assert.equal(tidy('500ГР МЛЯНО КАФЕ'), 'Мляно кафе, 500\u00A0г');
  assert.equal(tidyName('БЕЛЛА 120Г СЕЛСКА ВИТА Б-ЦА СИРЕНЕ 40БР'), 'Белла селска вита б-ца сирене 40 бр., 120 г');
  assert.equal(tidyName('Банани на кг'), 'Банани на кг');
});

test('a bare unit at the end reads as the price basis', () => {
  assert.equal(tidyName('ЗЕЛЕ БЯЛО КГ'), 'Зеле бяло на кг');
  assert.equal(tidyName('Банани на кг'), 'Банани на кг');
  assert.equal(tidyName('Лимони кг'), 'Лимони на кг');
});

test('a multipack keeps its count with its size', () => {
  assert.equal(tidyName('ВОДА ДЕВИН 6 X 1.5 Л ОПАКОВКА'), 'Вода девин опаковка, 6 × 1.5 л');
});
