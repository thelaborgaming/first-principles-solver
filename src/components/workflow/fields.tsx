import { Field, Select, Textarea } from "@/components/ui";

type Bound = { name: string; value: string; autoComplete: string; onBlur: () => void; onChange: (e: { target: { value: string } }) => void };

export function AreaField({ label, hint, error, bound }: { label: string; hint?: string; error?: string; bound: Bound }) {
  return <Field label={label} hint={hint} error={error}>{(p) => <Textarea {...p} rows={3} {...bound} />}</Field>;
}

export function SelectField({ label, options, bound }: { label: string; options: Record<string, string>; bound: Bound }) {
  return (
    <Field label={label}>{(p) => (
      <Select {...p} {...bound}>{Object.entries(options).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>)}
    </Field>
  );
}
