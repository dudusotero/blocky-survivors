// Entry of `pnpm balance` (specs/008-balance-lab/contracts/lab-cli.md). Loads the lab's TypeScript
// through Vite's runnerImport, spreads the (hero, seed) jobs over worker threads and prints the
// report on stdout. Results are put back in job order, so the thread count never changes the report.
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { runnerImport } from 'vite';

/** Loads a lab TypeScript module in Node, without the project's Vite config. */
async function load(name) {
  const path = fileURLToPath(new URL(name, import.meta.url));
  const { module } = await runnerImport(path, { configFile: false, logLevel: 'silent' });
  return module;
}

if (isMainThread) {
  const main = await load('./main.ts');
  const options = main.parseOptions(process.argv.slice(2), availableParallelism());
  if (typeof options === 'string') {
    process.stderr.write(`${options}\n`);
    process.exit(1);
  }
  const jobs = main.jobList(options);
  const rows = new Array(jobs.length);
  const threads = Math.min(options.threads, jobs.length);
  if (threads <= 1) {
    const worker = await load('./worker.ts');
    jobs.forEach((job, index) => {
      rows[index] = worker.playJob(job);
    });
  } else {
    let nextJob = 0;
    await Promise.all(
      Array.from({ length: threads }, () => {
        return new Promise((resolve, reject) => {
          const worker = new Worker(new URL(import.meta.url));
          const give = () => {
            if (nextJob >= jobs.length) {
              worker.terminate().then(resolve, reject);
              return;
            }
            const index = nextJob;
            nextJob += 1;
            worker.postMessage({ index, job: jobs[index] });
          };
          worker.on('message', (message) => {
            if (message.ready !== true) rows[message.index] = message.row;
            give();
          });
          worker.on('error', reject);
        });
      }),
    );
  }
  process.stdout.write(main.buildReport(options, rows));
} else {
  const worker = await load('./worker.ts');
  parentPort.on('message', ({ index, job }) => {
    parentPort.postMessage({ index, row: worker.playJob(job) });
  });
  parentPort.postMessage({ ready: true });
}
