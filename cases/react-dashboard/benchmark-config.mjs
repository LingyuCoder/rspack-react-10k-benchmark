import { ensureGenerated } from './generate.mjs';

// Generate the workload before the benchmark starts any timed processes.
ensureGenerated();

export const config = {
  supportedTools: ['rspack'],
  rootFile: 'app/Shell.tsx',
  leafFile: 'generated/overview/summary/Metric.tsx',
  readySelector: '[data-benchmark-ready="true"] [data-insights-ready="true"]',
};
