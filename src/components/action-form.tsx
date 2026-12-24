"use client";

import { startTransition, useActionState, useState } from "react";
import type { FormState } from "@/app/admin/actions";

/** Formularz akcji serwerowej, który po błędzie zachowuje wpisane wartości. */
export function ActionForm({
  action, submit, pending: busy, children, className, danger, maxBytes,
}: {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  submit: string;
  pending: string;
  children?: React.ReactNode;
  className?: string;
  danger?: boolean;
  /** łączny limit wielkości plików */
  maxBytes?: number;
}) {
  const [state, run, pending] = useActionState(action, null);
  const [tooBig, setTooBig] = useState(false);
  const error = tooBig ? "Pliki są razem za duże (limit 4 MB). Wgraj je po jednym do tej samej edycji." : state?.error;
  return (
    <form
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const size = [...form.values()].reduce((n, v) => n + (v instanceof File ? v.size : 0), 0);
        const over = maxBytes != null && size > maxBytes;
        setTooBig(over);
        if (!over) startTransition(() => run(form));
      }}
    >
      {children}
      {error && (
        <p role="alert" className="rounded-lg border border-coral bg-coral/15 px-3 py-2">
          {error}
        </p>
      )}
      <button disabled={pending} className={`btn ${danger ? "bg-[#a8321a] hover:bg-[#8a2814]" : ""}`}>
        {pending ? busy : submit}
      </button>
    </form>
  );
}
