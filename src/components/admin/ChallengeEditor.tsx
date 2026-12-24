'use client';

import { useState, type FormEvent } from 'react';
import { buttonClass, inputClass } from './styles';
import { useAdminAction } from './useAdminAction';

interface EditorValues {
  title: string;
  topic: string;
  summary: string;
  reason: string;
  learningGoal: string;
  explanation: string;
  /** One "Label | URL" per line. */
  sources: string;
  rawText: string;
}

const FIELDS: { name: keyof EditorValues; label: string; rows: number; max?: number; min?: number; hint?: string; mono?: boolean }[] = [
  { name: 'title', label: 'Title', rows: 1, min: 3, max: 120 },
  { name: 'topic', label: 'Topic', rows: 1, min: 1, max: 80 },
  { name: 'summary', label: 'Summary', rows: 3, min: 10, max: 500 },
  { name: 'reason', label: 'Why this problem matters', rows: 3, max: 2000 },
  { name: 'learningGoal', label: 'Practice goal', rows: 2, max: 500 },
  { name: 'explanation', label: 'Author explanation', rows: 5, max: 8000, hint: 'Solvers see this after they pass.' },
  { name: 'sources', label: 'Source links', rows: 3, hint: 'One per line: Label | https://...', mono: true },
  {
    name: 'rawText', label: 'Challenge text', rows: 28, min: 1, max: 300_000, mono: true,
    hint: 'Task, files, tests and reference solution. Keep the ---TAG--- lines. People who already started keep their saved code.',
  },
];

function parseSources(text: string) {
  return text.split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
    const cut = line.lastIndexOf(' | ');
    return cut === -1 ? { label: '', url: line } : { label: line.slice(0, cut).trim(), url: line.slice(cut + 3).trim() };
  });
}

export default function ChallengeEditor({ id, initial }: { id: string; initial: EditorValues }) {
  const [values, setValues] = useState(initial);
  const { busy, error, run } = useAdminAction();
  const changed = FIELDS.filter(({ name }) => values[name] !== initial[name]).map(({ name }) => name);

  async function save(event: FormEvent) {
    event.preventDefault();
    // Only changed fields are sent, so saving a typo in the title never rewrites the challenge text.
    const body = Object.fromEntries(changed.map((name) => [name, name === 'sources' ? parseSources(values.sources) : values[name]]));
    await run(`/api/admin/challenges/${id}`, 'PATCH', body);
  }

  return (
    <form onSubmit={(event) => void save(event)} className="max-w-4xl space-y-6">
      {FIELDS.map((field) => {
        const shared = {
          id: `edit-${field.name}`,
          value: values[field.name],
          minLength: field.min,
          maxLength: field.max,
          required: Boolean(field.min),
          disabled: busy,
          'aria-describedby': field.hint ? `hint-${field.name}` : undefined,
          className: `${inputClass} ${field.mono ? 'font-mono' : ''}`,
          onChange: (event: { target: { value: string } }) => setValues({ ...values, [field.name]: event.target.value }),
        };
        return (
          <div key={field.name}>
            <label htmlFor={shared.id} className="mb-1 block font-medium">{field.label}</label>
            {field.hint && <p id={`hint-${field.name}`} className="mb-2 text-sm text-secondary">{field.hint}</p>}
            {field.rows === 1 ? <input {...shared} /> : <textarea {...shared} rows={field.rows} spellCheck={!field.mono} />}
          </div>
        );
      })}
      {error && <p role="alert" className="text-status-fail">{error}</p>}
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={busy || changed.length === 0} className="btn-primary font-medium disabled:cursor-not-allowed disabled:opacity-50">
          {busy ? 'Saving...' : 'Save changes'}
        </button>
        {changed.length > 0 && !busy && <button type="button" className={buttonClass} onClick={() => setValues(initial)}>Undo changes</button>}
        <p role="status" className="text-secondary">{changed.length > 0 ? 'You have unsaved changes.' : 'No unsaved changes.'}</p>
      </div>
    </form>
  );
}
