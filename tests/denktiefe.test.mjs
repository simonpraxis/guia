import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const kopf = (name) => readFileSync(join(import.meta.dirname, '../plugins/guia/agents', `${name}.md`), 'utf8').split('---')[1];

// Gründlich, wo abgewogen wird; weniger, wo es eine richtige Antwort gibt oder Ideen gesammelt werden.
test('jeder Helfer hat eine feste Denktiefe: Prüfer gründlich, Scout und Ideengeber mittel', () => {
  assert.match(kopf('pruefer'), /^effort: high$/m);
  assert.match(kopf('loesungs-scout'), /^effort: medium$/m);
  assert.match(kopf('ideengeber'), /^effort: medium$/m);
});
