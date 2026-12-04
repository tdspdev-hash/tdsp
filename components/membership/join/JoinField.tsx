"use client";

import type { ReactNode } from "react";
import { useFormContext } from "react-hook-form";
import type { RegisterValues } from "@/lib/validation/auth";
import ui from "../../ui.module.css";
import lg from "../../account/LoginContent.module.css";

export type FieldAttrs = { id: string; "aria-required"?: true; "aria-invalid"?: "true"; "aria-describedby"?: string };

/** Label + bordered control + inline error for one registration field. Required unless `optional` text is given. */
export function JoinField({ id, label, icon, optional, help, children }: {
  id: keyof RegisterValues;
  label: string;
  icon?: ReactNode;
  optional?: string;
  help?: string;
  children: (attrs: FieldAttrs) => ReactNode;
}) {
  const { formState: { errors } } = useFormContext<RegisterValues>();
  const error = errors[id]?.message as string | undefined;
  const attrs: FieldAttrs = {
    id,
    ...(optional ? {} : { "aria-required": true as const }),
    "aria-invalid": error ? "true" : undefined,
    "aria-describedby": error ? `${id}-error` : undefined,
  };
  return (
    <div className={lg.field}>
      <label htmlFor={id}>
        {label}{" "}
        {optional ? <span className={ui.optional}>({optional})</span> : <span className={lg.star} aria-hidden="true">*</span>}
      </label>
      <span className={`${lg.control} ${error ? lg.invalid : ""}`}>{icon}{children(attrs)}</span>
      {help && !error && <p className={ui.hint}>{help}</p>}
      {error && <p id={`${id}-error`} role="alert" className={lg.error}>{error}</p>}
    </div>
  );
}
