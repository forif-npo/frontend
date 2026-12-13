"use client";
import { useState } from "react";
import { Info } from "lucide-react";
import { useCalendar } from "@big-calendar/calendar/contexts/calendar-context";
import { Button } from "@big-calendar/components/ui/button";
import { TimeInput } from "@big-calendar/components/ui/time-input";
import type { TimeValue } from "react-aria-components";

export function ChangeVisibleHoursInput() {
  const { visibleHours, setVisibleHours } = useCalendar();

  const [from, setFrom] = useState<{ hour: number; minute: number }>({
    hour: visibleHours.from,
    minute: 0,
  });
  const [to, setTo] = useState<{ hour: number; minute: number }>({
    hour: visibleHours.to,
    minute: 0,
  });

  const handleApply = () => {
    const toHour = to.hour === 0 ? 24 : to.hour;
    setVisibleHours({ from: from.hour, to: toHour });
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <p className="text-sm font-semibold">Change visible hours</p>

      </div>
      <p className="text-muted-foreground flex items-start gap-2 text-xs">
        <Info className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
        Events outside this range automatically expand the visible hours to
        include them.
      </p>

      <div className="flex items-center gap-4">
        <p>From</p>
        <TimeInput
          id="start-time"
          hourCycle={12}
          granularity="hour"
          value={from as TimeValue}
          onChange={setFrom as (value: TimeValue | null) => void}
        />
        <p>To</p>
        <TimeInput
          id="end-time"
          hourCycle={12}
          granularity="hour"
          value={to as TimeValue}
          onChange={setTo as (value: TimeValue | null) => void}
        />
      </div>

      <Button className="mt-4 w-fit" onClick={handleApply}>
        Apply
      </Button>
    </div>
  );
}
