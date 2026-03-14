import { config as loadEnv } from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

async function globalSetup() {
  const envTestPath = path.resolve(process.cwd(), '.env.test');
  if (fs.existsSync(envTestPath)) {
    loadEnv({ path: envTestPath, override: true });
  } else {
    const envPath = path.resolve(process.cwd(), '.env');
    if (fs.existsSync(envPath)) {
      loadEnv({ path: envPath });
    }
  }

  if (process.env.TEST_DATABASE_URL) {
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  }

  await runReset();
}

function runReset() {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(process.execPath, ['scripts/reset-test-db.js'], {
      stdio: 'inherit',
      env: process.env,
      shell: process.platform === 'win32',
    });
    child.on('exit', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`reset-test-db exited with code ${code}`));
      }
    });
  });
}

export default globalSetup;
