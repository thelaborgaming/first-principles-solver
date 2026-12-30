import { useId, type ButtonHTMLAttributes, type ComponentPropsWithRef, type ReactNode } from "react";

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ");

const buttonStyles = {
  primary: "bg-primary text-on-primary hover:bg-primary-hover",
  secondary: "border border-control bg-elevated text-ink hover:bg-surface",
  quiet: "text-ink underline underline-offset-4 hover:bg-surface",
};

export function Button({ variant = "primary", className, type = "button", ...props }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof buttonStyles }) {
  return (
    <button
      type={type}
      className={cx("min-h-11 cursor-pointer rounded-button px-5 py-2 font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60", buttonStyles[variant], className)}
      {...props}
    />
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cx("min-w-0 rounded-card border border-line bg-elevated p-4 sm:p-6", className)}>{children}</section>;
}

type ControlProps = { id: string; "aria-invalid": boolean; "aria-describedby": string | undefined };

export function Field({ label, hint, error, children }:
  { label: string; hint?: string; error?: string; children: (p: ControlProps) => ReactNode }) {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="font-semibold">{label}</label>
      {hint && <p id={`${id}-hint`} className="text-muted">{hint}</p>}
      {children({ id, "aria-invalid": Boolean(error), "aria-describedby": describedBy })}
      {error && <p id={`${id}-error`} role="alert"><span aria-hidden="true" className="text-warning">▲ </span>Error: {error}</p>}
    </div>
  );
}

const control = "w-full min-h-11 rounded-button border border-control bg-elevated px-3 py-2 text-base text-ink aria-invalid:border-2";

export const Input = (p: ComponentPropsWithRef<"input">) => <input {...p} className={cx(control, p.className)} />;
export const Textarea = (p: ComponentPropsWithRef<"textarea">) => <textarea rows={4} {...p} className={cx(control, p.className)} />;
export const Select = (p: ComponentPropsWithRef<"select">) => <select {...p} className={cx(control, p.className)} />;

/* Each status has its own shape and a text label, so colour is never the only signal. */
const statuses = {
  verified_fact: { label: "Verified fact", icon: "●", tone: "text-fact" },
  assumption: { label: "Assumption", icon: "◆", tone: "text-assumption" },
  belief: { label: "Belief", icon: "■", tone: "text-secondary" },
  unknown: { label: "Unknown", icon: "○", tone: "text-unknown" },
  validated: { label: "Validated", icon: "✓", tone: "text-success" },
  weak: { label: "Weak", icon: "≈", tone: "text-assumption" },
  rejected: { label: "Rejected", icon: "✕", tone: "text-warning" },
  unverified: { label: "Unverified", icon: "?", tone: "text-unknown" },
  unsupported: { label: "No source", icon: "▲", tone: "text-warning" },
  contradiction: { label: "Contradiction", icon: "▲", tone: "text-warning" },
  missing_evidence: { label: "Missing evidence", icon: "?", tone: "text-assumption" },
  dependency: { label: "Has dependencies", icon: "↳", tone: "text-fact" },
  incomplete: { label: "Truth or root cause missing", icon: "○", tone: "text-unknown" },
  relies_unproven: { label: "Depends on an unverified claim", icon: "▲", tone: "text-warning" },
  relies_rejected: { label: "Depends on a rejected claim", icon: "✕", tone: "text-warning" },
  experiment: { label: "Cheapest experiment", icon: "◎", tone: "text-success" },
  no_reason: { label: "Add a reason", icon: "▲", tone: "text-warning" },
} as const;
export type Status = keyof typeof statuses;

export function StatusBadge({ status }: { status: Status }) {
  const s = statuses[status];
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap rounded-button border border-line bg-surface px-2 py-0.5 text-[0.9375rem]">
      <span aria-hidden="true" className={s.tone}>{s.icon}</span>
      {s.label}
    </span>
  );
}

export function EmptyState({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <h2>{title}</h2>
      <div className="mt-2 flex flex-col items-start gap-4">{children}</div>
    </Card>
  );
}

export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return <p role="status" className="py-8 text-muted">{label}</p>;
}

export function ErrorState({ message, children }: { message: string; children?: ReactNode }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-card border border-control bg-surface p-4">
      <p><span aria-hidden="true" className="text-warning">▲ </span>{message}</p>
      {children}
    </div>
  );
}
