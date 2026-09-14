/**
 * International Time & Ethiopian 12-Hour Time Count Utilities
 * 
 * Key Characteristics:
 * 1. ZERO Server-Time Dependency: All timestamps are grounded in international UTC
 *    and mapped directly to East Africa Time (EAT = UTC+3, Africa/Addis_Ababa, no DST).
 * 2. Ethiopian 12-Hour Count:
 *    - 06:00 EAT (Western) = 12:00 (ጠዋት 12:00)
 *    - 07:00 EAT (Western) = 1:00 (ጠዋት 1:00)
 *    - 12:00 EAT (Western) = 6:00 (ቀን 6:00)
 *    - 18:00 EAT (Western) = 12:00 (ምሽት 12:00)
 *    - 23:00 EAT (Western) = 5:00 (ምሽት 5:00)
 *    - 00:00 EAT (Western) = 6:00 (ሌሊት 6:00)
 */

export const EAT_OFFSET_HOURS = 3;
export const EAT_OFFSET_MS = EAT_OFFSET_HOURS * 60 * 60 * 1000;

export interface EthiopianTimeParts {
  /** 12-hour style Ethiopian count: 1 to 12 */
  ethHour: number;
  /** Minutes formatted with leading zero: "00", "40", etc. */
  minuteStr: string;
  /** Seconds formatted with leading zero: "00", "09", etc. */
  secondStr: string;
  /** 12-hour style time string: "1:00", "5:40", etc. */
  time12h: string;
  /** Amharic period: "ጠዋት" | "ቀን" | "ምሽት" | "ሌሊት" */
  periodAm: "ጠዋት" | "ቀን" | "ምሽት" | "ሌሊት";
  /** English period: "Morning" | "Day" | "Night" */
  periodEn: "Morning" | "Day" | "Night";
  /** Complete Amharic formatted string: e.g. "ጠዋት 1:00", "ምሽት 5:40" */
  formattedAm: string;
  /** Complete English formatted string: e.g. "1:00 Morning", "5:40 Night" */
  formattedEn: string;
  /** International 24h standard in EAT: "07:00", "23:40" */
  western24h: string;
  /** Date string in EAT: "YYYY-MM-DD" */
  dateStr: string;
  /** The UTC Date object */
  utcDate: Date;
}

/**
 * Convert any Date, ISO string, or timestamp into Ethiopian 12-hour count
 * using international UTC+3 (East Africa Time).
 */
export function toEthiopianTime(
  dateInput?: Date | string | number | null
): EthiopianTimeParts {
  const utcDate = dateInput
    ? typeof dateInput === "string" || typeof dateInput === "number"
      ? new Date(dateInput)
      : dateInput
    : new Date();

  // Safety fallback for invalid dates
  const validUtc = isNaN(utcDate.getTime()) ? new Date() : utcDate;

  // Add exactly 3 hours to universal UTC milliseconds
  const eatMs = validUtc.getTime() + EAT_OFFSET_MS;
  const eat = new Date(eatMs);

  const eatYear = eat.getUTCFullYear();
  const eatMonth = eat.getUTCMonth() + 1;
  const eatDay = eat.getUTCDate();
  const eatHours = eat.getUTCHours(); // 0 - 23
  const eatMinutes = eat.getUTCMinutes();
  const eatSeconds = eat.getUTCSeconds();

  // Ethiopian 12-Hour Clock Calculation
  // 6:00 AM -> 12:00, 7:00 AM -> 1:00, 12:00 PM -> 6:00, 18:00 -> 12:00, 23:00 -> 5:00, 00:00 -> 6:00
  let ethHour = (eatHours - 6 + 24) % 12;
  if (ethHour === 0) ethHour = 12;

  let periodAm: "ጠዋት" | "ቀን" | "ምሽት" | "ሌሊት" = "ጠዋት";
  let periodEn: "Morning" | "Day" | "Night" = "Morning";

  if (eatHours >= 6 && eatHours < 12) {
    periodAm = "ጠዋት";
    periodEn = "Morning";
  } else if (eatHours >= 12 && eatHours < 18) {
    periodAm = "ቀን";
    periodEn = "Day";
  } else if (eatHours >= 18 && eatHours <= 23) {
    periodAm = "ምሽት";
    periodEn = "Night";
  } else {
    periodAm = "ሌሊት";
    periodEn = "Night";
  }

  const minuteStr = String(eatMinutes).padStart(2, "0");
  const secondStr = String(eatSeconds).padStart(2, "0");
  const time12h = `${ethHour}:${minuteStr}`;
  const formattedAm = `${periodAm} ${time12h}`;
  const formattedEn = `${time12h} ${periodEn}`;
  const western24h = `${String(eatHours).padStart(2, "0")}:${minuteStr}`;
  const dateStr = `${eatYear}-${String(eatMonth).padStart(2, "0")}-${String(eatDay).padStart(2, "0")}`;

  return {
    ethHour,
    minuteStr,
    secondStr,
    time12h,
    periodAm,
    periodEn,
    formattedAm,
    formattedEn,
    western24h,
    dateStr,
    utcDate: validUtc,
  };
}

/**
 * Format timestamp into standard Ethiopian 12-hour count string.
 * Example:
 * - 07:00 -> "ጠዋት 1:00" (Amharic) or "1:00 Morning" (English)
 * - 23:40 -> "ምሽት 5:40" (Amharic) or "5:40 Night" (English)
 */
export function formatEthiopianTime(
  dateInput?: Date | string | number | null,
  locale: string = "am",
  options?: { showSeconds?: boolean; includeWestern?: boolean }
): string {
  if (!dateInput) return "--:--";
  const parts = toEthiopianTime(dateInput);

  let base = locale === "am" ? parts.formattedAm : parts.formattedEn;
  if (options?.showSeconds) {
    base += `:${parts.secondStr}`;
  }
  if (options?.includeWestern) {
    base += ` (${parts.western24h})`;
  }
  return base;
}

/**
 * Get current calendar date string (YYYY-MM-DD) in international East Africa Time
 * completely independent of server host timezone.
 */
export function getInternationalTodayDateStr(): string {
  return toEthiopianTime(new Date()).dateStr;
}

/**
 * Get tomorrow's calendar date string (YYYY-MM-DD) in international East Africa Time
 */
export function getInternationalTomorrowDateStr(): string {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return toEthiopianTime(tomorrow).dateStr;
}

/**
 * Get yesterday's calendar date string (YYYY-MM-DD) in international East Africa Time
 */
export function getInternationalYesterdayDateStr(): string {
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
  return toEthiopianTime(yesterday).dateStr;
}

const AMHARIC_DAYS = ["እሑድ", "ሰኞ", "ማክሰኞ", "ረቡዕ", "ሐሙስ", "ዓርብ", "ቅዳሜ"];
const ENGLISH_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const AMHARIC_MONTHS = [
  "ጃንዋሪ", "ፌብሩዋሪ", "ማርች", "ኤፕሪል", "ሜይ", "ጁን",
  "ጁላይ", "ኦገስት", "ሴፕቴምበር", "ኦክቶበር", "ኖቬምበር", "ዲሴምበር"
];
const ENGLISH_MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
];

/**
 * Format a given date into full localized display in East Africa Time.
 * e.g. "ረቡዕ፣ ሴፕቴምበር 10፣ 2026" or "Wed, Sep 10, 2026"
 */
export function formatEATDate(
  dateInput?: Date | string | number | null,
  locale: string = "am"
): string {
  const utcDate = dateInput
    ? typeof dateInput === "string" || typeof dateInput === "number"
      ? new Date(dateInput)
      : dateInput
    : new Date();

  const validUtc = isNaN(utcDate.getTime()) ? new Date() : utcDate;
  const eat = new Date(validUtc.getTime() + EAT_OFFSET_MS);

  const dayOfWeek = eat.getUTCDay();
  const day = eat.getUTCDate();
  const month = eat.getUTCMonth();
  const year = eat.getUTCFullYear();

  if (locale === "am") {
    return `${AMHARIC_DAYS[dayOfWeek]}፣ ${AMHARIC_MONTHS[month]} ${day}፣ ${year}`;
  }
  return `${ENGLISH_DAYS[dayOfWeek]}, ${ENGLISH_MONTHS[month]} ${day}, ${year}`;
}

/**
 * Get calendar day UTC bounds for a given YYYY-MM-DD in East Africa Time (UTC+3)
 * completely independent of server host timezone.
 */
export function getInternationalDayBounds(dateStr?: string): {
  start: Date;
  end: Date;
  dateStr: string;
  year: number;
  month: number;
  day: number;
} {
  const targetStr = dateStr || getInternationalTodayDateStr();
  const parts = targetStr.split("-").map(Number);
  const year = parts[0];
  const month = parts[1];
  const day = parts[2];

  // 00:00:00.000 in EAT (UTC+3) is previous day 21:00:00.000 in UTC
  const startMs = Date.UTC(year, month - 1, day, 0, 0, 0, 0) - EAT_OFFSET_MS;
  // 23:59:59.999 in EAT (UTC+3) is current day 20:59:59.999 in UTC
  const endMs = Date.UTC(year, month - 1, day, 23, 59, 59, 999) - EAT_OFFSET_MS;

  return {
    start: new Date(startMs),
    end: new Date(endMs),
    dateStr: targetStr,
    year,
    month,
    day,
  };
}

/**
 * Construct an exact international UTC Date for a given hour:minute in East Africa Time.
 */
export function getInternationalTimeInstance(
  dateStr: string,
  hours: number,
  minutes: number,
  dayOffset: number = 0
): Date {
  const parts = dateStr.split("-").map(Number);
  const year = parts[0];
  const month = parts[1];
  const day = parts[2] + dayOffset;

  const ms = Date.UTC(year, month - 1, day, hours, minutes, 0, 0) - EAT_OFFSET_MS;
  return new Date(ms);
}

/**
 * Format operating hours into Ethiopian 12-hour style.
 * e.g. "07:00" -> "ጠዋት 1:00", "23:00" -> "ምሽት 5:00"
 */
export function formatOperatingTimeInEthiopian(
  timeStr: string,
  locale: string = "am"
): string {
  if (!timeStr) return "--:--";
  const parts = timeStr.trim().split(":").map(Number);
  const h = isNaN(parts[0]) ? 7 : parts[0];
  const m = isNaN(parts[1]) ? 0 : parts[1];

  let ethHour = (h - 6 + 24) % 12;
  if (ethHour === 0) ethHour = 12;

  let periodAm = "ጠዋት";
  let periodEn = "Morning";

  if (h >= 6 && h < 12) {
    periodAm = "ጠዋት";
    periodEn = "Morning";
  } else if (h >= 12 && h < 18) {
    periodAm = "ቀን";
    periodEn = "Day";
  } else if (h >= 18 && h <= 23) {
    periodAm = "ምሽት";
    periodEn = "Night";
  } else {
    periodAm = "ሌሊት";
    periodEn = "Night";
  }

  const mStr = String(m).padStart(2, "0");
  const time12h = `${ethHour}:${mStr}`;

  if (locale === "am") {
    return `${periodAm} ${time12h}`;
  }
  return `${time12h} ${periodEn}`;
}
