import { errorKey, isAbort } from './errors';

// Keys built into the app: one or many, separated by commas, spaces or new lines
const splitKeys = (value: string | undefined) => (value ?? '').split(/[\s,;]+/).filter(Boolean);

const QUOTA_COOLDOWN = 60_000;
const INVALID_COOLDOWN = 60 * 60_000;

/** Keys that recently failed are tried last until their cooldown ends. */
const blockedUntil = new Map<string, number>();

/** The key typed by the user comes first, then the default keys. */
export const availableKeys = (): string[] => {
  const all = [...new Set([
    ...splitKeys(localStorage.getItem('google_api_key') ?? ''),
    ...splitKeys(process.env.GEMINI_API_KEY),
  ])];
  const now = Date.now();
  const isFree = (key: string) => (blockedUntil.get(key) ?? 0) <= now;
  return [...all.filter(isFree), ...all.filter(key => !isFree(key))];
};

/**
 * Runs a task with one key after another until one is not out of quota or rejected.
 * `isLast` tells the task whether waiting and retrying is the only option left.
 */
export const withKeys = async <T>(
  task: (apiKey: string, isLast: boolean) => Promise<T>,
  signal?: AbortSignal,
): Promise<T> => {
  const keys = availableKeys();
  if (!keys.length) keys.push('');

  for (let index = 0; ; index++) {
    const key = keys[index];
    const isLast = index === keys.length - 1;
    try {
      return await task(key, isLast);
    } catch (error) {
      const reason = errorKey(error);
      if (isAbort(error) || signal?.aborted || (reason !== 'errQuota' && reason !== 'errKey')) throw error;
      blockedUntil.set(key, Date.now() + (reason === 'errQuota' ? QUOTA_COOLDOWN : INVALID_COOLDOWN));
      if (isLast) throw error;
    }
  }
};
