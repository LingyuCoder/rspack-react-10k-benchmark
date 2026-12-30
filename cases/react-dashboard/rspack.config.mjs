// @ts-check
import { defineConfig } from '@rspack/cli';
import { rspack } from '@rspack/core';
import * as reactRefreshPluginModule from '@rspack/plugin-react-refresh';
import { isProd, target } from '../../shared/constants.mjs';
import { resolveReactRefreshRspackPlugin } from '../../shared/resolve-react-refresh-plugin.mjs';
import sharedConfig from '../../shared/rspack.config.mjs';
import { ensureGenerated } from './generate.mjs';

// Also support running the case directly from a fresh checkout.
ensureGenerated();
const ReactRefreshRspackPlugin = resolveReactRefreshRspackPlugin(
  reactRefreshPluginModule,
);

export default defineConfig({
  ...sharedConfig,
  entry: './src/index.tsx',
  output: { publicPath: '/', clean: isProd },
  experiments: { ...sharedConfig.experiments, css: true },
  module: {
    ...sharedConfig.module,
    parser: { 'css/auto': { namedExports: false } },
    rules: [
      {
        test: /\.[jt]sx?$/,
        exclude: /node_modules/,
        use: {
          loader: 'builtin:swc-loader',
          options: {
            jsc: {
              target,
              parser: { syntax: 'typescript', tsx: true },
              transform: {
                react: {
                  runtime: 'automatic',
                  development: !isProd,
                  refresh: !isProd,
                },
              },
            },
          },
        },
      },
      { test: /\.svg$/, type: 'asset/resource' },
    ],
  },
  plugins: [
    new rspack.HtmlRspackPlugin({
      template: './index-template.html',
      minify: false,
    }),
    !isProd && new ReactRefreshRspackPlugin(),
  ],
  devServer: { historyApiFallback: true },
});
