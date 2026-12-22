"use client";

import { useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { useFeedback } from "./Feedback";

/** `<form action={…}>` içindeki gönder düğmesi: göndermeden önce onay ister. */
export default function ConfirmButton({
  message,
  confirmLabel,
  danger = true,
  className = "btn btn-danger btn-sm",
  children,
}: {
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const { confirm } = useFeedback();
  const { pending } = useFormStatus();
  return (
    <button
      ref={ref}
      type="button"
      disabled={pending}
      className={className}
      onClick={async () => {
        const form = ref.current?.form;
        if (form && (await confirm({ message, confirmLabel, danger }))) form.requestSubmit();
      }}
    >
      {children}
    </button>
  );
}
