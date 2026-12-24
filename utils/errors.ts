export const isAbort = (error: any): boolean =>
  error?.name === 'AbortError' || /abort/i.test(error?.message ?? '');

export const errorKey = (error: any): string | null => {
  const status: number | undefined = error?.status;
  const message: string = error?.message ?? '';
  if (status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(message)) return 'errQuota';
  if (status === 401 || status === 403 || /api.?key/i.test(message)) return 'errKey';
  if (status && status >= 500) return 'errBusy';
  if (status === 413 || /too large|token count|exceeds the maximum/i.test(message)) return 'errTooBig';
  if (status === 400 || message === 'FILE_FAILED' || message === 'EMPTY_RESULT') return 'errFile';
  if (/failed to fetch|network/i.test(message)) return 'errNetwork';
  return null;
};

/** Turns an API error into a message in the current UI language. */
export const describeError = (error: any, labels: Record<string, string>): string => {
  const key = errorKey(error);
  return key ? labels[key] : error?.message || String(error);
};
