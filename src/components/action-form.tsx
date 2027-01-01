"use client";

import { useActionState } from "react";
import type { ReactNode } from "react";
import type { ActionResult } from "@/lib/action-result";

interface ActionFormProps {
  action: (formData: FormData) => Promise<ActionResult>;
  /** Hidden values sent with the form. */
  values?: Record<string, string | number>;
  label: string;
  pendingLabel: string;
  variant?: "primary" | "secondary" | "danger" | "text-danger";
  /** Asks this question before running the action. */
  confirm?: string;
  children?: ReactNode;
}

/** A form with one button that runs a server action and shows its error, if any. */
export function ActionForm({
  action,
  values = {},
  label,
  pendingLabel,
  variant = "primary",
  confirm,
  children,
}: ActionFormProps) {
  const [result, formAction, isPending] = useActionState<ActionResult, FormData>(
    (_previous, formData) => action(formData),
    {},
  );
  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (confirm && !window.confirm(confirm)) event.preventDefault();
      }}
    >
      {Object.entries(values).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      {children}
      <button className={variant === "text-danger" ? "link text-danger!" : `btn btn-${variant}`} disabled={isPending}>
        {isPending ? pendingLabel : label}
      </button>
      {result.error && (
        <p role="alert" className="mt-2 text-sm font-medium text-danger">
          {result.error}
        </p>
      )}
    </form>
  );
}
