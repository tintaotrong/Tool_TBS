export interface HistoryItem {
  id: string;
  type: 'stt' | 'screen' | 'converter';
  title: string;
  content: string;
  format?: string;
  createdAt: string;
}

const STORAGE_KEY = 'vptx_work_history';
const MAX_ITEMS = 15;

export const getHistory = (): HistoryItem[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const addHistoryItem = (item: Omit<HistoryItem, 'id' | 'createdAt'>): HistoryItem[] => {
  const current = getHistory();
  const nextItem: HistoryItem = {
    ...item,
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
  };
  const updated = [nextItem, ...current].slice(0, MAX_ITEMS);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
  window.dispatchEvent(new CustomEvent('vptx-history-updated'));
  return updated;
};

export const removeHistoryItem = (id: string): HistoryItem[] => {
  const updated = getHistory().filter((item) => item.id !== id);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
  window.dispatchEvent(new CustomEvent('vptx-history-updated'));
  return updated;
};

export const clearHistory = (): void => {
  localStorage.removeItem(STORAGE_KEY);
  window.dispatchEvent(new CustomEvent('vptx-history-updated'));
};

export const downloadBlobSafely = (blob: Blob, filename: string): void => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export const downloadTextFile = (content: string, filename: string, mimeType = 'text/plain;charset=utf-8'): void => {
  const blob = new Blob([content], { type: mimeType });
  downloadBlobSafely(blob, filename);
};

export const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export const htmlTableToCsv = (html: string): string => {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const rows = Array.from(doc.querySelectorAll('tr'));
  if (rows.length === 0) return '';

  const escapeCsv = (value: string) => {
    const cleaned = value.replace(/\s+/g, ' ').trim();
    if (cleaned.includes('"') || cleaned.includes(',') || cleaned.includes('\n')) {
      return `"${cleaned.replace(/"/g, '""')}"`;
    }
    return cleaned;
  };

  return rows
    .map((row) => {
      const cells = Array.from(row.querySelectorAll('th, td'));
      return cells.map((cell) => escapeCsv(cell.textContent || '')).join(',');
    })
    .join('\r\n');
};
