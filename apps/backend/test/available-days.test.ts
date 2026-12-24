import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ScheduleConfig } from '../src/config.js';
import {
  archiveMeetingType,
  createBooking,
  createMeetingType,
  createSlot,
  createTestApp,
  listAvailableDays,
  useFixedTime,
  type TestContext,
} from './helpers.js';

describe('available days API', () => {
  let context: TestContext;

  beforeEach(async () => {
    useFixedTime('2027-01-05T13:00:00.000Z');
    context = await createTestApp();
  });

  afterEach(async () => {
    await context.close();
    vi.useRealTimers();
  });

  const restartWithSchedule = async (schedule: ScheduleConfig) => {
    await context.close();
    context = await createTestApp(schedule);
  };

  it('lists owner-local days with a free future slot for the chosen meeting type sorted ascending', async () => {
    const meetingType = await createMeetingType(context.app, 'Консультация', 30);
    await createSlot(context.app, meetingType.id, '2027-01-07T10:00');
    await createSlot(context.app, meetingType.id, '2027-01-05T10:00');
    await createSlot(context.app, meetingType.id, '2027-01-06T10:00');
    await createSlot(context.app, meetingType.id, '2027-01-07T11:00');

    const days = await listAvailableDays(context.app, meetingType.id);

    expect(days).toEqual([{ date: '2027-01-05' }, { date: '2027-01-06' }, { date: '2027-01-07' }]);
  });

  it('includes only days inside the owner 14-day horizon', async () => {
    const meetingType = await createMeetingType(context.app, 'Консультация', 30);
    await createSlot(context.app, meetingType.id, '2027-01-18T10:00');
    await createSlot(context.app, meetingType.id, '2027-01-17T10:00');

    expect(await listAvailableDays(context.app, meetingType.id)).toEqual([
      { date: '2027-01-17' },
      { date: '2027-01-18' },
    ]);

    vi.setSystemTime(new Date('2027-01-04T13:00:00.000Z'));

    expect(await listAvailableDays(context.app, meetingType.id)).toEqual([{ date: '2027-01-17' }]);
  });

  it('excludes days whose slots are all booked', async () => {
    const meetingType = await createMeetingType(context.app, 'Консультация', 30);
    await createSlot(context.app, meetingType.id, '2027-01-07T10:00');
    const bookedSlot = await createSlot(context.app, meetingType.id, '2027-01-06T10:00');
    await createBooking(context.app, bookedSlot.id, 'Иван');

    expect(await listAvailableDays(context.app, meetingType.id)).toEqual([{ date: '2027-01-07' }]);
  });

  it('keeps today while a free future slot remains and drops it after slots start', async () => {
    const meetingType = await createMeetingType(context.app, 'Консультация', 30);
    await createSlot(context.app, meetingType.id, '2027-01-05T09:00');
    await createSlot(context.app, meetingType.id, '2027-01-05T10:00');
    await createSlot(context.app, meetingType.id, '2027-01-05T11:00');

    vi.setSystemTime(new Date('2027-01-05T15:15:00.000Z'));

    expect(await listAvailableDays(context.app, meetingType.id)).toEqual([{ date: '2027-01-05' }]);

    vi.setSystemTime(new Date('2027-01-05T16:15:00.000Z'));

    expect(await listAvailableDays(context.app, meetingType.id)).toEqual([]);
  });

  it('excludes a slot starting at the exact current millisecond and keeps it one millisecond earlier', async () => {
    const meetingType = await createMeetingType(context.app, 'Консультация', 30);
    await createSlot(context.app, meetingType.id, '2027-01-05T10:00');

    vi.setSystemTime(new Date('2027-01-05T14:59:59.999Z'));

    expect(await listAvailableDays(context.app, meetingType.id)).toEqual([{ date: '2027-01-05' }]);

    vi.setSystemTime(new Date('2027-01-05T15:00:00.000Z'));

    expect(await listAvailableDays(context.app, meetingType.id)).toEqual([]);
  });

  it('ignores slots of other meeting types', async () => {
    const chosen = await createMeetingType(context.app, 'Консультация', 30);
    const other = await createMeetingType(context.app, 'Другой звонок', 30);
    await createSlot(context.app, other.id, '2027-01-06T10:00');
    await createSlot(context.app, chosen.id, '2027-01-07T10:00');

    expect(await listAvailableDays(context.app, chosen.id)).toEqual([{ date: '2027-01-07' }]);
  });

  it('returns an empty list for archived and unknown meeting types', async () => {
    const archived = await createMeetingType(context.app, 'Архив', 30);
    await createSlot(context.app, archived.id, '2027-01-06T10:00');
    await archiveMeetingType(context.app, archived.id);

    expect(await listAvailableDays(context.app, archived.id)).toEqual([]);
    expect(await listAvailableDays(context.app, 999)).toEqual([]);
  });

  it('calculates available days and horizon boundaries in the owner timezone around UTC midnight', async () => {
    vi.setSystemTime(new Date('2027-01-06T03:00:00.000Z'));
    await restartWithSchedule({
      timezone: 'America/New_York',
      workingHoursStart: '19:00',
      workingHoursEnd: '23:00',
    });
    const meetingType = await createMeetingType(context.app, 'Консультация', 30);
    await createSlot(context.app, meetingType.id, '2027-01-05T22:30');
    await createSlot(context.app, meetingType.id, '2027-01-18T20:00');

    expect(await listAvailableDays(context.app, meetingType.id)).toEqual([
      { date: '2027-01-05' },
      { date: '2027-01-18' },
    ]);
  });

  it('keeps available days consistent with available meeting types', async () => {
    const free = await createMeetingType(context.app, 'Свободный', 30);
    const fullyBooked = await createMeetingType(context.app, 'Занятый', 30);
    const pastOnly = await createMeetingType(context.app, 'Прошедший', 30);
    await createSlot(context.app, free.id, '2027-01-07T10:00');
    const bookedSlot = await createSlot(context.app, fullyBooked.id, '2027-01-06T10:00');
    await createBooking(context.app, bookedSlot.id, 'Иван');
    await createSlot(context.app, pastOnly.id, '2027-01-05T09:00');
    vi.setSystemTime(new Date('2027-01-05T14:30:00.000Z'));

    const typesResponse = await context.app.inject({
      method: 'GET',
      url: '/api/meeting-types?available=true',
    });

    expect(typesResponse.statusCode).toBe(200);
    expect(typesResponse.json()).toEqual([free]);
    expect(await listAvailableDays(context.app, free.id)).toEqual([{ date: '2027-01-07' }]);
    expect(await listAvailableDays(context.app, fullyBooked.id)).toEqual([]);
    expect(await listAvailableDays(context.app, pastOnly.id)).toEqual([]);
  });

  it.each([
    ['missing', ''],
    ['empty', '?meetingTypeId='],
    ['zero', '?meetingTypeId=0'],
    ['negative', '?meetingTypeId=-1'],
    ['fractional', '?meetingTypeId=1.5'],
    ['non-numeric', '?meetingTypeId=abc'],
  ])('rejects a %s meetingTypeId with 400 in the standard error format', async (_label, query) => {
    const response = await context.app.inject({
      method: 'GET',
      url: `/api/slots/available-days${query}`,
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      error: {
        code: 'INVALID_MEETING_TYPE',
        message: 'Тип встречи должен быть явно указан',
      },
    });
  });
});
