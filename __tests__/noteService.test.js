/**
 * @format
 */

import {
  addDoc,
  updateDoc,
  where,
} from '@react-native-firebase/firestore';
import {
  addNoteForUser,
  dismissNoteReminder,
  formatDateTimeInput,
  getUpcomingReminders,
  parseReminderInput,
  snoozeNoteReminder,
  subscribeUserNotes,
} from '../src/services/noteService';

describe('Taking-Note Reminder & User-Specific Note Logic (Lab 6)', () => {
  const fixedNow = new Date('2026-12-02T14:00:00.000Z').getTime();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('parseReminderInput calculates future Date from minutesFromNow', () => {
    const result = parseReminderInput({minutesFromNow: '5', nowMs: fixedNow});
    expect(result).toBeInstanceOf(Date);
    expect(result.getTime()).toBe(fixedNow + 5 * 60 * 1000);
  });

  test('parseReminderInput rejects zero or negative minutes', () => {
    expect(() =>
      parseReminderInput({minutesFromNow: '0', nowMs: fixedNow}),
    ).toThrow('Reminder minutes must be a positive number.');
    expect(() =>
      parseReminderInput({minutesFromNow: '-3', nowMs: fixedNow}),
    ).toThrow('Reminder minutes must be a positive number.');
  });

  test('parseReminderInput parses YYYY-MM-DD HH:mm future string and rejects past dates', () => {
    const futureStr = '2026-12-03 09:30';
    const parsed = parseReminderInput({
      dateTimeText: futureStr,
      nowMs: fixedNow,
    });
    expect(parsed).toBeInstanceOf(Date);
    expect(formatDateTimeInput(parsed)).toBe(futureStr);

    expect(() =>
      parseReminderInput({
        dateTimeText: '2020-01-01 08:00',
        nowMs: fixedNow,
      }),
    ).toThrow('Reminder time must be in the future.');
  });

  test('getUpcomingReminders filters out sent/empty reminders and sorts ascending', () => {
    const mockNotes = [
      {id: '1', title: 'No Reminder', reminderTime: null, reminderSent: false},
      {
        id: '2',
        title: 'Later Reminder',
        reminderTime: {seconds: 2000},
        reminderSent: false,
      },
      {
        id: '3',
        title: 'Already Sent',
        reminderTime: {seconds: 1200},
        reminderSent: true,
      },
      {
        id: '4',
        title: 'Soonest Reminder',
        reminderTime: {seconds: 1500},
        reminderSent: false,
      },
    ];

    const upcoming = getUpcomingReminders(mockNotes);
    expect(upcoming.map(n => n.id)).toEqual(['4', '2']);
  });

  test('subscribeUserNotes queries strictly by userId == owner uid', () => {
    const cb = jest.fn();
    subscribeUserNotes('uid-abc-999', cb);
    expect(where).toHaveBeenCalledWith('userId', '==', 'uid-abc-999');
  });

  test('addNoteForUser stores userId, title, reminderTime and reminderSent=false', async () => {
    const reminderDate = new Date(fixedNow + 10 * 60 * 1000);
    await addNoteForUser({
      userId: 'uid-owner-1',
      title: '  CSW 434 Lab 6  ',
      content: 'Demo video',
      reminderDate,
    });
    expect(addDoc).toHaveBeenCalledTimes(1);
    const savedPayload = addDoc.mock.calls[0][1];
    expect(savedPayload.userId).toBe('uid-owner-1');
    expect(savedPayload.title).toBe('CSW 434 Lab 6');
    expect(savedPayload.reminderSent).toBe(false);
    expect(savedPayload.reminderTime).toBeDefined();
  });

  test('snoozeNoteReminder resets reminderSent=false and dismissNoteReminder marks sent', async () => {
    await snoozeNoteReminder('note-1', 5);
    expect(updateDoc).toHaveBeenCalledTimes(1);
    expect(updateDoc.mock.calls[0][1].reminderSent).toBe(false);

    await dismissNoteReminder('note-1', false);
    expect(updateDoc).toHaveBeenCalledTimes(2);
    expect(updateDoc.mock.calls[1][1].reminderSent).toBe(true);
  });
});
