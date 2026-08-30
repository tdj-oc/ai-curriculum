const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');

test('npm enforces a seven-day release-age cooldown with a compatible client', () => {
  const npmrc = fs.readFileSync(path.join(root, '.npmrc'), 'utf8');
  const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

  assert.match(npmrc, /^min-release-age=7$/m);
  assert.match(npmrc, /^engine-strict=true$/m);
  assert.doesNotMatch(npmrc, /^min-release-age-exclude/m, 'the cooldown must cover every package');
  assert.equal(packageJson.engines.npm, '>=11.10.0');
});
