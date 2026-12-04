import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

// Compile synchronously only if dist/src/main.js does not yet exist.
if (!existsSync('dist/src/main.js')) {
  const initialBuild = spawnSync('pnpm', ['exec', 'tsc', '-p', 'tsconfig.build.json'], {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });

  if (initialBuild.status !== 0) {
    process.exit(initialBuild.status ?? 1);
  }
}

const tscWatch = spawn(
  'pnpm',
  ['exec', 'tsc', '-p', 'tsconfig.build.json', '--watch', '--preserveWatchOutput'],
  { stdio: 'inherit', shell: process.platform === 'win32' },
);

const nodeWatch = spawn('node', ['--watch', 'dist/src/main.js'], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
});

const shutdown = (signal) => {
  tscWatch.kill(signal);
  nodeWatch.kill(signal);
  process.exit(0);
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

nodeWatch.on('exit', (code) => {
  tscWatch.kill('SIGTERM');
  process.exit(code ?? 0);
});
