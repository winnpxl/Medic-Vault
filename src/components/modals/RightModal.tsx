import { useEffect, useId, useRef } from 'react';
import { X } from '@phosphor-icons/react';
import { ModalProps } from '../../types';

export function RightModal({ title, onClose, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useId();
  useEffect(() => {
    const dialog = ref.current;
    const trigger = document.activeElement as HTMLElement | null;
    dialog?.showModal();
    return () => { dialog?.close(); trigger?.focus(); };
  }, []);
  return (
    <dialog ref={ref} aria-labelledby={heading} onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) { const bounds = event.currentTarget.getBoundingClientRect(); if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose(); } }}
      className="workspace-dialog workspace-drawer">
      <div className="flex items-center justify-between gap-4 border-b border-white/10 workspace-dialog-header">
        <h2 id={heading} className="text-lg font-semibold">{title}</h2>
        <button type="button" autoFocus aria-label="Close dialog" onClick={onClose} className="p-2 rounded-lg hover:bg-white/5"><X className="w-5 h-5" /></button>
      </div>
      <div className="overflow-y-auto overscroll-contain workspace-dialog-body">{children}</div>
    </dialog>
  );
}
