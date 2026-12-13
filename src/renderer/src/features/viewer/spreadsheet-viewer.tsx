import { useEffect, useMemo, useState } from 'react';
import readXlsxFile from 'read-excel-file/browser';
import { formatBytes } from '../../lib/format';

type Cell = string | number | Date | boolean | null;

function displayCell(value: Cell): string {
  if (value === null || value === undefined) {
    return '';
  }
  if (value instanceof Date) {
    return value.toLocaleString();
  }
  return String(value);
}

function parseDelimited(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const source = text.replace(/^\uFEFF/, '');
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (quoted) {
      if (char === '"') {
        if (source[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += char;
      }
      continue;
    }
    if (char === '"') {
      quoted = true;
      continue;
    }
    if (char === delimiter) {
      row.push(cell);
      cell = '';
      continue;
    }
    if (char === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      continue;
    }
    if (char === '\r') {
      continue;
    }
    cell += char;
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

type SheetTable = {
  name: string;
  rows: string[][];
};

export function SpreadsheetViewer({
  path,
  data,
  size,
}: {
  path: string;
  data: ArrayBuffer;
  size: number;
}): React.JSX.Element {
  const [sheets, setSheets] = useState<SheetTable[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const extension = path.slice(path.lastIndexOf('.')).toLowerCase();

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    const load = async (): Promise<SheetTable[]> => {
      if (extension === '.csv' || extension === '.tsv') {
        const text = new TextDecoder().decode(data);
        return [{ name: extension === '.tsv' ? 'TSV' : 'CSV', rows: parseDelimited(text, extension === '.tsv' ? '\t' : ',') }];
      }
      const parsed = await readXlsxFile(data);
      return parsed.map((sheet) => ({
        name: sheet.sheet,
        rows: sheet.data.map((row) => row.map((cell) => displayCell(cell as Cell))),
      }));
    };
    void load()
      .then((value) => {
        if (active) {
          setSheets(value);
          setActiveIndex(0);
          setLoading(false);
        }
      })
      .catch((caught: unknown) => {
        if (active) {
          setError(caught instanceof Error ? caught.message : 'Spreadsheet could not be read');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [data, extension]);

  const active = sheets[activeIndex] ?? sheets[0];
  const rows = active?.rows ?? [];
  const columns = useMemo(() => rows.reduce((max, row) => Math.max(max, row.length), 0), [rows]);
  const visible = rows.slice(0, 500);

  if (loading) {
    return <div className="grid h-full place-items-center text-[12px] text-ink-faint">Reading spreadsheet</div>;
  }
  if (error) {
    return (
      <div className="grid h-full place-items-center px-6 text-center">
        <div>
          <p className="text-[12.5px] font-medium text-danger">Spreadsheet could not be read</p>
          <p className="mt-1 max-w-sm text-[11px] text-ink-muted">{error}</p>
        </div>
      </div>
    );
  }
  if (rows.length === 0) {
    return <div className="grid h-full place-items-center text-[12px] text-ink-faint">Spreadsheet is empty</div>;
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      {sheets.length > 1 ? (
        <div className="flex shrink-0 gap-1 overflow-x-auto border-b border-line px-2 py-1.5">
          {sheets.map((sheet, index) => (
            <button
              key={`${sheet.name}-${index}`}
              type="button"
              onClick={() => setActiveIndex(index)}
              className={`shrink-0 rounded-md px-2.5 py-1 text-[10.5px] transition-colors ${
                index === activeIndex
                  ? 'bg-surface-muted font-medium text-ink'
                  : 'text-ink-muted hover:bg-surface-muted hover:text-ink'
              }`}
            >
              {sheet.name}
            </button>
          ))}
        </div>
      ) : null}
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-3 py-2 text-[10.5px] text-ink-faint">
        <span>
          {active?.name ?? 'Sheet'} · {rows.length} row{rows.length === 1 ? '' : 's'} · {columns} column
          {columns === 1 ? '' : 's'}
        </span>
        <span>{formatBytes(size)}</span>
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        <table className="w-full border-collapse text-left font-mono text-[11px]">
          <thead className="sticky top-0 z-10 bg-surface">
            <tr>
              {Array.from({ length: columns }, (_, index) => (
                <th
                  key={index}
                  className="border-b border-r border-line px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.04em] text-ink-faint"
                >
                  {String.fromCharCode(65 + (index % 26))}
                  {index >= 26 ? Math.floor(index / 26) : ''}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((row, rowIndex) => (
              <tr key={rowIndex} className="odd:bg-surface even:bg-surface-muted/40">
                {Array.from({ length: columns }, (_, columnIndex) => (
                  <td
                    key={columnIndex}
                    className="max-w-[360px] truncate border-b border-r border-line px-2.5 py-1.5 text-ink"
                    title={row[columnIndex] ?? ''}
                  >
                    {row[columnIndex] ?? ''}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > visible.length ? (
        <p className="shrink-0 border-t border-line px-3 py-2 text-[10.5px] text-ink-faint">
          Showing the first 500 rows of {rows.length}.
        </p>
      ) : null}
    </div>
  );
}
