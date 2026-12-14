/*
 * Past questions carry their tables as plain lines, with the cells split by
 * bars: "Sales | 200000". This finds those lines so they can be drawn as a
 * table. Formulas are skipped, since \( |x| \) also uses bars.
 */

export type TableRow = { cells: string[] } | { heading: string };
export type TextBlock = { text: string } | { rows: TableRow[]; columns: number; hasHeader: boolean };

const FORMULAS = /\\\([\s\S]+?\\\)/g;
// A bar with space around it; "|x|" and "complete |(major)" are not cells.
// "Factory overhead |?" at the end of a line is a cell still to be worked out.
const BAR = /(?:^|\s)\|(?=\s|$|\?\s*$)/;
const MAX_GAP_LINES = 5;
const MAX_HEADING_LENGTH = 70;

function splitCells(line: string) {
  return line.split(BAR).map((cell) => cell.trim());
}

// One row alone is not a table: "Direct labour | N5,000" reads better without the bar.
const MAX_LONE_ROW_LENGTH = 60;
function withoutLoneBar(line: string) {
  const cells = splitCells(line);
  const isPair = cells.length === 2 && cells.every((cell) => cell && !cell.includes('|'));
  return isPair && line.length <= MAX_LONE_ROW_LENGTH ? cells.join(' ') : line;
}

// "Trading Expenses" between two rows belongs to the table; a sentence does not.
function isHeading(line: string) {
  const text = line.trim();
  return text.length > 0 && text.length <= MAX_HEADING_LENGTH && !/[.?]$/.test(text);
}

// "Total selling, general and" over "administration expenses | 526,000" is one
// label on two lines: the second line starts with a small letter.
function joinSplitLabels(lines: string[], isRow: (line: string) => boolean) {
  return lines.reduce<string[]>((joined, line) => {
    const previous = joined[joined.length - 1];
    if (previous !== undefined && !isRow(previous) && isRow(line) && /^\s*[a-z]{2}/.test(line)) {
      joined[joined.length - 1] = `${previous.trim()} ${line.trim()}`;
    } else {
      joined.push(line);
    }
    return joined;
  }, []);
}

function buildTable(lines: string[], isRow: (line: string) => boolean): TextBlock {
  const filled = lines.filter((line) => line.trim());
  const rows: TableRow[] = joinSplitLabels(filled, isRow)
    .map((line) => (isRow(line) ? { cells: splitCells(line) } : { heading: line.trim() }));

  // A bar left at the end of every longest row would add an empty column.
  const cellRows = rows.flatMap((row) => ('cells' in row ? [row.cells] : []));
  const columns = Math.max(
    ...cellRows.map((cells) => cells.reduce((last, cell, index) => (cell ? index + 1 : last), 1)),
  );
  for (const cells of cellRows) {
    cells.length = Math.min(cells.length, columns);
    while (cells.length < columns) cells.push('');
  }

  const hasDigit = (cells: string[]) => cells.some((cell) => /\d/.test(cell));
  const first = rows[0];
  const hasHeader =
    'cells' in first &&
    cellRows.length > 1 &&
    (first.cells[0] === '' || (!hasDigit(first.cells) && cellRows.slice(1).some(hasDigit)));

  return { rows, columns, hasHeader };
}

// Codes the source papers left in the text, such as "&ang;PQR = 50&ordm;".
const SYMBOLS: Record<string, string> = {
  ordm: '\u00b0', deg: '\u00b0', ang: '\u2220', cap: '\u2229', cup: '\u222a', isin: '\u2208', sub: '\u2282', otimes: '\u2297',
};

/** Turns leftover web codes into the symbols they stand for. */
export function tidyText(text: string) {
  if (!text.includes('&')) return text;
  return text
    .replace(/^(?:[ \t]|&nbsp;?)*&nbsp;?[ \t]*/gm, '')
    .replace(/[ \t]*&nbsp;?[ \t]*/g, ' ')
    .replace(/&([a-z]+);/g, (code, name: string) => SYMBOLS[name] ?? code);
}

/** Splits question text into plain text and tables, in order. */
export function splitTables(text: string): TextBlock[] {
  if (!text.includes('|')) return [{ text }];

  // Formulas can span lines, so hide them before splitting into lines.
  const formulas: string[] = [];
  const hidden = text.replace(FORMULAS, (formula) => `\u0000${formulas.push(formula) - 1}\u0000`);
  const restore = (value: string) => value.replace(/\u0000(\d+)\u0000/g, (_, index) => formulas[Number(index)]);

  const lines = hidden.split('\n');
  const isRow = (line: string) => BAR.test(line);
  const blocks: TextBlock[] = [];
  let plain: string[] = [];
  const flush = () => {
    const value = plain.join('\n').trim();
    if (value) blocks.push({ text: restore(value) });
    plain = [];
  };

  for (let start = 0; start < lines.length; ) {
    if (!isRow(lines[start])) {
      plain.push(lines[start]);
      start += 1;
      continue;
    }
    let end = start;
    let rowCount = 1;
    for (let next = start + 1; next < lines.length && next - end <= MAX_GAP_LINES + 1; next += 1) {
      if (isRow(lines[next])) {
        end = next;
        rowCount += 1;
      } else if (lines[next].trim() && !isHeading(lines[next])) {
        break;
      }
    }
    const block = lines.slice(start, end + 1);
    if (rowCount < 2) {
      plain.push(...block.map(withoutLoneBar));
    } else {
      flush();
      const table = buildTable(block, isRow);
      if ('rows' in table) {
        table.rows = table.rows.map((row) =>
          'cells' in row ? { cells: row.cells.map(restore) } : { heading: restore(row.heading) },
        );
      }
      blocks.push(table);
    }
    start = end + 1;
  }
  flush();
  return blocks;
}
