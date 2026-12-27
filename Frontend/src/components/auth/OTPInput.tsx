'use client';

import { useRef, type ClipboardEvent, type KeyboardEvent } from 'react';

interface OTPInputProps {
  value: string;
  onChange: (value: string) => void;
  onComplete?: (code: string) => void;
  disabled?: boolean;
  error?: boolean;
}

export function OTPInput({ value, onChange, onComplete, disabled, error }: OTPInputProps) {
  const inputsRef = useRef<(HTMLInputElement | null)[]>([]);
  const digits = value.padEnd(6, '').slice(0, 6).split('');

  const updateAt = (index: number, char: string) => {
    const clean = char.replace(/\D/g, '');
    const arr = value.padEnd(6, '').slice(0, 6).split('');
    arr[index] = clean.slice(-1);
    const next = arr.join('').replace(/\s/g, '');
    onChange(next);
    if (clean && index < 5) inputsRef.current[index + 1]?.focus();
    if (next.length === 6 && onComplete) onComplete(next);
  };

  const handleKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputsRef.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputsRef.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      inputsRef.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    onChange(pasted);
    inputsRef.current[Math.min(pasted.length, 5)]?.focus();
    if (pasted.length === 6 && onComplete) onComplete(pasted);
  };

  return (
    <div className="grid grid-cols-6 gap-2" role="group" aria-label="6-digit verification code">
      {Array.from({ length: 6 }).map((_, index) => (
        <input
          key={index}
          ref={(el) => {
            inputsRef.current[index] = el;
          }}
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={1}
          disabled={disabled}
          value={digits[index] === ' ' ? '' : digits[index] || ''}
          onChange={(e) => updateAt(index, e.target.value)}
          onKeyDown={(e) => handleKeyDown(index, e)}
          onPaste={handlePaste}
          aria-label={`Digit ${index + 1}`}
          className={`h-11 w-full rounded-[var(--radius-md)] border bg-surface text-center font-mono text-base font-semibold text-foreground outline-none transition-all duration-150 focus:border-border-focus focus:shadow-[var(--shadow-focus-ring)] disabled:bg-surface-secondary ${
            error ? 'border-destructive' : 'border-input'
          }`}
        />
      ))}
    </div>
  );
}
