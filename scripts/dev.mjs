import { spawn } from 'node:child_process';
import path from 'node:path';

const rawArgs = process.argv.slice(2);
const nextArgs = ['dev'];
let hasPort = false;
let hasHost = false;

for (let i = 0; i < rawArgs.length; i += 1) {
  const arg = rawArgs[i];
  if (arg === '--host') {
    const val = rawArgs[i + 1];
    if (val && !val.startsWith('-')) {
      nextArgs.push('-H', val);
      i += 1;
    } else {
      nextArgs.push('-H', '0.0.0.0');
    }
    hasHost = true;
  } else if (arg.startsWith('--host=')) {
    nextArgs.push('-H', arg.slice('--host='.length) || '0.0.0.0');
    hasHost = true;
  } else if (arg === '--port' || arg === '-p') {
    const val = rawArgs[i + 1];
    if (val && !val.startsWith('-')) {
      nextArgs.push('-p', val);
      i += 1;
      hasPort = true;
    }
  } else if (arg.startsWith('--port=')) {
    nextArgs.push('-p', arg.slice('--port='.length) || '3000');
    hasPort = true;
  } else {
    nextArgs.push(arg);
  }
}

if (!hasPort) nextArgs.push('-p', process.env.PORT || '3000');
if (!hasHost) nextArgs.push('-H', '0.0.0.0');

const nextBin = path.resolve('node_modules/.bin/next');
const child = spawn(nextBin, nextArgs, {
  stdio: 'inherit',
  env: {
    ...process.env,
    PORT: '3000',
  },
});

const forwardSignal = (signal) => {
  if (!child.killed) {
    child.kill(signal);
  }
};

process.on('SIGINT', () => forwardSignal('SIGINT'));
process.on('SIGTERM', () => forwardSignal('SIGTERM'));

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
