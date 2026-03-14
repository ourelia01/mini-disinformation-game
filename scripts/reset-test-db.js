#!/usr/bin/env node
/* eslint-disable no-console */
const { spawn } = require('node:child_process');

const databaseUrl = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;

if (!databaseUrl) {
  console.error('TEST_DATABASE_URL or DATABASE_URL must be set before resetting the test database.');
  process.exit(1);
}

const baseEnv = {
  ...process.env,
  DATABASE_URL: databaseUrl,
};

async function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: 'inherit',
      env: baseEnv,
      shell: process.platform === 'win32',
    });
    child.on('exit', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`${command} ${args.join(' ')} exited with code ${code}`));
      }
    });
  });
}

async function main() {
  await run('npx', ['prisma', 'migrate', 'reset', '--force', '--skip-generate', '--skip-seed']);
  await run('npm', ['run', 'seed']);
  console.log('Test database reset complete.');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
