import type { ReportStage } from "../../shared/generation-progress.ts";

export async function reconnect<T>(
  request: () => Promise<T>,
  signal: AbortSignal,
  report?: ReportStage,
): Promise<T> {
  try {
    return await request();
  } catch (error) {
    signal.throwIfAborted();
    if (!(error instanceof TypeError)) throw error;
    report?.("reconnecting");
    signal.throwIfAborted();
    await new Promise<void>((resolve, reject) => {
      const stop = () => {
        clearTimeout(timer);
        reject(signal.reason);
      };
      const timer = setTimeout(() => {
        signal.removeEventListener("abort", stop);
        resolve();
      }, 420);
      signal.addEventListener("abort", stop, { once: true });
    });
    signal.throwIfAborted();
    report?.("reading");
    return request();
  }
}
