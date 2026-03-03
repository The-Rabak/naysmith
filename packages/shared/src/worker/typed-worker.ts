/// <reference lib="dom" />

/**
 * Type-safe wrapper around Web Worker postMessage.
 * Provides discriminated union messaging with proper TypeScript types.
 */
export interface TypedWorker<TIn, TOut> {
  postMessage(message: TIn, transfer?: Transferable[]): void;
  onmessage: ((event: MessageEvent<TOut>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  terminate(): void;
}

export function createTypedWorker<TIn, TOut>(
  scriptUrl: string | URL,
  options?: WorkerOptions,
): TypedWorker<TIn, TOut> {
  return new Worker(scriptUrl, options) as unknown as TypedWorker<TIn, TOut>;
}
