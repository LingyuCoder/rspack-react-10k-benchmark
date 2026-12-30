import assert from 'node:assert/strict';
import test from 'node:test';
import { getBenchmarkCase } from './constants.mjs';

test('each case has its own reports and the default paths remain unchanged', () => {
  assert.equal(getBenchmarkCase().name, 'react-10k');
  assert.equal(getBenchmarkCase().artifactsDir, 'artifacts');
  assert.equal(
    getBenchmarkCase('react-dashboard').artifactsDir,
    'artifacts/react-dashboard',
  );
});

test('rejects unknown cases before running the version matrix', () => {
  assert.throws(() => getBenchmarkCase('../other'), /Unknown benchmark case/);
});
