'use client';

import { ArrowUp, LoaderCircle } from 'lucide-react';
import { useState, type FormEvent, type KeyboardEvent } from 'react';
import { cn } from '@/lib/utils';

export interface PromptInputProps {
  onSubmit: (message: string) => void | Promise<void>;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
}

/** Compact editor chat composer. AI provider/model selection follows workspace AI settings. */
export function PromptInput({ onSubmit, disabled = false, placeholder = 'Ask to edit this PDF…', className }: PromptInputProps) {
  const [value, setValue] = useState('');
  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    const message = value.trim();
    if (!message || disabled) return;
    setValue('');
    void onSubmit(message);
  };
  const keyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  };
  return (
    <form onSubmit={submit} className={cn('rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-card)] p-2 shadow-sm focus-within:border-[#2563eb]/50', className)}>
      <textarea
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={keyDown}
        rows={2}
        maxLength={4000}
        disabled={disabled}
        placeholder={placeholder}
        aria-label="Message the PDF assistant"
        className="max-h-32 min-h-12 w-full resize-y bg-transparent px-2 py-1.5 text-[13px] leading-5 outline-none placeholder:text-[var(--text-muted)] disabled:opacity-60"
      />
      <div className="flex items-center justify-between px-1">
        <span className="text-[10px] text-[var(--text-muted)]">Enter to send · Shift+Enter for a new line</span>
        <button type="submit" disabled={disabled || !value.trim()} aria-label="Send message" className="flex size-8 items-center justify-center rounded-xl bg-[#2563eb] text-white transition hover:bg-[#1d4ed8] disabled:opacity-40">
          {disabled ? <LoaderCircle className="size-4 animate-spin" /> : <ArrowUp className="size-4" />}
        </button>
      </div>
    </form>
  );
}
