'use client';

import { useEffect, useState } from 'react';
import { splitTables, tidyText, type TextBlock } from '@/lib/question-tables';
import { cn } from '@/lib/utils';
import 'katex/dist/katex.min.css';

type Katex = typeof import('katex').default;

// Question text is plain text; formulas sit between \( and \) as LaTeX.
const FORMULA = /\\\(([\s\S]+?)\\\)/;

// KaTeX is only downloaded the first time a question with a formula appears.
let katexLoading: Promise<Katex> | null = null;
function loadKatex() {
  katexLoading ??= import('katex')
    .then((module) => module.default)
    .catch((error) => {
      // A dropped network should not stop formulas for the rest of the visit.
      katexLoading = null;
      throw error;
    });
  return katexLoading;
}

function renderFormula(katex: Katex, latex: string) {
  try {
    return katex.renderToString(latex, { throwOnError: true, strict: false });
  } catch {
    return null;
  }
}

// Past questions store an underlined word as letters that each carry an
// underline mark (U+0332). Phones draw those marks as broken pieces in another
// font, so each run becomes one real underline, across the spaces in a phrase.
const MARKED = /((?:\P{M}(?=\p{M}*\u0332)\p{M}+)(?:[ \u00a0]*\P{M}(?=\p{M}*\u0332)\p{M}+)*)/u;

// Our own questions may mark the word in capitals instead: "nearest in meaning
// to the underlined word: The manager was ADAMANT..." It gets the same marks,
// in normal case. Only when the question says "underlined" and has no marks yet.
const CAPITALISED = /\b[A-Z]{2,}(?:[ -][A-Z]{2,})*\b/g;

function markCapitals(text: string) {
  if (text.includes('\u0332') || !/underlined/i.test(text)) return text;
  return text.replace(CAPITALISED, (match, index: number) => {
    // Keeps a capital where a sentence starts.
    const startsSentence = /(^|[.!?:]\s*)$/.test(text.slice(0, index));
    const word = startsSentence ? match[0] + match.slice(1).toLowerCase() : match.toLowerCase();
    return word.replace(/[^ ]/g, '$&\u0332');
  });
}

// A power typed on one line, such as "27^(2/3)" or "10^0.35", is shown raised.
// A spaced "a ^ b" is an operation in some questions, so it stays as typed.
const POWER = /(\S)\^(\([^()]+\)|[−-]?(?:\d+(?:\.\d+)?|[A-Za-z]))/g;

function Powers({ text }: { text: string }) {
  if (!text.includes('^')) return <>{text}</>;
  // split() with two capture groups: text, the character before the power, the power.
  return (
    <>
      {text.split(POWER).map((part, index) => {
        if (index % 3 !== 2) return part;
        return <sup key={index}>{part.replace(/^\((.*)\)$/, '$1')}</sup>;
      })}
    </>
  );
}

function Underlines({ text }: { text: string }) {
  if (!text.includes('\u0332')) return <Powers text={text} />;
  return (
    <>
      {text.split(new RegExp(MARKED, 'gu')).map((part, index) => {
        const words = part.replace(/\u0332/g, '');
        if (index % 2 === 0) return words;
        // Unbroken under g, p and y, so that a single letter still shows its line.
        return (
          <u key={index} className="underline decoration-[1.5px] underline-offset-[3px] [text-decoration-skip-ink:none]">
            {words}
          </u>
        );
      })}
    </>
  );
}

// Arabic runs right to left. Each line takes its direction from its own first
// word, so an English instruction above an Arabic passage still reads normally.
const ARABIC = /[\u0600-\u06ff]/;

/** Question, option or explanation text, with any formulas typeset and tables drawn. */
export function MathText({ text: rawText, explanation = false }: { text: string; explanation?: boolean }) {
  // An explanation may use capitals for their own sake ("NATO", "AB").
  const text = explanation ? tidyText(rawText) : markCapitals(tidyText(rawText));
  const blocks = splitTables(text);
  if (!blocks.some((block) => 'rows' in block)) return <DirectedText text={text} />;
  return (
    <>
      {blocks.map((block, index) =>
        'rows' in block ? <QuestionTable key={index} table={block} /> : <DirectedText key={index} text={block.text} />,
      )}
    </>
  );
}

const NUMERIC = /^[(\-\u2212+]?\s*(?:[\u20a6N#$\u00a3]\s*)?[\d,.\s]+(?:%|\))?$/;

// Built from spans with table roles, because question text sits inside
// paragraphs and buttons, where a real <table> is not valid HTML.
function QuestionTable({ table }: { table: Extract<TextBlock, { rows: unknown }> }) {
  const { rows, columns, hasHeader } = table;
  // Many narrow columns (months, scores) need tighter cells to fit a phone.
  const cell = cn('table-cell align-top', columns > 4 ? 'px-2 py-1.5' : 'px-3 py-2');
  return (
    <span className="my-3 block max-w-full overflow-x-auto rounded-xl border border-gray-200 dark:border-border">
      <span role="table" className="table w-full border-collapse text-sm leading-snug sm:text-[15px]">
        {rows.map((row, rowIndex) => {
          const line = rowIndex > 0 && 'border-t border-gray-200 dark:border-border';
          if ('heading' in row) {
            return (
              <span key={rowIndex} role="row" className={cn('table-row', line)}>
                <span role="cell" className={cn(cell, 'font-semibold')}>
                  <TypesetText text={row.heading} />
                </span>
                {Array.from({ length: columns - 1 }, (_, index) => (
                  <span key={index} role="cell" className={cell} />
                ))}
              </span>
            );
          }
          const isHeader = hasHeader && rowIndex === 0;
          return (
            <span
              key={rowIndex}
              role="row"
              className={cn('table-row', line, isHeader && 'bg-gray-50 font-semibold dark:bg-white/5')}
            >
              {row.cells.map((value, index) => (
                <span
                  key={index}
                  role={isHeader ? 'columnheader' : 'cell'}
                  className={cn(
                    cell,
                    index > 0 && 'border-l border-gray-200 dark:border-border',
                    index > 0 && (isHeader || NUMERIC.test(value)) && 'text-right tabular-nums',
                    NUMERIC.test(value) && 'whitespace-nowrap',
                  )}
                >
                  <TypesetText text={value} />
                </span>
              ))}
            </span>
          );
        })}
      </span>
    </span>
  );
}

function DirectedText({ text }: { text: string }) {
  if (!ARABIC.test(text)) return <TypesetText text={text} />;
  return (
    <span className="block whitespace-pre-line text-start leading-loose" style={{ unicodeBidi: 'plaintext' }}>
      <TypesetText text={text} />
    </span>
  );
}

function TypesetText({ text }: { text: string }) {
  const hasFormula = text.includes('\\(');
  const [katex, setKatex] = useState<Katex | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!hasFormula || katex) return;
    let current = true;
    loadKatex()
      .then((loaded) => {
        if (current) setKatex(() => loaded);
      })
      .catch(() => {
        if (current) setFailed(true);
      });
    return () => {
      current = false;
    };
  }, [hasFormula, katex]);

  if (!hasFormula) return <Underlines text={text} />;

  // split() with one capture group: even items are text, odd items are LaTeX.
  return (
    <>
      {text.split(new RegExp(FORMULA, 'g')).map((part, index) => {
        if (index % 2 === 0) return <Underlines key={index} text={part} />;
        const html = katex ? renderFormula(katex, part) : null;
        return html ? (
          <span
            key={index}
            // A table written as a formula can be wider than a phone.
            className={part.includes('\\begin{array}') ? 'inline-block max-w-full overflow-x-auto align-middle' : undefined}
            dangerouslySetInnerHTML={{ __html: html }}
          />
        ) : (
          // A grey bar while KaTeX downloads; the code itself only if it cannot be drawn.
          <span key={index} className={katex || failed ? undefined : 'rounded bg-gray-200 text-transparent dark:bg-white/10'}>
            {part}
          </span>
        );
      })}
    </>
  );
}

/** The diagram that belongs to a question, if it has one. */
export function QuestionDiagram({ src, className }: { src: string | null | undefined; className?: string }) {
  if (!src) return null;
  return (
    // Diagrams are white-background scans, so they keep a white card in dark mode.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt="Diagram for this question"
      loading="lazy"
      className={`mt-4 max-h-72 max-w-full rounded-xl border border-gray-200 bg-white object-contain dark:border-border ${className ?? ''}`}
    />
  );
}

/** "Past question · 2019", shown on real past questions only. */
export function PastQuestionYear({ year }: { year: number | null | undefined }) {
  if (!year) return null;
  return (
    <span className="inline-flex items-center whitespace-nowrap rounded-full bg-accent2-100 px-2.5 py-0.5 text-xs font-semibold text-brand dark:bg-accent2-500/20 dark:text-accent2-400">
      Past question · <span className="ml-1 tabular-nums">{year}</span>
    </span>
  );
}
