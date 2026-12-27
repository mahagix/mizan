/**
 * Debounced, serialised saving with retries. The newest value always wins and
 * a failed write stays pending until it succeeds.
 */
export interface SaverOptions<T> {
  write: (value: T) => Promise<void>;
  onStatus: (ok: boolean) => void;
  onSaved?: (value: T) => void;
  delay?: number;
  retryDelays?: number[];
}

export function createSaver<T>({ write, onStatus, onSaved, delay = 300, retryDelays = [2000, 5000, 15000] }: SaverOptions<T>) {
  let pending: { value: T } | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let chain: Promise<unknown> = Promise.resolve();
  let failures = 0;

  const clear = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };
  const later = (ms: number) => {
    clear();
    timer = setTimeout(() => void flush(), ms);
  };

  async function writePending(): Promise<boolean> {
    while (pending) {
      const job = pending;
      pending = null;
      try {
        await write(job.value);
      } catch {
        pending = pending ?? job;
        later(retryDelays[Math.min(failures++, retryDelays.length - 1)]);
        onStatus(false);
        return false;
      }
      failures = 0;
      onStatus(true);
      onSaved?.(job.value);
    }
    return true;
  }

  function flush(): Promise<boolean> {
    clear();
    const run = chain.then(writePending);
    chain = run.catch(() => false);
    return run;
  }

  return {
    schedule(value: T) {
      pending = { value };
      later(delay);
    },
    flush,
    /** Drop unsaved work and wait for any write in progress (used before delete/restore). */
    async cancel() {
      clear();
      pending = null;
      await chain;
      clear();
      pending = null;
    },
  };
}
