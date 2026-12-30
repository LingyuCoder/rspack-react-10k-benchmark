const benchmarkCases = [
  { name: 'react-10k', title: 'React-10k', artifactsDir: 'artifacts' },
  {
    name: 'react-dashboard',
    title: 'React Dashboard',
    artifactsDir: 'artifacts/react-dashboard',
  },
];

export function getBenchmarkCase(name = 'react-10k') {
  const selected = benchmarkCases.find((item) => item.name === name);
  if (!selected) {
    throw new Error(`Unknown benchmark case "${name}"`);
  }
  return selected;
}

export const { name: caseName, artifactsDir } = getBenchmarkCase(process.env.CASE);
export const target = 'es2022';
export const targetBrowser = `Chrome >= 93`;
export const isProd = process.env.NODE_ENV === 'production';
export const rspackCacheMode = process.env.RSPACK_CACHE_MODE ?? 'default';
