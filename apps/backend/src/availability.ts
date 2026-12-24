import type { DatabaseSync } from 'node:sqlite';
import { DateTime } from 'luxon';
import { calendarDayNumber, HORIZON_DAYS } from './time.js';

export interface OwnerHorizon {
  timezone: string;
  nowMs: number;
  firstDay: number;
  lastDay: number;
}

export interface UnbookedSlotRow {
  meeting_type_id: number;
  start_utc: string;
}

export const createOwnerHorizon = (timezone: string): OwnerHorizon => {
  const nowMs = Date.now();
  const now = DateTime.fromMillis(nowMs, { zone: timezone });
  const today = calendarDayNumber(now);

  return {
    timezone,
    nowMs,
    firstDay: today,
    lastDay: today + HORIZON_DAYS - 1,
  };
};

export const listUnbookedSlotRows = (
  db: DatabaseSync,
  meetingTypeId?: number,
): UnbookedSlotRow[] => {
  const typeFilter = meetingTypeId === undefined ? '' : 'AND s.type_id = ?';
  const statement = db.prepare(
    `SELECT s.type_id AS meeting_type_id, s.start_utc AS start_utc
     FROM slots s
     JOIN meeting_types mt ON mt.id = s.type_id
     LEFT JOIN bookings b ON b.slot_id = s.id
     WHERE mt.archived = 0 AND b.id IS NULL
       ${typeFilter}
     ORDER BY s.start_utc, s.id`,
  );
  const rows = meetingTypeId === undefined ? statement.all() : statement.all(meetingTypeId);

  return rows as unknown as UnbookedSlotRow[];
};

export const ownerDayInHorizon = (startUtc: string, horizon: OwnerHorizon): string | null => {
  const startInstant = DateTime.fromISO(startUtc, { setZone: true });

  if (!startInstant.isValid || startInstant.toMillis() <= horizon.nowMs) {
    return null;
  }

  const start = startInstant.setZone(horizon.timezone);

  if (!start.isValid) {
    return null;
  }

  const day = calendarDayNumber(start);

  if (day < horizon.firstDay || day > horizon.lastDay) {
    return null;
  }

  return start.toISODate();
};

export const listAvailableOwnerDays = (
  db: DatabaseSync,
  horizon: OwnerHorizon,
  meetingTypeId: number,
): string[] => {
  const dates = new Set<string>();

  for (const row of listUnbookedSlotRows(db, meetingTypeId)) {
    const date = ownerDayInHorizon(row.start_utc, horizon);

    if (date !== null) {
      dates.add(date);
    }
  }

  return [...dates].sort();
};
