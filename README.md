# Rspack React Benchmarks

Compare Rspack 1.0.0, 1.7.11, 2.0.0, 2.1.0-rc.0, latest, and latest with `@rspack-canary/core` on two React applications.

- `react-10k` is the default case for local commands.
- `react-dashboard` has 60 lazy routes and 24,122 generated TypeScript and TSX modules. The benchmark generates them before timing and reuses them across runs. It waits for the overview and its Insights data to render before measuring HMR on `Shell.tsx` and the overview's `Metric.tsx`.

The Dashboard sources, generator, and application dependencies come from [rolldown/benchmarks at 6f4d345](https://github.com/rolldown/benchmarks/tree/6f4d3459936e4b594a3bb19094fa6cb8b3b15e4a/apps/react-dashboard), originally from [rstackjs/build-tools-performance at 3515e73](https://github.com/rstackjs/build-tools-performance/tree/3515e73a9077baa13573f085d187ac533f43e4c4/cases/react-dashboard) ([MIT](cases/react-dashboard/LICENSE)). Both cases use this repository's shared Rspack version and cache settings.

## Reports

The [Benchmark workflow](.github/workflows/benchmark.yml) runs the cases in separate jobs on Ubuntu. Each job publishes its own Markdown summary and downloadable report with the same two tables.

| Scenario | Metrics | Versions |
| --- | --- | --- |
| Memory cache | Build without cache, HMR, output size | All |
| Persistent cache | Build without cache, build with persistent cache, output size | All except 1.0.0 |

| Case | Local output | GitHub Actions artifact |
| --- | --- | --- |
| `react-10k` | `artifacts/` | `rspack-react-10k-benchmark-report` |
| `react-dashboard` | `artifacts/react-dashboard/` | `rspack-react-dashboard-benchmark-report` |

Each output includes `report.md`, `report.json`, `run-samples.json`, `run-meta.json`, and the raw log for each sample.

## Local usage

Use Node.js 24.14.1 or newer and the pnpm version pinned in `package.json`.

```bash
corepack enable
pnpm install
npx puppeteer browsers install chrome
```

Run a version matrix and generate its report. Use a clean checkout for each run because switching Rspack versions modifies the workspace manifests and lockfile. Run one case at a time per checkout.

```bash
pnpm run ci
CASE=react-dashboard pnpm run ci
```

To run the benchmark and report steps separately, use the same `CASE` value for both. Omit `SCENARIOS` to include both cache scenarios.

```bash
CASE=react-dashboard SCENARIOS=persistent-cache pnpm benchmark:versions
CASE=react-dashboard pnpm report
```

Each version defaults to one sample (`RUNS=1`) with two warmup runs (`WARMUP_TIMES=2`) and ten measured runs (`RUN_TIMES=10`). For a quick check of the full matrix, use the following command.

```bash
CASE=react-dashboard WARMUP_TIMES=0 RUN_TIMES=1 pnpm run ci
```

To restore missing or edited generated files, run `node cases/react-dashboard/generate.mjs --force`.

## Version compatibility

- Rspack 1.0.0 uses a `webpack-dev-server@5.0.4` override.
- The canary scenario overrides `@rspack/core` with `npm:@rspack-canary/core@latest`.
