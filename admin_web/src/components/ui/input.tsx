import type {
  InputHTMLAttributes,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';
import { Children, isValidElement, useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, ChevronDown } from 'lucide-react';

import { cn } from '@/lib/utils';

const fieldBase =
  'w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-card)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[#2563eb] focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 disabled:opacity-50 transition-colors';

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(fieldBase, 'h-10 px-3.5', className)} {...props} />;
}

export function Select({ id, className, children, value, defaultValue, onChange, onInvalid, disabled, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  const nativeRef = useRef<HTMLSelectElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const options = Children.toArray(children).filter((child) => isValidElement<{ value?: string | number; children?: ReactNode; disabled?: boolean }>(child) && child.type === 'option') as React.ReactElement<{ value?: string | number; children?: ReactNode; disabled?: boolean }>[];
  const selectedValue = String(value ?? defaultValue ?? options[0]?.props.value ?? '');
  const selectedIndex = Math.max(0, options.findIndex((option) => String(option.props.value ?? option.props.children ?? '') === selectedValue));
  const selectedOption = options[selectedIndex];

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: MouseEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setOpen(false);
    };
    const closeEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setOpen(false); buttonRef.current?.focus(); }
    };
    document.addEventListener('mousedown', closeOutside);
    document.addEventListener('keydown', closeEscape);
    return () => {
      document.removeEventListener('mousedown', closeOutside);
      document.removeEventListener('keydown', closeEscape);
    };
  }, [open]);

  const choose = (option: typeof options[number]) => {
    if (option.props.disabled || disabled || !nativeRef.current) return;
    nativeRef.current.value = String(option.props.value ?? option.props.children ?? '');
    nativeRef.current.dispatchEvent(new Event('change', { bubbles: true }));
    setOpen(false);
    buttonRef.current?.focus();
  };

  return <div ref={rootRef} className={cn('relative', className)}>
    <select
      {...props}
      id={id ? `${id}-native` : undefined}
      ref={nativeRef}
      value={value}
      defaultValue={defaultValue}
      onChange={onChange}
      onInvalid={(event) => { onInvalid?.(event); buttonRef.current?.focus(); setOpen(true); }}
      disabled={disabled}
      tabIndex={-1}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
    >{children}</select>
    <button
      ref={buttonRef}
      id={id}
      type="button"
      aria-label={props['aria-label'] ?? selectedValue}
      aria-haspopup="listbox"
      aria-expanded={open}
      disabled={disabled}
      onClick={() => { setActiveIndex(selectedIndex); setOpen((current) => !current); }}
      onKeyDown={(event) => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          if (options.length === 0) return;
          const direction = event.key === 'ArrowDown' ? 1 : -1;
          const next = (activeIndex + direction + options.length) % options.length;
          setActiveIndex(next);
          if (open) choose(options[next]!); else setOpen(true);
        } else if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          if (open) choose(options[activeIndex]!); else setOpen(true);
        }
      }}
      className={cn(fieldBase, 'flex h-10 w-full items-center justify-between gap-3 px-3 text-left shadow-sm transition-all duration-200 ease-out hover:border-blue-400 hover:shadow-md hover:shadow-blue-500/5 focus-visible:ring-2 focus-visible:ring-blue-500/30 disabled:cursor-not-allowed disabled:opacity-50', className, open && 'border-blue-500 ring-2 ring-blue-500/15')}
    >
      <span className="min-w-0 truncate">{selectedOption?.props.children ?? selectedValue}</span>
      <ChevronDown className={cn('h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform duration-200', open && 'rotate-180 text-blue-600')} />
    </button>
    <div role="listbox" aria-hidden={!open} className={cn('absolute inset-x-0 top-[calc(100%+6px)] z-50 origin-top rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-1.5 shadow-xl shadow-slate-950/10 transition-all duration-200 ease-out motion-reduce:transition-none', open ? 'visible translate-y-0 scale-100 opacity-100' : 'invisible -translate-y-1 scale-[0.98] opacity-0')}>
      <div className="max-h-64 space-y-0.5 overflow-y-auto">
        {options.map((option, index) => {
          const optionValue = String(option.props.value ?? option.props.children ?? '');
          const selected = optionValue === selectedValue;
          return <button key={option.key ?? optionValue} type="button" role="option" aria-selected={selected} tabIndex={open ? 0 : -1} disabled={option.props.disabled} onMouseEnter={() => setActiveIndex(index)} onClick={() => choose(option)} className={cn('flex min-h-9 w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-all duration-150 hover:translate-x-0.5 disabled:opacity-40', selected ? 'bg-blue-50 text-blue-800 dark:bg-blue-950/40 dark:text-blue-200' : 'text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]')}>
            <span className="min-w-0 truncate">{option.props.children}</span>
            {selected && <Check className="h-4 w-4 shrink-0 text-blue-600" />}
          </button>;
        })}
      </div>
    </div>
  </div>;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(fieldBase, 'min-h-[88px] px-3.5 py-2.5', className)} {...props} />;
}
