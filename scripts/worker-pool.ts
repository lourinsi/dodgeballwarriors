/**
 * A small worker-thread pool for the headless 2v2 scripts (train-ai-2v2.ts, report-2v2.ts). Each
 * script is its own worker: the pool starts the script's bundle again with a flag in workerData, and
 * the script answers tasks with serveTasks. Tasks go out one at a time per thread and results come
 * back in task order, so what a run computes never depends on how many threads it had.
 */
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';

export class TaskPool<T, R> {
  private readonly workers: Worker[] = [];
  private readonly transfer: (task: T) => ArrayBuffer[];

  /**
   * `script`: the bundle to run (the caller's own `new URL(import.meta.url)`); `flag`: the workerData
   * key its serveTasks waits for; `transfer`: the buffers of a task to move instead of copy.
   */
  constructor(threads: number, script: URL, flag: string, transfer: (task: T) => ArrayBuffer[] = () => []) {
    this.transfer = transfer;
    for (let i = 0; i < threads; i++) this.workers.push(new Worker(script, { workerData: { [flag]: true } }));
  }

  /** Runs every task over the threads; results come back in task order */
  run(tasks: readonly T[], onDone?: (done: number, total: number) => void): Promise<R[]> {
    return new Promise((resolveAll, rejectAll) => {
      const results = new Array<R>(tasks.length);
      let next = 0;
      let done = 0;
      let failed = false;
      if (tasks.length === 0) {
        resolveAll(results);
        return;
      }
      const feed = (worker: Worker) => {
        if (failed || next >= tasks.length) return;
        const index = next++;
        const onError = (err: Error) => {
          failed = true;
          rejectAll(err);
        };
        worker.once('error', onError);
        worker.once('message', (result: R) => {
          worker.off('error', onError);
          results[index] = result;
          done += 1;
          onDone?.(done, tasks.length);
          if (done === tasks.length) resolveAll(results);
          else feed(worker);
        });
        worker.postMessage(tasks[index], this.transfer(tasks[index]));
      };
      for (const worker of this.workers) feed(worker);
    });
  }

  async close(): Promise<void> {
    await Promise.all(this.workers.map((w) => w.terminate()));
  }
}

/**
 * In a worker a TaskPool started with `flag`: answers every task with `run` (in order) and returns
 * true. Anywhere else (the main thread, another script's workers) it does nothing and returns false.
 */
export function serveTasks<T, R>(
  flag: string,
  run: (task: T) => R | Promise<R>,
  transfer: (result: R) => ArrayBuffer[] = () => [],
): boolean {
  if (isMainThread || !parentPort || !(workerData as Record<string, unknown> | null)?.[flag]) return false;
  const port = parentPort;
  let queue = Promise.resolve();
  port.on('message', (task: T) => {
    // A failing task throws out of the worker: the pool's 'error' handler rejects the run
    queue = queue
      .then(() => run(task))
      .then((result) => port.postMessage(result, transfer(result)));
  });
  return true;
}
