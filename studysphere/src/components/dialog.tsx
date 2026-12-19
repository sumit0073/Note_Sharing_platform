"use client";
import { useRef } from "react";
export function Dialog({
  label,
  trigger,
  children,
}: {
  label: string;
  trigger: React.ReactNode;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" onClick={() => ref.current?.showModal()}>
        {trigger}
      </button>
      <dialog
        ref={ref}
        aria-label={label}
        onClick={(e) => {
          if (e.target === e.currentTarget) ref.current?.close();
        }}
        className="m-auto max-h-[90dvh] w-[min(94vw,680px)] overflow-y-auto rounded-3xl border bg-paper p-0 text-ink shadow-2xl backdrop:bg-ink/35"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-paper px-5 py-4">
          <h2 className="font-serif text-xl">{label}</h2>
          <button
            type="button"
            aria-label="Close"
            onClick={() => ref.current?.close()}
            className="rounded-full border px-3 py-1"
          >
            ×
          </button>
        </div>
        <div className="p-5">{children}</div>
      </dialog>
    </>
  );
}
