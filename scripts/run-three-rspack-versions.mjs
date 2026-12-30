import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { artifactsDir, caseName } from '../shared/constants.mjs';
import {
  VERSION_MATRIX,
  getSelectedScenarios,
  getVersionsForScenario,
} from './version-config.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const CASE_DIR = path.join(ROOT, 'cases', caseName);
const ARTIFACTS_DIR = path.join(ROOT, artifactsDir);
const RUN_META_JSON = path.join(ARTIFACTS_DIR, 'run-meta.json');
const SHELL = process.env.SHELL || '/bin/bash';
export const DEFAULT_SAMPLES_PER_VERSION = 1;
export const DEFAULT_BENCHMARK_RUN_TIMES = 10;
export const DEFAULT_BENCHMARK_WARMUP_TIMES = 2;

export function createDevDependencySetArgs(dependencies) {
  return Object.entries(dependencies)
    .map(([name, depVersion]) => `"devDependencies.${name}=${depVersion}"`)
    .join(' ');
}

export function createSetVersionInstallCommand(dependencies) {
  return `corepack pnpm pkg set ${createDevDependencySetArgs(dependencies)}`;
}

export function createInstallCommand() {
  return 'corepack pnpm install --no-frozen-lockfile';
}

export function createVersionDisplayLabel(version, rspackVersion) {
  if (!rspackVersion) {
    return version.label;
  }

  if (version.key === 'latest') {
    return `Rspack latest (${rspackVersion})`;
  }

  if (version.key === 'latest-canary') {
    return `Rspack latest (@rspack-canary/core ${rspackVersion})`;
  }

  return version.label;
}

function runShell(command, cwd = ROOT) {
  return execFileSync(SHELL, ['-lc', command], {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function extractTable(text, marker) {
  if (!text.includes(marker)) {
    return null;
  }
  const section = text.slice(text.indexOf(marker));
  const lines = section
    .split('\n')
    .filter((item) => item.startsWith('|'));
  if (lines.length < 3) {
    throw new Error(`Unable to find markdown table in ${marker}`);
  }
  const header = lines[0]
    .split('|')
    .slice(1, -1)
    .map((cell) => cell.trim());
  return { header, lines };
}

function extractRow(text, toolName, marker) {
  const { header, lines } = extractTable(text, marker);
  const matchedLine = lines
    .slice(2)
    .find((item) => item.startsWith('|') && item.includes(toolName));
  if (!matchedLine) {
    throw new Error(`Unable to find ${toolName} row in ${marker}`);
  }
  const row = matchedLine
    .split('|')
    .slice(1, -1)
    .map((cell) => cell.trim());
  return { header, row };
}

export function parseRunMetrics(stdout, toolName) {
  const devTable = extractTable(stdout, 'Development metrics:');
  const devEntry = devTable ? extractRow(stdout, toolName, 'Development metrics:') : null;
  const { header: buildHeader, row: buildRow } = extractRow(
    stdout,
    toolName,
    'Build metrics:',
  );
  const dev = devEntry
    ? Object.fromEntries(
        devEntry.header.map((title, index) => [title, devEntry.row[index]]),
      )
    : {};
  const build = Object.fromEntries(
    buildHeader.map((title, index) => [title, buildRow[index]]),
  );
  const rspackVersion = /^Rspack CLI\s+(.+)$/.exec(build.Name)?.[1];
  return {
    rspack_version: rspackVersion,
    build_ms: Number.parseInt(build['Build (no cache)'], 10),
    build_with_cache_ms: build['Build (with cache)']
      ? Number.parseInt(build['Build (with cache)'], 10)
      : undefined,
    startup_with_cache_ms: dev['Startup (with cache)']
      ? Number.parseInt(dev['Startup (with cache)'], 10)
      : undefined,
    hmr_ms: dev.HMR ? Number.parseInt(dev.HMR, 10) : undefined,
    output_size_kb: Number.parseFloat(build['Output size']),
  };
}

function setVersion(version) {
  if (version.webpackDevServerOverride) {
    runShell(
      `npx -y -p node@24.14.1 -c 'corepack pnpm pkg set "pnpm.overrides.webpack-dev-server=${version.webpackDevServerOverride}"'`,
    );
  } else {
    runShell(
      `npx -y -p node@24.14.1 -c 'corepack pnpm pkg delete "pnpm.overrides.webpack-dev-server" || true'`,
    );
  }

  if (version.overrides?.['@rspack/core']) {
    runShell(
      `npx -y -p node@24.14.1 -c 'corepack pnpm pkg set "pnpm.overrides.@rspack/core=${version.overrides['@rspack/core']}"'`,
    );
  } else {
    runShell(
      `npx -y -p node@24.14.1 -c 'corepack pnpm pkg delete "pnpm.overrides.@rspack/core" || true'`,
    );
  }

  if (version.peerDependencyAllowAny?.length) {
    const allowAny = version.peerDependencyAllowAny
      .map((item, index) => `"pnpm.peerDependencyRules.allowAny[${index}]=${item}"`)
      .join(' ');
    runShell(`npx -y -p node@24.14.1 -c 'corepack pnpm pkg set ${allowAny}'`);
  } else {
    runShell(
      `npx -y -p node@24.14.1 -c 'corepack pnpm pkg delete "pnpm.peerDependencyRules.allowAny" || true'`,
    );
  }

  runShell(`npx -y -p node@24.14.1 -c '${createSetVersionInstallCommand(version.root)}'`);
  runShell(`npx -y -p node@24.14.1 -c '${createSetVersionInstallCommand(version.case)}'`, CASE_DIR);
  runShell(`npx -y -p node@24.14.1 -c '${createInstallCommand()}'`);
}

function writeRunMeta(scenarios, versionLabels, sampleCount, benchmarkRunTimes, benchmarkWarmupTimes) {
  writeFileSync(
    RUN_META_JSON,
    JSON.stringify(
      {
        case: caseName,
        samples_per_version: sampleCount,
        benchmark_run_times: benchmarkRunTimes,
        benchmark_warmup_times: benchmarkWarmupTimes,
        versions: VERSION_MATRIX.map((version) => versionLabels.get(version.key) ?? version.label),
        scenarios: scenarios.map((scenario) => ({
          key: scenario.key,
          label: scenario.label,
          cache_mode: scenario.cacheMode,
          measure_dev: scenario.measureDev,
          measure_hmr: scenario.measureHmr,
          measure_build_with_cache: scenario.measureBuildWithCache,
          versions: getVersionsForScenario(scenario).map(
            (version) => versionLabels.get(version.key) ?? version.label,
          ),
        })),
      },
      null,
      2,
    ) + '\n',
  );
}

function main() {
  mkdirSync(ARTIFACTS_DIR, { recursive: true });
  const sampleCount = Number.parseInt(
    process.env.RUNS ?? String(DEFAULT_SAMPLES_PER_VERSION),
    10,
  );
  const benchmarkRunTimes = Number.parseInt(
    process.env.RUN_TIMES ?? String(DEFAULT_BENCHMARK_RUN_TIMES),
    10,
  );
  const benchmarkWarmupTimes = Number.parseInt(
    process.env.WARMUP_TIMES ?? String(DEFAULT_BENCHMARK_WARMUP_TIMES),
    10,
  );
  const results = [];
  const scenarios = getSelectedScenarios();
  const versionLabels = new Map(VERSION_MATRIX.map((version) => [version.key, version.label]));

  writeRunMeta(scenarios, versionLabels, sampleCount, benchmarkRunTimes, benchmarkWarmupTimes);

  for (const scenario of scenarios) {
    console.log(`\n=== ${scenario.label} ===`);

    for (const version of getVersionsForScenario(scenario)) {
      console.log(`\n=== ${scenario.label} / ${version.label} ===`);
      setVersion(version);

      for (let run = 1; run <= sampleCount; run += 1) {
        console.log(`Running ${version.label} sample ${run}/${sampleCount}`);
        const stdout = runShell(
          `npx -y -p node@24.14.1 -c 'CASE=${caseName} TOOLS=rspack RSPACK_CACHE_MODE=${scenario.cacheMode} BENCHMARK_DEV=${scenario.measureDev ? '1' : '0'} BENCHMARK_HMR=${scenario.measureHmr ? '1' : '0'} BENCHMARK_BUILD_WITH_CACHE=${scenario.measureBuildWithCache ? '1' : '0'} RUN_TIMES=${benchmarkRunTimes} WARMUP_TIMES=${benchmarkWarmupTimes} corepack pnpm benchmark'`,
        );
        const metrics = parseRunMetrics(stdout, version.toolName);
        const displayLabel = createVersionDisplayLabel(version, metrics.rspack_version);
        versionLabels.set(version.key, displayLabel);
        writeFileSync(
          path.join(ARTIFACTS_DIR, `${scenario.key}-${version.key}-run-${run}.txt`),
          stdout,
        );
        results.push({
          scenario_key: scenario.key,
          scenario_label: scenario.label,
          version: displayLabel,
          run,
          ...metrics,
        });
        writeRunMeta(scenarios, versionLabels, sampleCount, benchmarkRunTimes, benchmarkWarmupTimes);
        writeFileSync(
          path.join(ARTIFACTS_DIR, 'run-samples.json'),
          JSON.stringify(results, null, 2) + '\n',
        );
      }
    }
  }
}

if (import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  main();
}
