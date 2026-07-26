import { access } from 'node:fs/promises';
import { constants } from 'node:fs';
import { spawn } from 'node:child_process';

const officialMacPodman = '/opt/podman/bin/podman';
let podman = 'podman';

if (process.platform === 'darwin') {
  try {
    await access(officialMacPodman, constants.X_OK);
    podman = officialMacPodman;
  } catch {
    // Fall back to PATH for Homebrew installations and non-standard layouts.
  }
}

const child = spawn(
  podman,
  ['compose', '-f', 'compose.dawki.yml', ...process.argv.slice(2)],
  { stdio: 'inherit' },
);

child.on('error', (error) => {
  console.error(`Unable to execute ${podman}: ${error.message}`);
  process.exitCode = 1;
});

child.on('exit', (code, signal) => {
  if (signal) {
    console.error(`Podman Compose terminated by ${signal}.`);
    process.exitCode = 1;
    return;
  }
  process.exitCode = code ?? 1;
});
