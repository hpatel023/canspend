import { spawn } from 'node:child_process';

/** Runs every check at the same time and fails if any of them fails. */
const checks = ['typecheck:packages', 'typecheck:web', 'lint', 'test', 'validate:data'];

const run = (name: string): Promise<boolean> =>
  new Promise((resolve) => {
    const started = performance.now();
    let output = '';
    const child = spawn('npm', ['run', '--silent', name]);
    const collect = (chunk: Buffer): void => {
      output += chunk.toString();
    };
    child.stdout.on('data', collect);
    child.stderr.on('data', collect);
    child.on('error', (error) => {
      console.error(`FAIL ${name}: ${error.message}`);
      resolve(false);
    });
    child.on('close', (code) => {
      const seconds = ((performance.now() - started) / 1000).toFixed(1);
      console.log(`${code === 0 ? 'PASS' : 'FAIL'} ${name} (${seconds}s)\n${output.trim()}\n`);
      resolve(code === 0);
    });
  });

const results = await Promise.all(checks.map(run));
if (results.includes(false)) process.exitCode = 1;
