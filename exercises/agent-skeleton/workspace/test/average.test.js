const test = require('node:test');
const assert = require('node:assert/strict');
const { average } = require('../src/average.js');

test('average of 2, 4 and 6 is 4', () => {
  assert.equal(average([2, 4, 6]), 4);
});
