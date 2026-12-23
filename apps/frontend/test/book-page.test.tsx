import { cleanup, render } from '@testing-library/react';
import { DateTime } from 'luxon';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import BookPage from '../src/app/book/page';
import { buildOwnerHorizonDays } from '../src/lib/horizon';

const api = vi.hoisted(() => ({
  fetchAvailableMeetingTypes: vi.fn(),
  fetchAvailableDays: vi.fn(),
  fetchSlots: vi.fn(),
}));

const schedule = vi.hoisted(() => ({
  getOwnerHorizonDays: vi.fn(),
}));

const captured = vi.hoisted(() => ({
  props: null as Record<string, unknown> | null,
}));

vi.mock('@/lib/api', () => ({
  fetchAvailableMeetingTypes: api.fetchAvailableMeetingTypes,
  fetchAvailableDays: api.fetchAvailableDays,
  fetchSlots: api.fetchSlots,
}));

vi.mock('@/lib/schedule', () => ({
  getOwnerHorizonDays: schedule.getOwnerHorizonDays,
}));

vi.mock('@/components/book-flow', () => ({
  BookFlow: (props: Record<string, unknown>) => {
    captured.props = props;
    return null;
  },
}));

const consultation = {
  id: 1,
  name: 'Консультация',
  description: 'Разберём задачу и наметим план',
  durationMinutes: 30,
};
const horizonDays = buildOwnerHorizonDays('UTC', DateTime.fromISO('2027-01-05T12:00:00.000Z'));

const renderPage = async (searchParams: Record<string, string>): Promise<void> => {
  const element = await BookPage({ searchParams: Promise.resolve(searchParams) });
  render(element);
};

describe('BookPage', () => {
  beforeEach(() => {
    api.fetchAvailableMeetingTypes.mockReset().mockResolvedValue([consultation]);
    api.fetchAvailableDays.mockReset().mockResolvedValue([{ date: '2027-01-06' }]);
    api.fetchSlots.mockReset().mockResolvedValue([]);
    schedule.getOwnerHorizonDays.mockReset().mockReturnValue(horizonDays);
    captured.props = null;
  });

  afterEach(() => {
    cleanup();
  });

  it('does not load available days when no meeting type is selected', async () => {
    await renderPage({});

    expect(api.fetchAvailableDays).not.toHaveBeenCalled();
    expect(api.fetchSlots).not.toHaveBeenCalled();
    expect(captured.props).toMatchObject({
      selectedType: null,
      horizonDays,
      availableDays: [],
      availableDaysError: null,
    });
  });

  it('loads available days once for the selected meeting type', async () => {
    await renderPage({ type: '1' });

    expect(api.fetchAvailableDays).toHaveBeenCalledTimes(1);
    expect(api.fetchAvailableDays).toHaveBeenCalledWith(1);
    expect(api.fetchSlots).not.toHaveBeenCalled();
    expect(captured.props).toMatchObject({
      selectedType: consultation,
      availableDays: ['2027-01-06'],
      availableDaysError: null,
    });
  });

  it('passes the available days error separately from an empty list', async () => {
    api.fetchAvailableDays.mockRejectedValue(new Error('Не удалось загрузить доступные дни'));

    await renderPage({ type: '1' });

    expect(captured.props).toMatchObject({
      selectedType: consultation,
      availableDays: [],
      availableDaysError: 'Не удалось загрузить доступные дни',
    });
  });

  it('keeps the selected day slots flow when an unavailable day is opened directly', async () => {
    api.fetchAvailableDays.mockResolvedValue([{ date: '2027-01-06' }]);

    await renderPage({ type: '1', day: '2027-01-05' });

    expect(api.fetchAvailableDays).toHaveBeenCalledWith(1);
    expect(api.fetchSlots).toHaveBeenCalledWith('2027-01-05', {
      meetingTypeId: 1,
      availableOnly: true,
    });
    expect(captured.props).toMatchObject({
      selectedType: consultation,
      selectedDay: '2027-01-05',
      availableDays: ['2027-01-06'],
    });
  });
});
