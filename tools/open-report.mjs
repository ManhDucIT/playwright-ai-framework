import console from 'node:console';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const report = path.resolve('reports/index.html');
if (!existsSync(report)) {
  console.error('No reports/index.html found. Run an application test first.');
  process.exitCode = 1;
} else {
  const command = { darwin: 'open', win32: 'explorer.exe' }[process.platform] ?? 'xdg-open';
  const viewer = spawn(command, [report], { stdio: 'ignore' });
  viewer.on('error', (error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
