export type BusinessHoursInput = {
  timezone: string | null | undefined;
  start: string | null | undefined;
  end: string | null | undefined;
  days: number[] | null | undefined;
  now?: Date;
};

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

function parseMinutes(value: string | null | undefined): number | null {
  if (typeof value !== "string") return null;
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return null;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function parseDays(days: number[] | null | undefined): number[] | null {
  if (!Array.isArray(days) || days.length === 0) return null;
  const normalized = days.filter(
    (day): day is number =>
      typeof day === "number" && Number.isInteger(day) && day >= 0 && day <= 6,
  );
  return normalized.length > 0 ? normalized : null;
}

/**
 * Returns true when `now` falls outside the configured weekly schedule.
 * Invalid or incomplete configurations return false (never treated as away).
 */
export function isOutsideBusinessHours({
  timezone,
  start,
  end,
  days,
  now = new Date(),
}: BusinessHoursInput): boolean {
  if (typeof timezone !== "string" || timezone.trim().length === 0) return false;
  const startMinutes = parseMinutes(start);
  const endMinutes = parseMinutes(end);
  if (startMinutes === null || endMinutes === null || startMinutes === endMinutes) return false;
  const validDays = parseDays(days);
  if (!validDays) return false;

  let parts: Intl.DateTimeFormatPart[];
  try {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    parts = formatter.formatToParts(now);
  } catch {
    return false;
  }

  const weekdayToken = parts.find((part) => part.type === "weekday")?.value ?? "";
  const hourValue = Number(parts.find((part) => part.type === "hour")?.value);
  const minuteValue = Number(parts.find((part) => part.type === "minute")?.value);
  const weekday = WEEKDAY_INDEX[weekdayToken];
  if (weekday === undefined || !Number.isInteger(hourValue) || !Number.isInteger(minuteValue)) {
    return false;
  }

  if (!validDays.includes(weekday)) return true;

  const localMinutes = hourValue * 60 + minuteValue;
  const open =
    startMinutes < endMinutes
      ? localMinutes >= startMinutes && localMinutes < endMinutes
      : localMinutes >= startMinutes || localMinutes < endMinutes;

  return !open;
}
