import { useId } from 'react';

interface Props<T extends string> {
  label: string;
  /** Only read out, for a choice that explains itself. */
  quiet?: boolean;
  options: readonly (readonly [T, string])[];
  value: T | undefined;
  change: (value: T | undefined) => void;
  /** Tapping the chosen one again takes the choice back. */
  optional?: boolean;
}

/** One of a few, as chips. */
export function Choice<T extends string>({ label, quiet, options, value, change, optional }: Props<T>) {
  const id = useId();
  return (
    <div className="choice" role="group" aria-label={quiet ? label : undefined} aria-labelledby={quiet ? undefined : id}>
      {!quiet && (
        <p className="field" id={id}>
          {label}
        </p>
      )}
      <div className="chips">
        {options.map(([one, words]) => (
          <button
            key={one}
            type="button"
            className="chip"
            aria-pressed={one === value}
            onClick={() => change(optional && one === value ? undefined : one)}
          >
            {words}
          </button>
        ))}
      </div>
    </div>
  );
}
