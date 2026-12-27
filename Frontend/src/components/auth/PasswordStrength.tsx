'use client';

import { Check, Circle } from 'lucide-react';
import { getPasswordStrength } from '@/features/auth/schemas/auth.schemas';

export function PasswordStrength({ password }: { password: string }) {
  const { score, label } = getPasswordStrength(password);
  const requirements = [
    { met: password.length >= 15, text: 'At least 15 characters' },
    { met: /[a-z]/.test(password) && /[A-Z]/.test(password), text: 'Upper & lowercase letters' },
    { met: /\d/.test(password), text: 'At least one number' },
  ];

  const barColor =
    score <= 1 ? 'bg-destructive' : score === 2 ? 'bg-warning' : 'bg-success';

  return (
    <div className="space-y-2 pt-0.5">
      <div className="flex items-center justify-between text-[12px]">
        <span className="text-muted-foreground">Password strength</span>
        <span className="font-medium text-foreground">{label}</span>
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {[1, 2, 3, 4].map((level) => (
          <div
            key={level}
            className={`h-1 rounded-full transition-all duration-300 ${
              score >= level ? barColor : 'bg-surface-muted'
            }`}
          />
        ))}
      </div>
      <ul className="space-y-1">
        {requirements.map((req) => (
          <li
            key={req.text}
            className={`flex items-center gap-1.5 text-[12px] ${
              req.met ? 'text-success' : 'text-muted-foreground'
            }`}
          >
            {req.met ? <Check className="h-3 w-3" /> : <Circle className="h-2.5 w-2.5" />}
            <span>{req.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
