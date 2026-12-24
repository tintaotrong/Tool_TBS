import { useEffect, useRef, useState } from 'react';
import type { ProcessOptions, ProcessResult } from '../services/geminiService';
import { errorKey, isAbort } from './errors';

export type ItemStatus = 'waiting' | 'uploading' | 'processing' | 'retrying' | 'done' | 'error';

export interface QueueItem {
  id: number;
  file: File;
  status: ItemStatus;
  text: string;
  truncated: boolean;
  error?: unknown;
  /** Value of `tag` when this item was processed, e.g. the target format. */
  tag?: string;
}

let nextId = 1;

/** Processes files one at a time, which keeps memory low and stays within API rate limits. */
export const useFileQueue = (
  process: (file: File, options: ProcessOptions) => Promise<ProcessResult>,
  tag?: string,
) => {
  const [items, setItems] = useState<QueueItem[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const itemsRef = useRef<QueueItem[]>([]);
  const controllerRef = useRef<AbortController | null>(null);
  const currentIdRef = useRef<number | null>(null);
  const processRef = useRef({ process, tag });
  processRef.current = { process, tag };

  const commit = (next: (list: QueueItem[]) => QueueItem[]) => {
    itemsRef.current = next(itemsRef.current);
    setItems(itemsRef.current);
  };
  const patch = (id: number, changes: Partial<QueueItem>) =>
    commit(list => list.map(item => (item.id === id ? { ...item, ...changes } : item)));

  const add = (files: Iterable<File>) => {
    const added: QueueItem[] = Array.from(files, file => ({ id: nextId++, file, status: 'waiting', text: '', truncated: false }));
    commit(list => [...list, ...added]);
  };

  const run = async () => {
    // A cancelled run may still be unwinding; it must not block a new one
    if (controllerRef.current && !controllerRef.current.signal.aborted) return;
    const controller = new AbortController();
    controllerRef.current = controller;
    setIsRunning(true);

    let item: QueueItem | undefined;
    while (!controller.signal.aborted && (item = itemsRef.current.find(i => i.status === 'waiting'))) {
      const { id, file } = item;
      const current = processRef.current;
      currentIdRef.current = id;
      patch(id, { status: 'uploading', text: '', truncated: false, error: undefined, tag: current.tag });
      try {
        // The SDK can take a long time to honour an abort, so stop waiting immediately
        // and ignore anything the abandoned request reports later
        const aborted = new Promise<never>((_, reject) =>
          controller.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true }));
        const result = await Promise.race([aborted, current.process(file, {
          signal: controller.signal,
          onStage: status => { if (!controller.signal.aborted) patch(id, { status }); },
          onText: text => { if (!controller.signal.aborted) patch(id, { text }); },
        })]);
        patch(id, { status: 'done', text: result.text, truncated: result.truncated });
      } catch (error) {
        if (controller.signal.aborted || isAbort(error)) {
          patch(id, { status: 'waiting', text: '' });
          break;
        }
        patch(id, { status: 'error', error });
        // The remaining files would fail the same way
        if (['errQuota', 'errKey', 'errNetwork'].includes(errorKey(error) ?? '')) break;
      }
    }

    if (controllerRef.current !== controller) return;
    currentIdRef.current = null;
    controllerRef.current = null;
    setIsRunning(false);
  };

  const cancel = () => controllerRef.current?.abort();

  const remove = (id: number) => {
    if (currentIdRef.current === id) cancel();
    commit(list => list.filter(item => item.id !== id));
  };

  const retry = (id: number) => {
    patch(id, { status: 'waiting', text: '', error: undefined });
    run();
  };

  // Warn before closing the page while work is still running
  useEffect(() => {
    if (!isRunning) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isRunning]);

  return { items, isRunning, add, run, cancel, remove, retry };
};
