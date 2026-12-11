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

/** Question, option or explanation text, with any formulas typeset. */
export function MathText({ text }: { text: string }) {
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

  if (!hasFormula) return <>{text}</>;

  // split() with one capture group: even items are text, odd items are LaTeX.
  return (
    <>
      {text.split(new RegExp(FORMULA, 'g')).map((part, index) => {
        if (index % 2 === 0) return part;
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
