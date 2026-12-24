import type { ReactNode } from 'react';
import Link from 'next/link';
import { ADMIN_PAGE_SIZE, adminHref, type RunStatus } from '@/lib/admin/data';
import { languageLabel } from '@/lib/challenges/libraryQuery';
import { buttonClass, inputClass, linkClass } from './styles';
import styles from '@/app/admin/admin.module.css';

export function PageTitle({ title, note, children }: { title: string; note?: string; children?: ReactNode }) {
  return (
    <>
      <header className={`kmc-mint ${styles.title} mb-6`}>
        <h1>{title}</h1>
        {note && <p className="mt-2 max-w-2xl text-secondary">{note}</p>}
      </header>
      {children && <div className="mb-6">{children}</div>}
    </>
  );
}

type Params = Record<string, string | number | undefined>;

/** A row of links that change one filter and keep the others. */
export function FilterLinks({ label, path, params, name, value, options }: {
  label: string;
  path: string;
  params: Params;
  name: string;
  value: string;
  options: readonly (readonly [value: string, label: string])[];
}) {
  return (
    <nav aria-label={label} className="flex flex-wrap items-center">
      {options.map(([option, text]) => (
        <Link
          key={option}
          href={adminHref(path, { ...params, page: undefined, [name]: option })}
          aria-current={option === value ? 'true' : undefined}
          className="inline-flex min-h-11 items-center px-3 text-secondary hover:text-foreground aria-[current=true]:bg-selected aria-[current=true]:text-foreground"
        >
          {text}
        </Link>
      ))}
    </nav>
  );
}

export function SearchForm({ path, params, value, label }: { path: string; params: Params; value: string; label: string }) {
  return (
    <form action={path} role="search" className="flex w-full max-w-md gap-2">
      {Object.entries(params).map(([key, kept]) =>
        kept && key !== 'q' && key !== 'page' ? <input key={key} type="hidden" name={key} value={kept} /> : null
      )}
      <input key={value} type="search" name="q" defaultValue={value} maxLength={100} aria-label={label} placeholder={label} className={inputClass} />
      <button type="submit" className={buttonClass}>Search</button>
    </form>
  );
}

export function Pager({ path, params, page, total }: { path: string; params: Params; page: number; total: number }) {
  const last = Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE));
  if (last === 1 && page === 1) return null;
  return (
    <nav aria-label="Pages" className="mt-6 flex flex-wrap items-center gap-4">
      {page > 1 && <Link className={buttonClass} href={adminHref(path, { ...params, page: Math.min(page - 1, last) })}>Previous</Link>}
      <span className="text-secondary tabular-nums">Page {page} of {last}</span>
      {page < last && <Link className={buttonClass} href={adminHref(path, { ...params, page: page + 1 })}>Next</Link>}
    </nav>
  );
}

export interface Column<T> {
  label: string;
  number?: boolean;
  cell: (row: T) => ReactNode;
}

export function DataTable<T>({ caption, columns, rows, rowKey, empty }: {
  caption: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T, index: number) => string;
  empty: string;
}) {
  if (rows.length === 0) return <p className="border-t border-border-subtle py-6 text-secondary">{empty}</p>;
  return (
    <table className={styles.table}>
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr>
          {columns.map((column) => (
            <th key={column.label} scope="col" className={column.number ? styles.number : undefined}>{column.label}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={rowKey(row, index)}>
            {columns.map((column) => (
              <td key={column.label} data-label={column.label} className={column.number ? styles.number : undefined}>
                <div>{column.cell(row)}</div>
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Stats({ label, items }: { label: string; items: { name: string; value: number; note?: string }[] }) {
  return (
    <dl aria-label={label} className={styles.stats}>
      {items.map((item) => (
        <div key={item.name}>
          <dt>{item.name}</dt>
          <dd>{item.value.toLocaleString('en-US')}</dd>
          {item.note && <dd>{item.note}</dd>}
        </div>
      ))}
    </dl>
  );
}

export function ChallengeTitle({ id, title }: { id: string; title: string | null }) {
  if (title === null) return <span className="text-secondary">Private challenge</span>;
  return <Link href={`/admin/challenges/${id}`} className={linkClass}>{title}</Link>;
}

export function UserLink({ id, name }: { id: string; name: string }) {
  return <Link href={`/admin/users/${id}`} className={linkClass}>{name}</Link>;
}

const RUN_STATUS: Record<RunStatus, string> = {
  finished: 'Finished',
  gave_up: 'Gave up',
  left: 'Left',
  in_progress: 'In progress',
};

export const runStatusLabel = (status: RunStatus) => RUN_STATUS[status];

/** The site's spelling of a language; ones it does not know get a capital first letter. */
export function languageName(language: string): string {
  const known = languageLabel(language);
  return known ? known.charAt(0).toUpperCase() + known.slice(1) : 'Unknown';
}
