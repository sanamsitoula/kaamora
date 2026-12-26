import { type ReactNode, useId, useLayoutEffect, useRef } from "react";

/**
 * A native modal dialog: the browser traps focus, closes on Escape and returns
 * focus to the button that opened it. Mount it to open it.
 */
export function Dialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  // A layout effect, because focus only returns if close() runs before React removes the dialog.
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => {
      dialog?.close();
      // The button that opened it may be gone, for example after its row was dealt with.
      // Inside another dialog the page behind is inert, so focus must stay in that dialog.
      if (document.activeElement !== document.body) return;
      const parent = dialog?.parentElement?.closest<HTMLElement>("dialog[open]");
      (parent ?? document.getElementById("main"))?.focus();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      tabIndex={-1}
      aria-labelledby={titleId}
      onCancel={(event) => {
        // A file picker inside the dialog also fires "cancel"; only Escape counts.
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        onClose();
      }}
      className="m-auto max-h-[90dvh] w-[min(36rem,calc(100vw-2rem))] overflow-y-auto rounded-ticket border border-line bg-surface p-5 text-ink"
    >
      <h2 id={titleId} className="mb-4 text-xl font-bold">
        {title}
      </h2>
      {children}
    </dialog>
  );
}
