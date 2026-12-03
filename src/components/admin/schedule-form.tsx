'use client';

import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { zonedDateTimeToUtc } from '@/lib/timezone';

export function ScheduleForm({
  action,
  initialValue,
  timeZone,
  submitLabel,
}: {
  action: (formData: FormData) => void | Promise<void>;
  initialValue: string;
  timeZone: string;
  submitLabel: string;
}) {
  const inputId = useId();
  const [value, setValue] = useState(initialValue);
  const iso = zonedDateTimeToUtc(value, timeZone)?.toISOString() ?? '';

  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <div className="flex min-w-60 flex-1 flex-col gap-1.5">
        <label htmlFor={inputId} className="text-xs text-muted">
          Fecha y hora ({timeZone})
        </label>
        <Input
          id={inputId}
          type="datetime-local"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          required
        />
      </div>
      <input type="hidden" name="publishedAt" value={iso} />
      <Button
        type="submit"
        disabled={!iso}
        className="h-10 bg-surface-raised text-ink ring-1 ring-line hover:bg-accent-soft"
      >
        {submitLabel}
      </Button>
    </form>
  );
}
