import { escapeHtml } from './download';

export type Block =
  | { type: 'text'; text: string }
  | { type: 'table'; rows: string[][] };

const isTableLine = (line: string) => /^\s*\|.*\|\s*$/.test(line);
const isSeparatorRow = (cells: string[]) => cells.every(cell => /^:?-{2,}:?$/.test(cell));
const clean = (text: string) => text.replace(/\*\*(.+?)\*\*/g, '$1').replace(/<br\s*\/?>/gi, ' ');

const splitRow = (line: string) =>
  line.trim().slice(1, -1).split(/(?<!\\)\|/).map(cell => clean(cell.replace(/\\\|/g, '|').trim()));

/** Splits the OCR answer (plain text with Markdown pipe tables) into blocks. */
export const parseBlocks = (source: string): Block[] => {
  const blocks: Block[] = [];
  let text: string[] = [];
  let rows: string[][] = [];

  const flushText = () => {
    const value = clean(text.join('\n')).trim();
    if (value) blocks.push({ type: 'text', text: value });
    text = [];
  };
  const flushTable = () => {
    if (rows.length) {
      const width = Math.max(...rows.map(r => r.length));
      blocks.push({ type: 'table', rows: rows.map(r => [...r, ...Array(width - r.length).fill('')]) });
    }
    rows = [];
  };

  for (const line of source.split('\n')) {
    if (line.trim().startsWith('```')) continue;
    if (isTableLine(line)) {
      flushText();
      const cells = splitRow(line);
      if (!isSeparatorRow(cells)) rows.push(cells);
    } else {
      flushTable();
      text.push(line);
    }
  }
  flushText();
  flushTable();
  return blocks;
};

export const toPlainText = (blocks: Block[]) =>
  blocks.map(b => (b.type === 'text' ? b.text : b.rows.map(r => r.join('\t')).join('\n'))).join('\n\n');

export const toHtml = (blocks: Block[]) =>
  blocks
    .map(b =>
      b.type === 'text'
        ? `<p>${escapeHtml(b.text).replace(/\n/g, '<br>')}</p>`
        : `<table border="1" cellspacing="0" cellpadding="4" style="border-collapse:collapse">${b.rows
            .map(r => `<tr>${r.map(c => `<td>${escapeHtml(c)}</td>`).join('')}</tr>`)
            .join('')}</table>`,
    )
    .join('');

/**
 * Returns a number only when that is unambiguous (Vietnamese grouping: 18.990.000).
 * Codes, phone and tax numbers (leading zero, very long) stay as text.
 */
export const parseNumber = (value: string): number | null => {
  const s = value.trim();
  if (/^-?[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(s)) return Number(s.replace(/\./g, '').replace(',', '.'));
  if (/^-?(0|[1-9]\d{0,10})(,\d+)?$/.test(s)) return Number(s.replace(',', '.'));
  return null;
};

const sheetName = (name: string, used: Set<string>) => {
  const base = name.replace(/[\[\]:*?\/\\']/g, ' ').trim().slice(0, 28) || 'Sheet';
  let result = base;
  for (let n = 2; used.has(result.toLowerCase()); n++) result = `${base} ${n}`;
  used.add(result.toLowerCase());
  return result;
};

const toSheet = (blocks: Block[]) => {
  const data: any[][] = [];
  const widths: number[] = [];
  for (const block of blocks) {
    if (data.length) data.push([]);
    if (block.type === 'text') {
      block.text.split('\n').forEach(line => data.push([{ value: line, type: String }]));
      continue;
    }
    block.rows.forEach((row, rowIndex) => {
      data.push(row.map((cell, column) => {
        widths[column] = Math.min(50, Math.max(widths[column] ?? 6, cell.length + 2));
        const style = { borderStyle: 'thin' as const, ...(rowIndex === 0 ? { fontWeight: 'bold' as const } : {}) };
        const number = rowIndex === 0 ? null : parseNumber(cell);
        if (number !== null) {
          return { value: number, type: Number, format: Number.isInteger(number) ? '#,##0' : '#,##0.##', ...style };
        }
        return { value: cell, type: String, ...style };
      }));
    });
  }
  return { data, columns: Array.from(widths, width => ({ width })) };
};

/** One sheet per document. The writer library is only loaded when first used. */
export const downloadExcel = async (fileName: string, documents: { name: string; blocks: Block[] }[]) => {
  const { default: writeExcelFile } = await import('write-excel-file/browser');
  const used = new Set<string>();
  const sheets = documents.map(d => ({ sheet: sheetName(d.name, used), ...toSheet(d.blocks) }));
  await writeExcelFile(sheets as any).toFile(`${fileName}.xlsx`);
};
