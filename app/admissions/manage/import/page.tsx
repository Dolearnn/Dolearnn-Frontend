'use client';

import { useMemo, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { CheckCircle2, Download, FileUp, Upload, XCircle } from 'lucide-react';
import { manage, type Loose } from '@/lib/api/admissions';
import { useCan } from '@/components/admissions/auth';
import { SourcePicker, useAdmWrite } from '@/components/admissions/manage-kit';
import { Button, Card, Chip, Field, Notice, PageTitle, SectionTitle, Select, StatusPill, Textarea } from '@/components/admissions/ui';
import { cutoffKindLabel, downloadCsv, downloadJson, errorMessage, institutionTypeLabel, ownershipLabel, parseCsv, scoreTypeLabel } from '@/lib/admissions';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

type Kind = 'institutions' | 'courses' | 'offerings' | 'cutoffs' | 'requirements';
type Column = { name: string; required?: boolean; note: string };

const KINDS: Array<{ key: Kind; label: string }> = [
  { key: 'institutions', label: 'Institutions' },
  { key: 'courses', label: 'Courses' },
  { key: 'offerings', label: 'Courses offered' },
  { key: 'cutoffs', label: 'Cut-offs' },
  { key: 'requirements', label: 'Requirements' },
];

const keys = (map: Record<string, string>) => Object.keys(map).join(', ');

const COLUMNS: Record<Kind, Column[]> = {
  institutions: [
    { name: 'name', required: true, note: 'Full name, e.g. University of Lagos' },
    { name: 'shortName', note: 'e.g. UNILAG' },
    { name: 'type', required: true, note: keys(institutionTypeLabel) },
    { name: 'ownership', required: true, note: keys(ownershipLabel) },
    { name: 'state', required: true, note: 'A Nigerian state, e.g. Lagos' },
    { name: 'city', note: '' },
    { name: 'website', note: 'Full https address' },
    { name: 'admissionPortal', note: 'Full https address' },
  ],
  courses: [
    { name: 'name', required: true, note: 'e.g. Computer Science' },
    { name: 'field', required: true, note: 'e.g. Sciences' },
    { name: 'degree', note: 'e.g. B.Sc' },
    { name: 'durationYears', note: '1 to 8' },
    { name: 'aliases', note: 'Other names, separated by ; or |' },
  ],
  offerings: [
    { name: 'institution', required: true, note: 'Web address name, short name or full name' },
    { name: 'course', required: true, note: 'Web address name or course name' },
    { name: 'faculty', note: 'Created if it does not exist' },
    { name: 'department', note: 'Created if it does not exist' },
  ],
  cutoffs: [
    { name: 'institution', note: 'Leave empty for a JAMB national minimum' },
    { name: 'course', note: 'Leave empty for an institution-wide cut-off' },
    { name: 'institutionType', note: `Needed for national minimums: ${keys(institutionTypeLabel)}` },
    { name: 'session', required: true, note: 'Like 2025/2026' },
    { name: 'kind', required: true, note: keys(cutoffKindLabel) },
    { name: 'scoreType', required: true, note: keys(scoreTypeLabel) },
    { name: 'value', required: true, note: 'The score, e.g. 200' },
    { name: 'maxScore', note: 'UTME is always out of 400' },
    { name: 'label', note: 'e.g. Catchment' },
  ],
  requirements: [
    { name: 'institution', required: true, note: 'Web address name, short name or full name' },
    { name: 'course', required: true, note: 'Web address name or course name' },
    { name: 'session', required: true, note: 'Like 2025/2026' },
    { name: 'minUtmeScore', note: '0 to 400' },
    { name: 'utmeRules', required: true, note: 'JSON, e.g. [{"pick":1,"from":["english"]}]' },
    { name: 'olevelRules', required: true, note: 'JSON, e.g. [{"pick":1,"from":["english"],"minGrade":"C6"}]' },
    { name: 'olevelMinCredits', note: 'Defaults to 5' },
    { name: 'olevelMaxSittings', note: 'Defaults to 2' },
    { name: 'postUtmeRequired', note: 'true or false' },
    { name: 'otherConditions', note: 'JSON list, or text separated by ;' },
  ],
};

const NEEDS_SOURCE: Kind[] = ['cutoffs', 'requirements'];
const MAX_ROWS = 1000;

/** Turns CSV text cells into the values the import expects; drops empty cells. */
function cleanCell(key: string, value: unknown): unknown {
  if (value === null || value === undefined) return undefined;
  if (typeof value !== 'string') return value;
  const text = value.trim();
  if (!text) return undefined;
  if (text === 'true') return true;
  if (text === 'false') return false;
  if (text.startsWith('[') || text.startsWith('{')) {
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }
  if (key === 'otherConditions') return text.split(';').map((item) => item.trim()).filter(Boolean);
  return text;
}

function cleanRow(row: Record<string, unknown>): Loose {
  const out: Loose = {};
  for (const [key, value] of Object.entries(row)) {
    const cleaned = cleanCell(key.trim(), value);
    if (cleaned !== undefined) out[key.trim()] = cleaned;
  }
  return out;
}

function parseInput(text: string): Loose[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    const parsed = JSON.parse(trimmed);
    // Accept a bare list, or the export file shape { kind, rows }.
    const rows = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.rows) ? parsed.rows : null;
    if (!rows) throw new Error('The JSON must be a list of rows, or an export file with a "rows" list.');
    return rows.filter((row: unknown) => row && typeof row === 'object').map((row: Record<string, unknown>) => cleanRow(row));
  }
  return parseCsv(trimmed).map(cleanRow);
}

type ImportResult = { dryRun: boolean; total: number; ok: number; failed: number; results: Array<{ row: number; ok: boolean; action?: 'created' | 'updated' | 'skipped'; message?: string }> };

export default function ManageImportPage() {
  const canWrite = useCan('data.write');
  const { toast } = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<Kind>('institutions');
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('');
  const [sourceId, setSourceId] = useState('');
  const [preview, setPreview] = useState<{ key: string; result: ImportResult } | null>(null);
  const [final, setFinal] = useState<ImportResult | null>(null);

  const parsed = useMemo(() => {
    try {
      return { rows: parseInput(text), error: null as string | null };
    } catch (error) {
      return { rows: [] as Loose[], error: errorMessage(error, 'Could not read the data.') };
    }
  }, [text]);
  const rows = parsed.rows;
  const needsSource = NEEDS_SOURCE.includes(kind);
  // The dry run only counts for the exact rows, kind and source it checked.
  const runKey = JSON.stringify([kind, sourceId, rows]);
  const checked = preview?.key === runKey ? preview.result : null;

  const resetResults = () => {
    setPreview(null);
    setFinal(null);
  };

  const dryRun = useMutation({
    mutationFn: () => manage.importRows({ kind, rows, sourceId: sourceId || null, dryRun: true }) as Promise<ImportResult>,
    onSuccess: (result) => {
      setPreview({ key: runKey, result });
      setFinal(null);
    },
    onError: (error) => toast({ title: errorMessage(error), variant: 'destructive' }),
  });
  const commit = useAdmWrite(
    () => manage.importRows({ kind, rows, sourceId: sourceId || null, dryRun: false }) as Promise<ImportResult>,
    (result) => `Imported ${result.ok} of ${result.total} rows`,
    (result) => {
      setFinal(result);
      setPreview(null);
    },
  );

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast({ title: 'That file is larger than 5 MB. Split it into smaller files.', variant: 'destructive' });
      return;
    }
    setText(await file.text());
    setFileName(file.name);
    resetResults();
  };

  const exportKind = useMutation({
    mutationFn: ({ exportAs }: { exportAs: 'csv' | 'json' }) => manage.exportRows(kind).then((data) => ({ data, exportAs })),
    onSuccess: ({ data, exportAs }) => {
      const stamp = new Date().toISOString().slice(0, 10);
      if (!data.rows.length) {
        toast({ title: 'There is nothing to export yet.' });
        return;
      }
      if (exportAs === 'csv') downloadCsv(`dolearnn-${kind}-${stamp}.csv`, data.rows);
      else downloadJson(`dolearnn-${kind}-${stamp}.json`, data);
    },
    onError: (error) => toast({ title: errorMessage(error), variant: 'destructive' }),
  });

  const tooMany = rows.length > MAX_ROWS;
  const canCheck = canWrite && rows.length > 0 && !tooMany && (!needsSource || Boolean(sourceId));
  const shown = final ?? checked;

  return (
    <div className="space-y-4">
      <PageTitle title="Import and export" description="Add or update many records at once from a spreadsheet. Every import is checked first; nothing is saved until you confirm." />

      <Card>
        <SectionTitle title="1. What are you importing?" />
        <div className="flex flex-wrap gap-2">
          {KINDS.map((item) => (
            <Chip
              key={item.key}
              active={kind === item.key}
              onClick={() => {
                setKind(item.key);
                resetResults();
              }}
            >
              {item.label}
            </Chip>
          ))}
        </div>
        <details className="mt-4 rounded-xl border border-gray-200 p-3 dark:border-border" open>
          <summary className="min-h-[44px] cursor-pointer py-2 text-sm font-semibold text-gray-900 dark:text-foreground">Expected columns</summary>
          <ul className="mt-1 divide-y divide-gray-100 text-sm dark:divide-border">
            {COLUMNS[kind].map((column) => (
              <li key={column.name} className="flex flex-col gap-0.5 py-2 sm:flex-row sm:gap-3">
                <code className="w-40 flex-none font-mono text-xs font-semibold text-gray-900 dark:text-foreground">
                  {column.name}
                  {column.required && <span className="ml-1 font-sans font-normal text-red-600">required</span>}
                </code>
                <span className="text-xs text-gray-600 dark:text-muted-foreground">{column.note}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-gray-500">Put the column names in the first row. Empty cells are left out. Existing records with the same name are updated instead of duplicated.</p>
        </details>
      </Card>

      <Card>
        <SectionTitle title="2. Add the rows" description={`A .csv or .json file, or paste CSV below. Up to ${MAX_ROWS} rows at a time.`} />
        <input
          ref={fileInput}
          type="file"
          accept=".csv,.json,text/csv,application/json"
          className="sr-only"
          onChange={(event) => {
            void onFile(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
        <Button variant="secondary" block className="sm:w-auto" onClick={() => fileInput.current?.click()}>
          <FileUp className="h-4 w-4" aria-hidden /> Choose a file
        </Button>
        {fileName && <p className="mt-2 text-xs text-gray-500">Loaded {fileName}</p>}
        <Field label="Or paste CSV" className="mt-3">
          <Textarea
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setFileName('');
              resetResults();
            }}
            className="min-h-[160px] font-mono text-xs"
            placeholder={COLUMNS[kind].map((column) => column.name).join(',')}
            spellCheck={false}
          />
        </Field>
        <div className="mt-2 text-sm">
          {parsed.error ? (
            <Notice tone="danger">{parsed.error}</Notice>
          ) : tooMany ? (
            <Notice tone="warning">That is {rows.length} rows. Split it into files of {MAX_ROWS} rows or fewer.</Notice>
          ) : rows.length ? (
            <p className="text-gray-600 dark:text-muted-foreground">
              <span className="font-display font-semibold tabular-nums text-gray-950 dark:text-foreground">{rows.length}</span> {rows.length === 1 ? 'row' : 'rows'} ready
            </p>
          ) : null}
        </div>
      </Card>

      <Card>
        <SectionTitle title="3. Where does this data come from?" />
        <SourcePicker
          value={sourceId}
          onChange={(value) => {
            setSourceId(value);
            resetResults();
          }}
          required={needsSource}
        />
        {needsSource && <p className="mt-2 text-xs text-gray-500">Cut-offs and requirements must cite a source. Imported records start as not verified.</p>}
      </Card>

      <Card>
        <SectionTitle title="4. Check, then import" />
        {!canWrite && <Notice tone="warning">Your role can view data but not import it.</Notice>}
        <div className="grid gap-2 sm:flex">
          <Button variant="secondary" loading={dryRun.isPending} disabled={!canCheck} onClick={() => dryRun.mutate()}>
            Check {rows.length || ''} {rows.length === 1 ? 'row' : 'rows'}
          </Button>
          <Button loading={commit.isPending} disabled={!canCheck || !checked || checked.ok === 0} onClick={() => commit.mutate(undefined)}>
            <Upload className="h-4 w-4" aria-hidden /> Import {checked ? checked.ok : rows.length} {(checked ? checked.ok : rows.length) === 1 ? 'row' : 'rows'}
          </Button>
        </div>
        {!checked && !final && rows.length > 0 && <p className="mt-2 text-xs text-gray-500">Check the rows first. The import button turns on after a successful check of these exact rows.</p>}
        {checked && checked.failed > 0 && checked.ok > 0 && <p className="mt-2 text-xs text-gray-500">Rows with problems are skipped. Fix them and import them again later.</p>}

        {shown && (
          <div className="mt-4">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <StatusPill tone={shown.dryRun ? 'blue' : 'green'}>{shown.dryRun ? 'Check only, nothing saved' : 'Imported'}</StatusPill>
              <span className="text-sm text-gray-700 dark:text-foreground">
                <span className="font-display font-semibold tabular-nums">{shown.ok}</span> fine ·{' '}
                <span className={cn('font-display font-semibold tabular-nums', shown.failed > 0 && 'text-red-600')}>{shown.failed}</span> with problems ·{' '}
                <span className="font-display font-semibold tabular-nums">{shown.total}</span> total
              </span>
            </div>
            <ul className="max-h-[420px] divide-y divide-gray-100 overflow-y-auto rounded-xl border border-gray-200 dark:divide-border dark:border-border">
              {shown.results.map((result) => (
                <li key={result.row} className="flex items-start gap-2.5 px-3 py-2.5 text-sm">
                  {result.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 flex-none text-emerald-600" aria-label="Fine" /> : <XCircle className="mt-0.5 h-4 w-4 flex-none text-red-600" aria-label="Problem" />}
                  <span className="w-14 flex-none font-display tabular-nums text-gray-500">Row {result.row}</span>
                  <span className="min-w-0 break-words text-gray-800 dark:text-foreground">
                    {result.action ? <span className="font-medium">{actionText(result.action, shown.dryRun)}</span> : null}
                    {result.action && result.message ? ' · ' : ''}
                    {result.message}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      <Card>
        <SectionTitle title="Export" description="Download what is saved now, for checking or editing in a spreadsheet." />
        <Field label="What to export">
          <Select
            value={kind}
            onChange={(event) => {
              setKind(event.target.value as Kind);
              resetResults();
            }}
          >
            {KINDS.map((item) => (
              <option key={item.key} value={item.key}>
                {item.label}
              </option>
            ))}
          </Select>
        </Field>
        <div className="mt-3 grid gap-2 sm:flex">
          <Button variant="secondary" loading={exportKind.isPending && exportKind.variables?.exportAs === 'csv'} onClick={() => exportKind.mutate({ exportAs: 'csv' })}>
            <Download className="h-4 w-4" aria-hidden /> Download CSV
          </Button>
          <Button variant="secondary" loading={exportKind.isPending && exportKind.variables?.exportAs === 'json'} onClick={() => exportKind.mutate({ exportAs: 'json' })}>
            <Download className="h-4 w-4" aria-hidden /> Download JSON
          </Button>
        </div>
      </Card>
    </div>
  );
}

function actionText(action: 'created' | 'updated' | 'skipped', dryRun: boolean) {
  if (dryRun) return action === 'created' ? 'Would add' : action === 'updated' ? 'Would update' : 'Would skip';
  return action === 'created' ? 'Added' : action === 'updated' ? 'Updated' : 'Skipped';
}
