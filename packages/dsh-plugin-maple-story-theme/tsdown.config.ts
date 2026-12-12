import { defineConfig } from 'tsdown'

export default defineConfig([
  {
    entry: ['src/index.ts'],
    format: 'esm',
    platform: 'node',
    target: 'node22',
    outDir: 'dist',
    clean: true,
    fixedExtension: false,
    dts: true,
    sourcemap: true,
  },
  {
    entry: ['client.js'],
    platform: 'browser',
    target: 'es2022',
    format: 'iife',
    outDir: 'dist',
    clean: false,
    fixedExtension: false,
    dts: false,
    sourcemap: true,
  },
])
