import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

function loadSaveQueueModule() {
  const source = fs.readFileSync(
    new URL(
      "../src/knowledge/application/reading-progress-save-queue.ts",
      import.meta.url
    ),
    "utf8"
  );
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022
    }
  }).outputText;
  const cjsModule = { exports: {} };
  new Function("module", "exports", "require", transpiled)(
    cjsModule,
    cjsModule.exports,
    () => {
      throw new Error("reading progress save queue must not have runtime dependencies");
    }
  );
  return cjsModule.exports;
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

function nextTurn() {
  return new Promise((resolve) => setImmediate(resolve));
}

const { createReadingProgressSaveQueue } = loadSaveQueueModule();

test("reading progress saves are serialized and coalesce to the latest queued page", async () => {
  const calls = [];
  const pending = [];
  const states = [];
  const queue = createReadingProgressSaveQueue({
    save(page) {
      calls.push(page);
      const request = deferred();
      pending.push(request);
      return request.promise;
    },
    onState(state) {
      states.push(state);
    }
  });

  queue.enqueue(2);
  queue.enqueue(3);
  queue.enqueue(4);

  assert.deepEqual(calls, [2]);
  assert.deepEqual(states, []);

  pending[0].resolve();
  await nextTurn();

  assert.deepEqual(calls, [2, 4]);
  assert.deepEqual(states, []);

  pending[1].resolve();
  await nextTurn();

  assert.deepEqual(states, [{ status: "saved", page: 4 }]);
});

test("superseding an in-flight page suppresses stale saved state until the new page is enqueued", async () => {
  const calls = [];
  const pending = [];
  const states = [];
  const queue = createReadingProgressSaveQueue({
    save(page) {
      calls.push(page);
      const request = deferred();
      pending.push(request);
      return request.promise;
    },
    onState(state) {
      states.push(state);
    }
  });

  queue.enqueue(2);
  queue.supersede(3);
  pending[0].resolve();
  await nextTurn();

  assert.deepEqual(calls, [2]);
  assert.deepEqual(states, []);

  queue.enqueue(3);
  assert.deepEqual(calls, [2, 3]);
  pending[1].resolve();
  await nextTurn();

  assert.deepEqual(states, [{ status: "saved", page: 3 }]);
});

test("a stale failed save does not surface an error when a newer page is queued", async () => {
  const calls = [];
  const pending = [];
  const states = [];
  const queue = createReadingProgressSaveQueue({
    save(page) {
      calls.push(page);
      const request = deferred();
      pending.push(request);
      return request.promise;
    },
    onState(state) {
      states.push(state);
    }
  });

  queue.enqueue(5);
  queue.enqueue(6);
  pending[0].reject(new Error("temporary failure"));
  await nextTurn();

  assert.deepEqual(calls, [5, 6]);
  assert.deepEqual(states, []);

  pending[1].resolve();
  await nextTurn();

  assert.deepEqual(states, [{ status: "saved", page: 6 }]);
});

test("a superseded failed save does not surface an error before the new debounce fires", async () => {
  const calls = [];
  const pending = [];
  const states = [];
  const queue = createReadingProgressSaveQueue({
    save(page) {
      calls.push(page);
      const request = deferred();
      pending.push(request);
      return request.promise;
    },
    onState(state) {
      states.push(state);
    }
  });

  queue.enqueue(5);
  queue.supersede(6);
  pending[0].reject(new Error("temporary failure"));
  await nextTurn();

  assert.deepEqual(calls, [5]);
  assert.deepEqual(states, []);

  queue.enqueue(6);
  pending[1].resolve();
  await nextTurn();

  assert.deepEqual(states, [{ status: "saved", page: 6 }]);
});

test("the latest failed page can be retried without creating parallel writes", async () => {
  const calls = [];
  const pending = [];
  const states = [];
  const queue = createReadingProgressSaveQueue({
    save(page) {
      calls.push(page);
      const request = deferred();
      pending.push(request);
      return request.promise;
    },
    onState(state) {
      states.push(state);
    }
  });

  queue.enqueue(7);
  pending[0].reject(new Error("temporary failure"));
  await nextTurn();

  assert.deepEqual(states, [{ status: "error", page: 7 }]);

  queue.retry();
  assert.deepEqual(calls, [7, 7]);

  pending[1].resolve();
  await nextTurn();

  assert.deepEqual(states, [
    { status: "error", page: 7 },
    { status: "saved", page: 7 }
  ]);
});

test("disposing the queue suppresses queued writes and UI state updates", async () => {
  const calls = [];
  const pending = [];
  const states = [];
  const queue = createReadingProgressSaveQueue({
    save(page) {
      calls.push(page);
      const request = deferred();
      pending.push(request);
      return request.promise;
    },
    onState(state) {
      states.push(state);
    }
  });

  queue.enqueue(8);
  queue.enqueue(9);
  queue.dispose();
  pending[0].resolve();
  await nextTurn();

  assert.deepEqual(calls, [8]);
  assert.deepEqual(states, []);
});
