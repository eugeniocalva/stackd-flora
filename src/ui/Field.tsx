import type { InputHTMLAttributes, Ref } from 'react';

interface TextProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value'> {
  ref?: Ref<HTMLInputElement>;
  label: string;
  note?: string;
  wrong?: string;
  value: string | undefined;
  set: (value: string) => void;
}

/** One line of text, with a hint below it or what is wrong with it. */
export function TextField({ ref, label, note, wrong, value, set, ...rest }: TextProps) {
  return (
    <div>
      <label className="field">
        {label}
        <input
          ref={ref}
          className="input"
          value={value ?? ''}
          maxLength={80}
          autoComplete="off"
          enterKeyHint="done"
          aria-invalid={!!wrong}
          onChange={(event) => set(event.target.value)}
          {...rest}
        />
      </label>
      {(wrong ?? note) && (
        <p className={wrong ? 'wrong' : 'note'} role={wrong ? 'alert' : undefined}>
          {wrong ?? note}
        </p>
      )}
    </div>
  );
}

/** A day, and never one after `max`: the iPhone's own calendar may still offer those. */
export function DayField({ label, value, max, set }: { label: string; value: string | undefined; max: string; set: (day: string | undefined) => void }) {
  return (
    <label className="field">
      {label}
      <input className="input" type="date" value={value ?? ''} max={max} onChange={({ target: { value: day } }) => set(day > max ? max : day || undefined)} />
    </label>
  );
}
