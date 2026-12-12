'use client';

import { useEffect, useState } from 'react';
import 'katex/dist/katex.min.css';

type Katex = typeof import('katex').default;

// Question text is plain text; formulas sit between \( and \) as LaTeX.
const FORMULA = /\\\(([\s\S]+?)\\\)/;

// KaTeX is only downloaded the first time a question with a formula appears.
let katexLoading: Promise<Katex> | null = null;
function loadKatex() {
  katexLoading ??= import('katex').then((module) => module.default);
  return katexLoading;
}

function renderFormula(katex: Katex, latex: string) {
  try {
    return katex.renderToString(latex, { throwOnError: true, strict: false });
  } catch {
    return null;
  }
}

// "Choose the word nearest in meaning to the underlined word: The manager was
// ADAMANT..." The bank marks the word in capitals; it is shown underlined, as
// on the exam paper. Only applies when the question says "underlined".
const CAPITALISED = /\b([A-Z]{2,}(?:[ -][A-Z]{2,})*)\b/;

function Underlines({ text }: { text: string }) {
  if (!/underlined/i.test(text) || !CAPITALISED.test(text)) return <>{text}</>;
  return (
    <>
      {text.split(new RegExp(CAPITALISED, 'g')).map((part, index, parts) => {
        if (index % 2 === 0) return part;
        // Normal case again, keeping a capital where a sentence starts.
        const startsSentence = /(^|[.!?:]\s*)$/.test(parts[index - 1]);
        const word = part.toLowerCase();
        return (
          <u key={index} className="font-semibold underline decoration-2 underline-offset-4">
            {startsSentence ? word[0].toUpperCase() + word.slice(1) : word}
          </u>
        );
      })}
    </>
  );
}

// Arabic runs right to left. Each line takes its direction from its own first
// word, so an English instruction above an Arabic passage still reads normally.
const ARABIC = /[\u0600-\u06ff]/;

/** Question, option or explanation text, with any formulas typeset. */
export function MathText({ text }: { text: string }) {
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

  useEffect(() => {
    if (!hasFormula || katex) return;
    let current = true;
    loadKatex()
      .then((loaded) => {
        if (current) setKatex(() => loaded);
      })
      .catch(() => {});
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
          <span key={index} dangerouslySetInnerHTML={{ __html: html }} />
        ) : (
          <span key={index}>{part}</span>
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
    <span className="inline-flex items-center rounded-full bg-accent2-100 px-2.5 py-0.5 text-xs font-semibold text-brand dark:bg-accent2-500/20 dark:text-accent2-400">
      Past question · <span className="ml-1 tabular-nums">{year}</span>
    </span>
  );
}
