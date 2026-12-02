const {onDocumentCreated} = require('firebase-functions/v2/firestore');
const {onSchedule} = require('firebase-functions/v2/scheduler');
const logger = require('firebase-functions/logger');
const admin = require('firebase-admin');

admin.initializeApp();
const db = admin.firestore();

/**
 * Part 1: Notify user via FCM when a new note is added (Lab 5 & Lab 6)
 */
exports.notifyOnNewNote = onDocumentCreated('notes/{noteId}', async event => {
  const note = event.data?.data();
  const noteId = event.params?.noteId || '';

  if (!note?.userId) {
    logger.warn('Skipping notifyOnNewNote: missing userId', {noteId});
    return;
  }

  try {
    const userDoc = await db.collection('users').doc(note.userId).get();
    const fcmToken = userDoc.data()?.fcmToken;
    if (!fcmToken) {
      logger.info('No fcmToken registered for user', {userId: note.userId});
      return;
    }

    await admin.messaging().send({
      token: fcmToken,
      notification: {
        title: 'New Note Added',
        body: note.title || 'Your note was saved.',
      },
      data: {
        type: 'NEW_NOTE',
        noteId: String(noteId),
        title: String(note.title || ''),
      },
    });
    logger.info('Sent new-note FCM notification', {noteId, userId: note.userId});
  } catch (error) {
    logger.error('Failed to send new-note FCM notification', {
      noteId,
      error: error.message,
    });
  }
});

/**
 * Part 2: Check due reminders every 1 minute and send FCM push notification
 */
exports.sendDueReminders = onSchedule('every 1 minutes', async () => {
  const now = admin.firestore.Timestamp.now();

  const dueSnap = await db
    .collection('notes')
    .where('reminderSent', '==', false)
    .where('reminderTime', '<=', now)
    .get();

  if (dueSnap.empty) {
    return;
  }

  const tasks = dueSnap.docs.map(async docSnap => {
    const note = docSnap.data();
    if (!note?.userId) {
      await docSnap.ref.update({reminderSent: true});
      return;
    }

    try {
      const userDoc = await db.collection('users').doc(note.userId).get();
      const fcmToken = userDoc.data()?.fcmToken;

      if (fcmToken) {
        await admin.messaging().send({
          token: fcmToken,
          notification: {
            title: `Reminder: ${note.title || 'Note'}`,
            body: note.content || 'Your scheduled note reminder is due.',
          },
          data: {
            type: 'REMINDER_DUE',
            noteId: String(docSnap.id),
            title: String(note.title || ''),
            content: String(note.content || ''),
          },
        });
      }

      await docSnap.ref.update({
        reminderSent: true,
        remindedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
      logger.info('Processed due reminder', {noteId: docSnap.id});
    } catch (error) {
      logger.error('Error sending reminder notification', {
        noteId: docSnap.id,
        error: error.message,
      });
    }
  });

  await Promise.all(tasks);
});
