import { t } from "../../src/i18n/index";
import {Worker} from "node:worker_threads";
import type {Task, Reply} from "./renderer.js";

// Keep initialization and cancellation responsive even for expensive geometry.
// Reuse a warm renderer for sequential calls, with at most one in flight.
let worker: Worker | undefined;
let idle: NodeJS.Timeout | undefined;
let tail = Promise.resolve();
let waiting = 0;
export function stop() {
  clearTimeout(idle);
  const current = worker;
  worker = undefined;
  if (current) void current.terminate();
}
export function run(task: Task, signal: AbortSignal) {
  if (waiting >= 8) throw Error(t('대기 중인 렌더링이 많습니다. 잠시 뒤 다시 시도하세요.'));
  waiting++;
  const result = tail.then(() => {
    signal.throwIfAborted();
    clearTimeout(idle);
    return new Promise<string>((resolve, reject) => {
      const thread = worker ??= new Worker(new URL("renderer.mjs", import.meta.url), {
        resourceLimits: {maxOldGenerationSizeMb: 768},
        stdout: true,
      });
      thread.stdout.resume();
      const clear = () => {
        clearTimeout(timer);
        signal.removeEventListener("abort", abort);
        thread.off("message", receive);
        thread.off("error", fail);
        thread.off("exit", exit);
        thread.unref();
      };
      const fail = (e: Error) => {
        clear();
        worker = undefined;
        void thread.terminate();
        reject(e);
      };
      const receive = (reply: Reply) => {
        clear();
        if (reply.recycle) stop();
        else idle = setTimeout(stop, 60_000).unref();
        if ("error" in reply) reject(Error(reply.error));
        else resolve(reply.value);
      };
      const abort = () => fail(Error(t('요청을 취소했습니다.')));
      const exit = () => fail(Error(t('도판을 처리하던 중 렌더러가 종료되었습니다.')));
      const timer = setTimeout(() => fail(Error(t('렌더링 제한 시간 30초를 넘었습니다.'))), 30_000);
      signal.addEventListener("abort", abort, {once: true});
      thread.once("message", receive).once("error", fail).once("exit", exit);
      thread.postMessage(task);
    });
  });
  tail = result.then(() => {}, () => {}).finally(() => { waiting--; });
  return result;
}
