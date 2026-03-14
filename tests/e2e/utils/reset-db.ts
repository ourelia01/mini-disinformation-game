import { spawn } from 'node:child_process';

export function resetDatabase() {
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
