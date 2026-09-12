const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');

test('pnpm enforces a fail-closed seven-day release-age cooldown', () => {
  const workspace = fs.readFileSync(path.join(root, 'pnpm-workspace.yaml'), 'utf8');
  const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

  assert.match(workspace, /^minimumReleaseAge: 10080$/m);
  assert.match(workspace, /^minimumReleaseAgeStrict: true$/m);
  assert.match(workspace, /^minimumReleaseAgeIgnoreMissingTime: false$/m);
  assert.match(workspace, /^trustLockfile: false$/m);
  assert.match(workspace, /^blockExoticSubdeps: true$/m);
  assert.doesNotMatch(workspace, /^minimumReleaseAgeExclude:/m, 'the cooldown must cover every package');
  assert.equal(packageJson.packageManager, 'pnpm@11.22.0');
  assert.equal(packageJson.engines.node, '>=22');
  assert.equal(packageJson.engines.pnpm, '>=11.22.0 <12');
  assert.equal(packageJson.scripts.dev, 'python3 -m http.server 4173 --bind 127.0.0.1', 'the teaching server must default to loopback');
  assert.equal(fs.existsSync(path.join(root, 'pnpm-lock.yaml')), true, 'pnpm lockfile must be committed');
  assert.doesNotMatch(packageJson.scripts.check, /\bnpm\b/);
  assert.match(packageJson.scripts.check, /check-syntax\.mjs/);
  assert.equal(fs.existsSync(path.join(root, '.npmrc')), false, 'legacy npm policy must be removed');
});
