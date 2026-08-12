export type ReadingProgressSaveState = {
  status: "saved" | "error";
  page: number;
};

export type ReadingProgressSaveQueue = {
  enqueue(page: number): void;
  retry(): void;
  dispose(): void;
};

export function createReadingProgressSaveQueue(options: {
  save: (page: number) => Promise<void>;
  onState: (state: ReadingProgressSaveState) => void;
}): ReadingProgressSaveQueue {
  let queuedPage: number | null = null;
  let retryPage: number | null = null;
  let draining = false;
  let disposed = false;

  async function drain(): Promise<void> {
    if (draining || disposed) return;
    draining = true;

    try {
      while (!disposed && queuedPage !== null) {
        const page = queuedPage;
        queuedPage = null;

        try {
          await options.save(page);
        } catch {
          if (disposed) return;

          if (queuedPage !== null) {
            continue;
          }

          retryPage = page;
          options.onState({ status: "error", page });
          return;
        }

        if (disposed) return;
        retryPage = null;

        if (queuedPage === null) {
          options.onState({ status: "saved", page });
        }
      }
    } finally {
      draining = false;

      if (!disposed && queuedPage !== null) {
        void drain();
      }
    }
  }

  return {
    enqueue(page) {
      if (disposed) return;
      queuedPage = page;
      retryPage = null;
      void drain();
    },
    retry() {
      if (disposed || retryPage === null) return;
      queuedPage = retryPage;
      retryPage = null;
      void drain();
    },
    dispose() {
      disposed = true;
      queuedPage = null;
      retryPage = null;
    }
  };
}
