import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  Pressable,
  FlatList,
  Alert,
  ActivityIndicator,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {getCurrentUser, logoutUser} from '../src/services/authService';
import {
  addNoteForUser,
  deleteNoteById,
  dismissNoteReminder,
  getUpcomingReminders,
  parseReminderInput,
  snoozeNoteReminder,
  subscribeUserNotes,
} from '../src/services/noteService';
import {DEFAULT_SNOOZE_MINUTES} from '../src/config/firebaseConfig';

const QUICK_REMINDER_OPTIONS = [
  {label: 'None', value: ''},
  {label: '+1m', value: '1'},
  {label: '+5m', value: '5'},
  {label: '+15m', value: '15'},
  {label: '+60m', value: '60'},
];

const HomeScreen = ({navigation}) => {
  const user = getCurrentUser();
  const [notes, setNotes] = useState([]);
  const [loadingNotes, setLoadingNotes] = useState(true);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [reminderMinutes, setReminderMinutes] = useState('');

  // Track reminder IDs already alerted locally in this session to avoid duplicate popups
  const alertedNoteIdsRef = useRef(new Set());

  // 1. Real-time Firestore subscription: ONLY notes belonging to logged-in user
  useEffect(() => {
    if (!user?.uid) {
      setNotes([]);
      setLoadingNotes(false);
      return undefined;
    }

    setLoadingNotes(true);
    const unsubscribe = subscribeUserNotes(
      user.uid,
      fetchedNotes => {
        setNotes(fetchedNotes);
        setLoadingNotes(false);
      },
      error => {
        console.warn('Firestore notes listener error:', error);
        setLoadingNotes(false);
      },
    );

    return () => unsubscribe();
  }, [user?.uid]);

  // 2. Client-side due reminder safeguard (triggers on-time with Snooze/Dismiss
  // even when Firebase project is on Spark plan without deployed Cloud Functions)
  useEffect(() => {
    const timer = setInterval(() => {
      const nowMs = Date.now();
      notes.forEach(note => {
        if (!note.reminderTime || note.reminderSent) {
          return;
        }
        const dueDate =
          typeof note.reminderTime.toDate === 'function'
            ? note.reminderTime.toDate()
            : new Date(note.reminderTime);
        if (
          dueDate.getTime() <= nowMs &&
          !alertedNoteIdsRef.current.has(note.id)
        ) {
          alertedNoteIdsRef.current.add(note.id);
          Alert.alert(
            `Reminder: ${note.title}`,
            note.content || 'Your scheduled note reminder is due!',
            [
              {
                text: `Snooze (+${DEFAULT_SNOOZE_MINUTES}m)`,
                onPress: async () => {
                  alertedNoteIdsRef.current.delete(note.id);
                  await snoozeNoteReminder(note.id, DEFAULT_SNOOZE_MINUTES).catch(
                    () => {},
                  );
                },
              },
              {
                text: 'Dismiss',
                style: 'cancel',
                onPress: async () => {
                  await dismissNoteReminder(note.id, false).catch(() => {});
                },
              },
            ],
          );
        }
      });
    }, 5000);

    return () => clearInterval(timer);
  }, [notes]);

  const upcomingReminders = useMemo(() => getUpcomingReminders(notes), [notes]);

  const handleAddNote = async () => {
    if (!title.trim()) {
      Alert.alert('Validation', 'Note title is required.');
      return;
    }

    let reminderDate = null;
    try {
      reminderDate = parseReminderInput({minutesFromNow: reminderMinutes});
    } catch (validationErr) {
      Alert.alert('Invalid Reminder', validationErr.message);
      return;
    }

    setSaving(true);
    try {
      const savedTitle = title.trim();
      await addNoteForUser({
        userId: user.uid,
        title: savedTitle,
        content,
        reminderDate,
      });
      setTitle('');
      setContent('');
      setReminderMinutes('');
      Alert.alert(
        'New Note Added',
        reminderDate
          ? `"${savedTitle}" saved! Reminder set for ${reminderDate.toLocaleTimeString()}.`
          : `"${savedTitle}" has been saved to your account.`,
      );
    } catch (error) {
      Alert.alert('Save Error', error?.message || 'Could not save note.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteNote = note => {
    Alert.alert('Delete Note', `Delete "${note.title}"?`, [
      {text: 'Cancel', style: 'cancel'},
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteNoteById(note.id);
          } catch (error) {
            Alert.alert('Delete Error', error?.message || 'Failed to delete note.');
          }
        },
      },
    ]);
  };

  const handleSnooze = async noteId => {
    try {
      alertedNoteIdsRef.current.delete(noteId);
      await snoozeNoteReminder(noteId, DEFAULT_SNOOZE_MINUTES);
    } catch (error) {
      Alert.alert('Snooze Error', error?.message || 'Failed to snooze reminder.');
    }
  };

  const handleDismiss = async noteId => {
    try {
      await dismissNoteReminder(noteId, false);
    } catch (error) {
      Alert.alert('Dismiss Error', error?.message || 'Failed to dismiss reminder.');
    }
  };

  const handleLogout = async () => {
    try {
      await logoutUser();
    } catch (error) {
      Alert.alert('Logout Error', error?.message || 'Failed to sign out.');
    }
  };

  const renderHeader = () => (
    <View>
      {/* Upcoming Reminders Section (Part 2 Requirement) */}
      {upcomingReminders.length > 0 && (
        <View style={styles.upcomingBox}>
          <Text style={styles.upcomingTitle}>
            Upcoming Reminders ({upcomingReminders.length})
          </Text>
          {upcomingReminders.slice(0, 3).map(rem => {
            const remDate = rem.reminderTime?.toDate
              ? rem.reminderTime.toDate()
              : null;
            const isDue = remDate && remDate.getTime() <= Date.now();
            return (
              <View key={`rem-${rem.id}`} style={styles.upcomingRow}>
                <Pressable
                  style={styles.upcomingInfo}
                  onPress={() =>
                    navigation.navigate('NoteDetail', {
                      noteId: rem.id,
                      initialNote: rem,
                    })
                  }>
                  <Text style={styles.upcomingNoteTitle} numberOfLines={1}>
                    {isDue ? 'DUE NOW: ' : ''}
                    {rem.title}
                  </Text>
                  <Text style={styles.upcomingTime}>
                    {remDate ? remDate.toLocaleString() : ''}
                  </Text>
                </Pressable>
                <View style={styles.upcomingActions}>
                  <Pressable
                    onPress={() => handleSnooze(rem.id)}
                    style={styles.snoozeChip}>
                    <Text style={styles.snoozeChipText}>
                      +{DEFAULT_SNOOZE_MINUTES}m
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => handleDismiss(rem.id)}
                    style={styles.dismissChip}>
                    <Text style={styles.dismissChipText}>Dismiss</Text>
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>
      )}

      {/* Quick Add Note Form */}
      <View style={styles.formCard}>
        <Text style={styles.sectionLabel}>Quick Add Note</Text>
        <TextInput
          style={styles.input}
          placeholder="Note title"
          placeholderTextColor="#9CA3AF"
          value={title}
          onChangeText={setTitle}
        />
        <TextInput
          style={[styles.input, styles.multilineInput]}
          placeholder="Note content (optional)"
          placeholderTextColor="#9CA3AF"
          multiline
          value={content}
          onChangeText={setContent}
        />

        <Text style={styles.reminderChipLabel}>Set Reminder (optional):</Text>
        <View style={styles.presetRow}>
          {QUICK_REMINDER_OPTIONS.map(opt => {
            const active = reminderMinutes === opt.value;
            return (
              <Pressable
                key={opt.label}
                onPress={() => setReminderMinutes(opt.value)}
                style={[styles.presetChip, active && styles.presetChipActive]}>
                <Text
                  style={[
                    styles.presetChipText,
                    active && styles.presetChipTextActive,
                  ]}>
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <TextInput
          style={styles.input}
          placeholder="Or custom reminder in X minutes (e.g. 2)"
          placeholderTextColor="#9CA3AF"
          keyboardType="numeric"
          value={reminderMinutes}
          onChangeText={setReminderMinutes}
        />

        <Pressable
          onPress={handleAddNote}
          disabled={saving}
          style={({pressed}) => [
            styles.addBtn,
            (pressed || saving) && styles.btnPressed,
          ]}>
          {saving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.addBtnText}>+ Add New Note</Text>
          )}
        </Pressable>
      </View>

      <Text style={styles.listHeading}>
        All My Notes ({notes.length}) — Tap a note to edit or schedule reminder
      </Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTextWrap}>
          <Text style={styles.heading}>My Notes</Text>
          <Text style={styles.userEmail} numberOfLines={1}>
            {user?.email || `UID: ${user?.uid?.slice(0, 10)}...`}
          </Text>
        </View>
        <Pressable onPress={handleLogout} style={styles.logoutBtn}>
          <Text style={styles.logoutText}>Logout</Text>
        </Pressable>
      </View>

      {loadingNotes ? (
        <View style={styles.centerWrap}>
          <ActivityIndicator size="large" color="#F394EB" />
        </View>
      ) : (
        <FlatList
          data={notes}
          keyExtractor={item => item.id}
          ListHeaderComponent={renderHeader()}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <Text style={styles.empty}>
              No notes yet. Add your first note above!
            </Text>
          }
          renderItem={({item}) => {
            const remDate = item.reminderTime?.toDate
              ? item.reminderTime.toDate()
              : null;
            return (
              <Pressable
                onPress={() =>
                  navigation.navigate('NoteDetail', {
                    noteId: item.id,
                    initialNote: item,
                  })
                }
                style={({pressed}) => [
                  styles.card,
                  pressed && styles.cardPressed,
                ]}>
                <View style={styles.cardBody}>
                  <Text style={styles.cardTitle}>{item.title}</Text>
                  {!!item.content && (
                    <Text style={styles.cardContent} numberOfLines={2}>
                      {item.content}
                    </Text>
                  )}
                  {remDate ? (
                    <Text
                      style={[
                        styles.reminderBadge,
                        item.reminderSent && styles.reminderDoneBadge,
                      ]}>
                      {item.reminderSent
                        ? `Reminded: ${remDate.toLocaleString()}`
                        : `Reminder: ${remDate.toLocaleString()}`}
                    </Text>
                  ) : (
                    <Text style={styles.noReminderText}>
                      No reminder — Tap to set
                    </Text>
                  )}
                </View>

                <Pressable
                  onPress={() => handleDeleteNote(item)}
                  style={styles.delBtn}>
                  <Text style={styles.delText}>Delete</Text>
                </Pressable>
              </Pressable>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
    paddingHorizontal: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  headerTextWrap: {
    flex: 1,
    marginRight: 12,
  },
  heading: {
    fontSize: 22,
    fontWeight: '700',
    color: '#111827',
  },
  userEmail: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  logoutBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderWidth: 1.2,
    borderColor: '#DC2626',
    borderRadius: 8,
    backgroundColor: '#FEF2F2',
  },
  logoutText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#DC2626',
  },
  listContent: {
    paddingBottom: 28,
  },
  upcomingBox: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FCD34D',
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  upcomingTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#92400E',
    marginBottom: 8,
  },
  upcomingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: '#FDE68A',
  },
  upcomingInfo: {
    flex: 1,
    marginRight: 8,
  },
  upcomingNoteTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#78350F',
  },
  upcomingTime: {
    fontSize: 11,
    color: '#B45309',
    marginTop: 1,
  },
  upcomingActions: {
    flexDirection: 'row',
    gap: 6,
  },
  snoozeChip: {
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
  },
  snoozeChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  dismissChip: {
    backgroundColor: '#E5E7EB',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
  },
  dismissChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#374151',
  },
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 14,
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 10,
  },
  input: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
    fontSize: 14,
    color: '#111827',
  },
  multilineInput: {
    minHeight: 58,
    textAlignVertical: 'top',
  },
  reminderChipLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4B5563',
    marginBottom: 6,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  presetChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  presetChipActive: {
    backgroundColor: '#FCE7F9',
    borderColor: '#F394EB',
  },
  presetChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4B5563',
  },
  presetChipTextActive: {
    color: '#A21CAF',
  },
  addBtn: {
    backgroundColor: '#F394EB',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 2,
  },
  btnPressed: {
    opacity: 0.8,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
  listHeading: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
    marginBottom: 8,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    marginBottom: 8,
  },
  cardPressed: {
    backgroundColor: '#FDF4FF',
  },
  cardBody: {
    flex: 1,
    marginRight: 8,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
  },
  cardContent: {
    fontSize: 13,
    color: '#4B5563',
    marginTop: 3,
  },
  reminderBadge: {
    fontSize: 11,
    fontWeight: '600',
    color: '#D97706',
    marginTop: 6,
  },
  reminderDoneBadge: {
    color: '#6B7280',
  },
  noReminderText: {
    fontSize: 11,
    color: '#9CA3AF',
    marginTop: 6,
  },
  delBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  delText: {
    color: '#DC2626',
    fontWeight: '700',
    fontSize: 13,
  },
  centerWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  empty: {
    textAlign: 'center',
    color: '#6B7280',
    marginTop: 28,
    fontSize: 14,
  },
});

export default HomeScreen;
