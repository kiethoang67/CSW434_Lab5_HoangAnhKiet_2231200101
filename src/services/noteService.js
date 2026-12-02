import {
  getFirestore,
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  onSnapshot,
  serverTimestamp,
  Timestamp,
} from '@react-native-firebase/firestore';
import {COLLECTIONS, DEFAULT_SNOOZE_MINUTES} from '../config/firebaseConfig';

/**
 * Pure helper: Computes a JS Date from minutes offset or "YYYY-MM-DD HH:mm" string.
 */
export function parseReminderInput({minutesFromNow, dateTimeText, nowMs = Date.now()}) {
  if (minutesFromNow !== undefined && minutesFromNow !== null && String(minutesFromNow).trim() !== '') {
    const mins = Number(minutesFromNow);
    if (Number.isNaN(mins) || mins <= 0) {
      throw new Error('Reminder minutes must be a positive number.');
    }
    return new Date(nowMs + mins * 60 * 1000);
  }

  if (dateTimeText && String(dateTimeText).trim() !== '') {
    const normalized = String(dateTimeText).trim().replace(' ', 'T');
    const parsed = new Date(normalized);
    if (Number.isNaN(parsed.getTime())) {
      throw new Error('Invalid date format. Use YYYY-MM-DD HH:mm (e.g. 2026-12-02 15:30).');
    }
    if (parsed.getTime() <= nowMs) {
      throw new Error('Reminder time must be in the future.');
    }
    return parsed;
  }

  return null;
}

/**
 * Formats a Date or Firestore Timestamp cleanly for display and editing.
 */
export function formatDateTimeInput(dateOrTimestamp) {
  if (!dateOrTimestamp) {
    return '';
  }
  const date =
    typeof dateOrTimestamp.toDate === 'function'
      ? dateOrTimestamp.toDate()
      : new Date(dateOrTimestamp);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const pad = n => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/**
 * Subscribes in real time ONLY to notes owned by `userId`.
 * Sorts client-side by createdAt descending to avoid requiring an extra composite index.
 */
export function subscribeUserNotes(userId, onNotesChanged, onError) {
  if (!userId) {
    onNotesChanged([]);
    return () => {};
  }
  const db = getFirestore();
  const notesQuery = query(
    collection(db, COLLECTIONS.NOTES),
    where('userId', '==', userId),
  );

  return onSnapshot(
    notesQuery,
    snapshot => {
      const list = snapshot.docs.map(docSnap => ({
        id: docSnap.id,
        ...docSnap.data(),
      }));
      list.sort(
        (a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0),
      );
      onNotesChanged(list);
    },
    error => {
      if (onError) {
        onError(error);
      }
    },
  );
}

/**
 * Filters and sorts active upcoming (or currently due) reminders for the HomeScreen banner.
 */
export function getUpcomingReminders(notes) {
  if (!Array.isArray(notes)) {
    return [];
  }
  return notes
    .filter(note => Boolean(note.reminderTime) && note.reminderSent !== true)
    .sort((a, b) => {
      const aSec = a.reminderTime?.seconds || 0;
      const bSec = b.reminderTime?.seconds || 0;
      return aSec - bSec;
    });
}

/**
 * Adds a new user-specific note to Firestore with optional reminderTime.
 */
export async function addNoteForUser({userId, title, content, reminderDate}) {
  if (!userId) {
    throw new Error('User must be logged in to add a note.');
  }
  const trimmedTitle = String(title || '').trim();
  if (!trimmedTitle) {
    throw new Error('Note title is required.');
  }

  const db = getFirestore();
  const reminderTime = reminderDate ? Timestamp.fromDate(reminderDate) : null;

  return addDoc(collection(db, COLLECTIONS.NOTES), {
    title: trimmedTitle,
    content: String(content || '').trim(),
    userId,
    reminderTime,
    reminderSent: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

/**
 * Updates an existing note's title, content, and/or reminder schedule.
 */
export async function updateNoteById(noteId, {title, content, reminderDate}) {
  if (!noteId) {
    throw new Error('Missing note ID.');
  }
  const trimmedTitle = String(title || '').trim();
  if (!trimmedTitle) {
    throw new Error('Note title is required.');
  }

  const db = getFirestore();
  const reminderTime = reminderDate ? Timestamp.fromDate(reminderDate) : null;

  await updateDoc(doc(db, COLLECTIONS.NOTES, noteId), {
    title: trimmedTitle,
    content: String(content || '').trim(),
    reminderTime,
    reminderSent: false,
    updatedAt: serverTimestamp(),
  });
}

/**
 * Dismisses an active reminder (marks reminderSent = true or clears reminderTime).
 */
export async function dismissNoteReminder(noteId, clearCompletely = false) {
  if (!noteId) {
    return;
  }
  const db = getFirestore();
  const payload = clearCompletely
    ? {reminderTime: null, reminderSent: false, updatedAt: serverTimestamp()}
    : {reminderSent: true, updatedAt: serverTimestamp()};
  await updateDoc(doc(db, COLLECTIONS.NOTES, noteId), payload);
}

/**
 * Snoozes a reminder by pushing reminderTime forward by `minutes` (default 5 mins)
 * and resetting `reminderSent` to false so Cloud Functions / app will trigger again.
 */
export async function snoozeNoteReminder(noteId, minutes = DEFAULT_SNOOZE_MINUTES) {
  if (!noteId) {
    return;
  }
  const db = getFirestore();
  const nextDate = new Date(Date.now() + minutes * 60 * 1000);
  await updateDoc(doc(db, COLLECTIONS.NOTES, noteId), {
    reminderTime: Timestamp.fromDate(nextDate),
    reminderSent: false,
    updatedAt: serverTimestamp(),
  });
}

/**
 * Deletes a note document from Firestore.
 */
export async function deleteNoteById(noteId) {
  if (!noteId) {
    return;
  }
  const db = getFirestore();
  await deleteDoc(doc(db, COLLECTIONS.NOTES, noteId));
}
