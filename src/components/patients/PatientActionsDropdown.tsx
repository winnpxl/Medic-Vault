import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { DotsThree as MoreHorizontal, Eye, PencilSimple as Edit, CheckCircle, Archive, Trash as Trash2 } from '@phosphor-icons/react';
import { Patient } from '../../types';

interface PatientActionsDropdownProps {
  patient: Patient;
  onSelect: (patient: Patient) => void;
  onEdit: () => void;
  onCheckStatus: () => void;
  onArchive: () => void;
  onDelete: () => void;
}

export function PatientActionsDropdown({ patient, onSelect, onEdit, onCheckStatus, onArchive, onDelete }: PatientActionsDropdownProps) {
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();
  const close = () => { setPosition(null); trigger.current?.focus(); };
  useEffect(() => {
    if (!position) return;
    panel.current?.querySelector<HTMLButtonElement>('button')?.focus();
    const dismiss = (event: Event) => {
      if (event.type === 'resize' || (event.type === 'scroll' && !panel.current?.contains(event.target as Node))) setPosition(null);
      else if (event.type === 'pointerdown' && !panel.current?.contains(event.target as Node) && !trigger.current?.contains(event.target as Node)) setPosition(null);
    };
    window.addEventListener('resize', dismiss);
    window.addEventListener('scroll', dismiss, true);
    document.addEventListener('pointerdown', dismiss);
    return () => {
      window.removeEventListener('resize', dismiss);
      window.removeEventListener('scroll', dismiss, true);
      document.removeEventListener('pointerdown', dismiss);
    };
  }, [position]);
  const items = [
    { label: 'View details', icon: Eye, action: () => onSelect(patient) },
    { label: 'Edit patient', icon: Edit, action: onEdit },
    { label: 'Check status', icon: CheckCircle, action: onCheckStatus },
    { label: 'Archive patient', icon: Archive, action: onArchive },
    { label: 'Delete patient', icon: Trash2, action: onDelete, danger: true },
  ];
  return (
    <>
      <button ref={trigger} type="button" aria-label={`Actions for ${patient.name}`} aria-expanded={!!position} aria-controls={position ? id : undefined}
        className="p-2 rounded-lg text-gray-400 hover:bg-white/5 hover:text-white"
        onClick={(event) => {
          event.stopPropagation();
          if (position) { close(); return; }
          const bounds = event.currentTarget.getBoundingClientRect();
          setPosition({ top: Math.max(8, Math.min(bounds.bottom + 4, window.innerHeight - 248)), left: Math.max(8, Math.min(bounds.right - 208, window.innerWidth - 216)) });
        }}><MoreHorizontal className="w-5 h-5" /></button>
      {position && createPortal(
        <div ref={panel} id={id} role="group" aria-label={`Patient actions for ${patient.name}`}
          style={position} className="fixed z-[90] w-52 max-h-[calc(100dvh-16px)] overflow-y-auto rounded-xl border border-white/10 bg-navy-900 p-1 shadow-2xl"
          onKeyDown={(event) => {
            if (event.key === 'Escape') { event.preventDefault(); close(); }
            if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
              event.preventDefault();
              const buttons = Array.from(panel.current?.querySelectorAll<HTMLButtonElement>('button') || []);
              const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
              const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (current + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
              buttons[next]?.focus();
            }
          }} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setPosition(null); }}>
          {items.map(item => <button key={item.label} type="button" className={`w-full flex items-center gap-3 rounded-lg px-3 py-3 text-left text-sm hover:bg-white/5 ${item.danger ? 'text-red-400' : 'text-gray-200'}`}
            onClick={(event) => { event.stopPropagation(); close(); item.action(); }}><item.icon className="w-4 h-4" />{item.label}</button>)}
        </div>, document.body)}
    </>
  );
}
