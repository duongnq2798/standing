import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link } from "react-router";

type Variant = "primary" | "tonal" | "quiet" | "danger";
const base =
  "btn inline-flex items-center justify-center gap-2 min-h-11 rounded-sm px-4 text-small font-medium whitespace-nowrap select-none disabled:cursor-not-allowed disabled:opacity-55";
const variants: Record<Variant, string> = {
  primary: "bg-accent text-accent-ink hover:bg-[#1640c2]",
  tonal: "bg-surface text-ink hover:bg-surface-2 shadow-[inset_0_0_0_1px_var(--color-line)]",
  quiet: "text-ink hover:bg-surface",
  danger: "bg-danger-bg text-danger hover:bg-[#f7dcd7]",
};
export const buttonClass = (v: Variant = "primary", extra = "") => `${base} ${variants[v]} ${extra}`;

export function Button({ variant = "primary", className = "", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button type="button" className={buttonClass(variant, className)} {...rest} />;
}

export function ButtonLink({ to, variant = "primary", className = "", children }: { to: string; variant?: Variant; className?: string; children: ReactNode }) {
  return (
    <Link to={to} className={buttonClass(variant, className)}>
      {children}
    </Link>
  );
}
