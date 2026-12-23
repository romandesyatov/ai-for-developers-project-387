import assert from 'node:assert/strict';
import { test } from 'node:test';

import { countAttempts } from './opencode-budget.mjs';

const runName = 'opencode PR #37 request';

test('allows the first attempt of a pull request', () => {
  const result = countAttempts({
    runs: [],
    runName,
    currentRunId: 1001,
    currentRunAttempt: 1,
  });

  assert.deepEqual(result, { allowed: true, limited: false, used: 1, limit: 3 });
});

test('ignores issue runs, other pull requests and ignored comments', () => {
  const result = countAttempts({
    runs: [
      { id: 1, name: 'opencode issue #37 request', run_attempt: 3 },
      { id: 2, name: 'opencode PR #370 request', run_attempt: 3 },
      { id: 3, name: 'opencode PR #37 ignored', run_attempt: 3 },
      { id: 4, name: 'some other workflow', run_attempt: 1 },
    ],
    runName,
    currentRunId: 1001,
    currentRunAttempt: 1,
  });

  assert.deepEqual(result, { allowed: true, limited: false, used: 1, limit: 3 });
});

test('counts cancelled and timed-out attempts from run history', () => {
  const result = countAttempts({
    runs: [
      { id: 10, name: runName, run_attempt: 1, conclusion: 'cancelled' },
      { id: 11, name: runName, run_attempt: 1, conclusion: 'timed_out' },
    ],
    runName,
    currentRunId: 1001,
    currentRunAttempt: 1,
  });

  assert.deepEqual(result, { allowed: true, limited: false, used: 3, limit: 3 });
});

test('counts each run attempt, including an earlier failed attempt of a re-run', () => {
  const result = countAttempts({
    runs: [
      { id: 10, name: runName, run_attempt: 1 },
      { id: 11, name: runName, run_attempt: 2 },
    ],
    runName,
    currentRunId: 1001,
    currentRunAttempt: 1,
  });

  assert.deepEqual(result, { allowed: false, limited: true, used: 4, limit: 3 });
});

test('uses the current run attempt instead of its possibly stale entry in history', () => {
  const result = countAttempts({
    runs: [
      { id: 10, name: runName, run_attempt: 1 },
      { id: 1001, name: runName, run_attempt: 1 },
    ],
    runName,
    currentRunId: '1001',
    currentRunAttempt: 2,
  });

  assert.deepEqual(result, { allowed: true, limited: false, used: 3, limit: 3 });
});

test('allows the third attempt and rejects the fourth', () => {
  const third = countAttempts({
    runs: [
      { id: 10, name: runName, run_attempt: 1 },
      { id: 11, name: runName, run_attempt: 1 },
    ],
    runName,
    currentRunId: 12,
    currentRunAttempt: 1,
  });
  const fourth = countAttempts({
    runs: [
      { id: 10, name: runName, run_attempt: 1 },
      { id: 11, name: runName, run_attempt: 1 },
      { id: 12, name: runName, run_attempt: 1 },
    ],
    runName,
    currentRunId: 13,
    currentRunAttempt: 1,
  });

  assert.equal(third.allowed, true);
  assert.equal(third.used, 3);
  assert.equal(fourth.allowed, false);
  assert.equal(fourth.limited, true);
  assert.equal(fourth.used, 4);
});

test('fails closed on an invalid run attempt', () => {
  assert.throws(
    () =>
      countAttempts({
        runs: [{ id: 10, name: runName, run_attempt: 0 }],
        runName,
        currentRunId: 1001,
        currentRunAttempt: 1,
      }),
    /run 10 run_attempt must be a positive integer/,
  );
});
