import { appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const DEFAULT_LIMIT = 3;
const WORKFLOW_FILE = 'opencode.yml';
const PER_PAGE = 100;

const parsePositiveInteger = (value, name) => {
  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new Error(`${name} must be a positive integer, received: ${String(value)}`);
  }

  return parsed;
};

export const countAttempts = ({
  runs,
  runName,
  currentRunId,
  currentRunAttempt,
  limit = DEFAULT_LIMIT,
}) => {
  const normalizedLimit = parsePositiveInteger(limit, 'limit');
  const currentAttempt = parsePositiveInteger(currentRunAttempt, 'currentRunAttempt');
  const currentId = String(currentRunId);

  let used = currentAttempt;

  for (const run of runs) {
    if (String(run.id) === currentId || run.name !== runName) {
      continue;
    }

    used += parsePositiveInteger(run.run_attempt, `run ${String(run.id)} run_attempt`);
  }

  return {
    allowed: used <= normalizedLimit,
    limited: used > normalizedLimit,
    used,
    limit: normalizedLimit,
  };
};

export const listWorkflowRuns = async ({ repository, token, fetchImpl = fetch }) => {
  const runs = [];

  for (let page = 1; ; page += 1) {
    const response = await fetchImpl(
      `https://api.github.com/repos/${repository}/actions/workflows/${WORKFLOW_FILE}/runs?per_page=${PER_PAGE}&page=${page}`,
      {
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${token}`,
          'User-Agent': 'opencode-budget',
          'X-GitHub-Api-Version': '2022-11-28',
        },
      },
    );

    if (!response.ok) {
      throw new Error(`GitHub API returned ${response.status} while listing workflow runs`);
    }

    const body = await response.json();
    const pageRuns = Array.isArray(body.workflow_runs) ? body.workflow_runs : [];

    runs.push(
      ...pageRuns.map((run) => ({
        id: run.id,
        name: run.name,
        run_attempt: run.run_attempt,
      })),
    );

    if (pageRuns.length < PER_PAGE) {
      break;
    }
  }

  return runs;
};

export const runBudget = async ({ env = process.env, fetchImpl = fetch } = {}) => {
  const outputPath = env.GITHUB_OUTPUT;

  const writeOutputs = (values) => {
    if (!outputPath) {
      return;
    }

    appendFileSync(
      outputPath,
      Object.entries(values)
        .map(([key, value]) => `${key}=${value}`)
        .join('\n') + '\n',
    );
  };

  if (env.IS_PR !== 'true') {
    const unbudgeted = { allowed: true, limited: false, used: '', limit: '' };
    writeOutputs(unbudgeted);

    return unbudgeted;
  }

  const repository = env.GITHUB_REPOSITORY;
  const token = env.GITHUB_TOKEN;
  const prNumber = parsePositiveInteger(env.PR_NUMBER, 'PR_NUMBER');
  const limit = parsePositiveInteger(env.BUDGET_LIMIT || DEFAULT_LIMIT, 'BUDGET_LIMIT');
  const runName = `opencode PR #${prNumber} request`;
  const runs = await listWorkflowRuns({ repository, token, fetchImpl });
  const result = countAttempts({
    runs,
    runName,
    currentRunId: env.GITHUB_RUN_ID,
    currentRunAttempt: env.GITHUB_RUN_ATTEMPT,
    limit,
  });
  const outputs = {
    allowed: result.allowed,
    limited: result.limited,
    used: result.used,
    limit: result.limit,
  };

  writeOutputs(outputs);

  return outputs;
};

const isMainModule = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];

if (isMainModule) {
  runBudget().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
