import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const WASM_PATH = join(__dirname, '..', 'core', 'vm.wasm');

export const Status = { running: 0, finished: 1, failed: 2 };

const DISC_SIZE = 64 * 1024;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export class VM {
  exports = null;
  machine = 0;

  static async create() {
    let bytes;
    try {
      bytes = await readFile(WASM_PATH);
    } catch {
      throw new Error(`Could not find vm.wasm at ${WASM_PATH}.`);
    }

    const vm = new VM();
    const { instance } = await WebAssembly.instantiate(bytes, {
      env: {
        noka_host_print: (_m, ptr, len) => process.stdout.write(vm.#read(ptr, len)),
      },
    });

    vm.exports = instance.exports;
    vm.machine = vm.exports.noka_machine_new();
    if (!vm.machine) throw new Error('vm.wasm is out of memory');
    return vm;
  }

  #read(ptr, len) {
    return decoder.decode(new Uint8Array(this.exports.memory.buffer, ptr, len));
  }

  eval(source) {
    const { exports, machine } = this;
    const bytes = encoder.encode(source);
    if (bytes.length > DISC_SIZE) {
      throw new Error(`source too large: ${bytes.length} bytes > disc ${DISC_SIZE}`);
    }

    new Uint8Array(exports.memory.buffer, exports.noka_memory(machine), bytes.length).set(bytes);
    return exports.noka_eval(machine, bytes.length);
  }

  report() {
    const { exports, machine } = this;
    const raw = this.#read(exports.noka_report(machine), exports.noka_report_len(machine));
    const [reason, line, column, ...rest] = raw.split('\n');
    const where = Number(line) > 0 ? ` (line ${line}, col ${column})` : '';
    return `${reason} error${where}: ${rest.join('\n')}`;
  }

  reset() {
    this.exports.noka_reset(this.machine);
  }
}
