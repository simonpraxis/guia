// Fremde Skills, die Guia mitbringt: Oberfläche (frontend-design, Anthropic) und Backend mit Supabase
// (supabase, supabase-postgres-best-practices). Sie müssen mit Lizenz im Plugin liegen, und der Bau-Ablauf
// muss auf sie verweisen, sonst lädt sie niemand gezielt.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const SKILLS = resolve(import.meta.dirname, '../plugins/guia/skills');
const BAUEN = readFileSync(join(SKILLS, 'start/phasen/4-bauen.md'), 'utf8');

const FREMDE = [
  { name: 'frontend-design', lizenz: /Apache License/ },
  { name: 'supabase', lizenz: /MIT License/ },
  { name: 'supabase-postgres-best-practices', lizenz: /MIT License/ },
];

for (const { name, lizenz } of FREMDE) {
  test(`Skill ${name} liegt mit Lizenz und Herkunft im Plugin`, () => {
    const skill = join(SKILLS, name, 'SKILL.md');
    assert.ok(existsSync(skill), `${skill} fehlt`);
    assert.match(readFileSync(skill, 'utf8'), new RegExp(`^---\\nname: ${name}\\n`));
    assert.match(readFileSync(join(SKILLS, name, 'LICENSE.txt'), 'utf8'), lizenz);
    assert.match(readFileSync(join(SKILLS, name, 'HERKUNFT.md'), 'utf8'), /https:\/\/github\.com\//);
  });

  test(`der Bau-Ablauf verweist auf guia:${name}`, () => {
    assert.ok(BAUEN.includes(`guia:${name}`));
  });
}

test('der Bau-Ablauf verlangt bei fremden Daten einen Test gegen fremden Zugriff', () => {
  assert.match(BAUEN, /Daten eines anderen/);
});
