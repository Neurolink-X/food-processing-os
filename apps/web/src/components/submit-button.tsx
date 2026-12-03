"use client";

import { useFormStatus } from "react-dom";

export function SubmitButton({ label, waiting }: { label: string; waiting: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="language-link w-fit font-semibold disabled:opacity-60" disabled={pending}>
      {pending ? waiting : label}
    </button>
  );
}
