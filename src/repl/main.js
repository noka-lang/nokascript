import { readFile } from 'node:fs/promises';
import readline from 'node:readline';

import { bootScreen } from './boot.js';
import { VM, Status } from './vm.js';


export async function repl() {
  await bootScreen();
  const vm = await VM.create();

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  for (; ;) {
    let line = await new Promise(resolve => {
      rl.once('close', () => resolve(null));
      rl.question('> ', resolve);
    });

    if (line === null) {
      process.stdout.write('\n');
      break;
    }

    if (!line.trim()) continue;

    try {
      const status = vm.eval(line);
      if (status === Status.failed) {
        console.error(vm.report());
        vm.reset();
        console.error('(machine reset, earlier names are gone)');
      } else if (status === Status.running) {
        console.error('(declares tick or draw, which the REPL does not run yet)');
      }
    } catch (err) {
      console.error(err.message);
    }
  }

  rl.close();
}

export async function runFile(path) {
  const source = await readFile(path, 'utf8');
  const vm = await VM.create();

  const status = vm.eval(source);
  if (status === Status.failed) {
    console.error(vm.report());
    process.exitCode = 70;
  } else if (status === Status.running) {
    console.error('(declares tick or draw, which the CLI does not run yet)');
  }
}
