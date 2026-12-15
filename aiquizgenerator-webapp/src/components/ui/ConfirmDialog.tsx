"use client";

import { useEffect, useState } from "react";
import Button from "./Button";

type ConfirmDialogProps = {
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

// Modalni prozor za potvrdu akcije (umesto window.confirm).
// Zatvara se na "Otkaži", klikom pored prozora ili tasterom Escape.
export default function ConfirmDialog({
  message,
  confirmLabel = "Potvrdi",
  danger = true,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onCancel();
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onCancel]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        className="w-full max-w-sm border border-[#242424] bg-[#f4f3ef] p-6 text-[#242424]"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="confirm-dialog-title" className="mb-2 text-lg font-semibold">
          Potvrda
        </h2>
        <p className="mb-6 text-sm">{message}</p>
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onCancel}>
            Otkaži
          </Button>
          <Button
            variant={danger ? "danger" : "primary"}
            onClick={onConfirm}
            autoFocus
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

type ConfirmOptions = {
  confirmLabel?: string;
  danger?: boolean;
};

type PendingConfirm = ConfirmOptions & {
  message: string;
  resolve: (confirmed: boolean) => void;
};

// Hook koji vraća funkciju askConfirm(poruka) -> Promise<boolean>, kao window.confirm,
// i element dialog koji stranica mora da prikaže negde u svom JSX-u.
export function useConfirm() {
  const [pending, setPending] = useState<PendingConfirm | null>(null);

  function askConfirm(message: string, options: ConfirmOptions = {}) {
    return new Promise<boolean>((resolve) => {
      setPending({ message, resolve, ...options });
    });
  }

  function close(confirmed: boolean) {
    pending?.resolve(confirmed);
    setPending(null);
  }

  const dialog = pending ? (
    <ConfirmDialog
      message={pending.message}
      confirmLabel={pending.confirmLabel}
      danger={pending.danger}
      onConfirm={() => close(true)}
      onCancel={() => close(false)}
    />
  ) : null;

  return { askConfirm, dialog };
}
