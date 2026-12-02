import React, {useState} from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  Pressable,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {
  deleteNoteById,
  dismissNoteReminder,
  formatDateTimeInput,
  parseReminderInput,
  snoozeNoteReminder,
  updateNoteById,
} from '../src/services/noteService';
import {DEFAULT_SNOOZE_MINUTES} from '../src/config/firebaseConfig';

const SCHEDULE_PRESETS = [
  {label: 'In 1 min', minutes: 1},
  {label: 'In 5 mins', minutes: 5},
  {label: 'In 15 mins', minutes: 15},
  {label: 'In 1 hour', minutes: 60},
];

const NoteDetailScreen = ({route, navigation}) => {
  const {noteId, initialNote} = route.params || {};

  const [title, setTitle] = useState(initialNote?.title || '');
  const [content, setContent] = useState(initialNote?.content || '');
  const [dateTimeText, setDateTimeText] = useState(
    formatDateTimeInput(initialNote?.reminderTime),
  );
  const [reminderSent, setReminderSent] = useState(
    Boolean(initialNote?.reminderSent),
  );
  const [saving, setSaving] = useState(false);

  const applyPresetMinutes = mins => {
    const target = new Date(Date.now() + mins * 60 * 1000);
    setDateTimeText(formatDateTimeInput(target));
    setReminderSent(false);
  };

  const applyTomorrowMorning = () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(9, 0, 0, 0);
    setDateTimeText(formatDateTimeInput(tomorrow));
    setReminderSent(false);
  };

  const handleClearReminderField = () => {
    setDateTimeText('');
    setReminderSent(false);
  };

  const handleSave = async () => {
    if (!title.trim()) {
      Alert.alert('Validation', 'Note title cannot be empty.');
      return;
    }

    let reminderDate = null;
    try {
      if (dateTimeText.trim()) {
        reminderDate = parseReminderInput({dateTimeText});
      }
    } catch (err) {
      Alert.alert('Reminder Time Error', err.message);
      return;
    }

    setSaving(true);
    try {
      await updateNoteById(noteId, {
        title,
        content,
        reminderDate,
      });
      Alert.alert('Saved', 'Note and reminder updated successfully.', [
        {text: 'OK', onPress: () => navigation.goBack()},
      ]);
    } catch (error) {
      Alert.alert('Update Error', error?.message || 'Could not update note.');
    } finally {
      setSaving(false);
    }
  };

  const handleSnooze = async () => {
    setSaving(true);
    try {
      await snoozeNoteReminder(noteId, DEFAULT_SNOOZE_MINUTES);
      const nextTime = new Date(Date.now() + DEFAULT_SNOOZE_MINUTES * 60 * 1000);
      setDateTimeText(formatDateTimeInput(nextTime));
      setReminderSent(false);
      Alert.alert(
        'Snoozed',
        `Reminder snoozed by ${DEFAULT_SNOOZE_MINUTES} minutes (${formatDateTimeInput(
          nextTime,
        )}).`,
      );
    } catch (error) {
      Alert.alert('Snooze Error', error?.message || 'Could not snooze.');
    } finally {
      setSaving(false);
    }
  };

  const handleDismissReminder = async () => {
    setSaving(true);
    try {
      await dismissNoteReminder(noteId, true);
      setDateTimeText('');
      setReminderSent(false);
      Alert.alert('Reminder Removed', 'The reminder has been cleared.');
    } catch (error) {
      Alert.alert('Error', error?.message || 'Could not remove reminder.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    Alert.alert('Delete Note', 'Are you sure you want to delete this note?', [
      {text: 'Cancel', style: 'cancel'},
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteNoteById(noteId);
            navigation.goBack();
          } catch (error) {
            Alert.alert('Delete Error', error?.message || 'Could not delete.');
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backText}>← Back</Text>
        </Pressable>
        <Text style={styles.headerTitle}>Note Details & Reminder</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Text style={styles.label}>Title</Text>
          <TextInput
            style={styles.input}
            value={title}
            onChangeText={setTitle}
            placeholder="Note title"
            placeholderTextColor="#9CA3AF"
          />

          <Text style={styles.label}>Content</Text>
          <TextInput
            style={[styles.input, styles.contentInput]}
            value={content}
            onChangeText={setContent}
            placeholder="Write details..."
            placeholderTextColor="#9CA3AF"
            multiline
          />
        </View>

        {/* Reminder Scheduling Component (Part 2 Requirement) */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Reminder Schedule</Text>
          <Text style={styles.statusText}>
            Status:{' '}
            {dateTimeText
              ? reminderSent
                ? `Sent (${dateTimeText})`
                : `Scheduled for ${dateTimeText}`
              : 'No reminder set'}
          </Text>

          <Text style={styles.subLabel}>Quick Pick:</Text>
          <View style={styles.presetGrid}>
            {SCHEDULE_PRESETS.map(preset => (
              <Pressable
                key={preset.label}
                onPress={() => applyPresetMinutes(preset.minutes)}
                style={styles.presetBtn}>
                <Text style={styles.presetBtnText}>{preset.label}</Text>
              </Pressable>
            ))}
            <Pressable onPress={applyTomorrowMorning} style={styles.presetBtn}>
              <Text style={styles.presetBtnText}>Tomorrow 09:00</Text>
            </Pressable>
          </View>

          <Text style={styles.subLabel}>
            Date & Time (YYYY-MM-DD HH:mm):
          </Text>
          <TextInput
            style={styles.input}
            value={dateTimeText}
            onChangeText={val => {
              setDateTimeText(val);
              setReminderSent(false);
            }}
            placeholder="e.g. 2026-12-02 15:30"
            placeholderTextColor="#9CA3AF"
          />

          <View style={styles.reminderActionRow}>
            <Pressable
              onPress={handleSnooze}
              disabled={saving}
              style={styles.snoozeBtn}>
              <Text style={styles.snoozeBtnText}>
                Snooze (+{DEFAULT_SNOOZE_MINUTES}m)
              </Text>
            </Pressable>

            <Pressable
              onPress={
                dateTimeText ? handleDismissReminder : handleClearReminderField
              }
              disabled={saving}
              style={styles.clearRemBtn}>
              <Text style={styles.clearRemBtnText}>Remove Reminder</Text>
            </Pressable>
          </View>
        </View>

        <Pressable
          onPress={handleSave}
          disabled={saving}
          style={({pressed}) => [
            styles.saveBtn,
            (pressed || saving) && styles.btnPressed,
          ]}>
          {saving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.saveBtnText}>Save Changes</Text>
          )}
        </Pressable>

        <Pressable onPress={handleDelete} style={styles.deleteNoteBtn}>
          <Text style={styles.deleteNoteText}>Delete This Note</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  backBtn: {
    paddingVertical: 4,
    paddingRight: 10,
  },
  backText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#A21CAF',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
  },
  headerSpacer: {
    width: 48,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 36,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 4,
  },
  statusText: {
    fontSize: 13,
    color: '#B45309',
    fontWeight: '600',
    marginBottom: 12,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: '#374151',
    marginBottom: 6,
  },
  subLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4B5563',
    marginBottom: 6,
    marginTop: 4,
  },
  input: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    backgroundColor: '#F9FAFB',
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#111827',
    marginBottom: 12,
  },
  contentInput: {
    minHeight: 96,
    textAlignVertical: 'top',
    marginBottom: 4,
  },
  presetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  presetBtn: {
    backgroundColor: '#FDF4FF',
    borderWidth: 1,
    borderColor: '#F0ABFC',
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  presetBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#86198F',
  },
  reminderActionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  snoozeBtn: {
    flex: 1,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#93C5FD',
    borderRadius: 9,
    paddingVertical: 10,
    alignItems: 'center',
  },
  snoozeBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  clearRemBtn: {
    flex: 1,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: 9,
    paddingVertical: 10,
    alignItems: 'center',
  },
  clearRemBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#DC2626',
  },
  saveBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 12,
  },
  btnPressed: {
    opacity: 0.8,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  deleteNoteBtn: {
    borderWidth: 1,
    borderColor: '#FCA5A5',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  deleteNoteText: {
    color: '#DC2626',
    fontSize: 14,
    fontWeight: '700',
  },
});

export default NoteDetailScreen;
