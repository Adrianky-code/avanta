/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { tidyName } from './names';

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
  assert.equal(tidyName('ПРЯСНО МЛЯКО 3% 1Л  БУТИЛКА'), 'Прясно мляко 3% 1 л бутилка');
});
