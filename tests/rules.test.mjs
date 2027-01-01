import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('firestore.rules covers every blueprint collection with single-owner verified email checks and no wildcard allow-all', async () => {
  const rules = await readFile(new URL('../firestore.rules', import.meta.url), 'utf8');
  const blueprint = JSON.parse(await readFile(new URL('../firebase-blueprint.json', import.meta.url), 'utf8'));

  assert.equal((rules.match(/rules_version\s*=\s*'2';/g) || []).length, 1, 'single rules_version header');
  assert.match(rules, /request\.auth\.token\.email_verified\s*==\s*true/);
  assert.match(rules, /request\.auth\.token\.email\s*==\s*'hsh3167@gmail\.com'/);
  assert.doesNotMatch(rules, /allow\s+(read,\s*write|write)\s*:\s*if\s+true/);
  assert.doesNotMatch(rules, /match\s+\/\{document=\*\*\}/);

  for (const path of Object.keys(blueprint.firestore)) {
    const col = path.split('/')[1];
    assert.match(rules, new RegExp(`match\\s+\\/${col}\\/\\{`), `missing match block for ${col}`);
  }
  assert.match(rules, /match\s+\/asset_imports\/\{importId\}[\s\S]*?allow\s+update:\s*if\s+false;/);
});
