import React, {useCallback, useEffect, useState} from 'react';
import {Alert, PermissionsAndroid, Platform, StatusBar} from 'react-native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {NavigationContainer} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {
  getMessaging,
  getToken,
  onMessage,
  onNotificationOpenedApp,
  getInitialNotification,
  onTokenRefresh,
} from '@react-native-firebase/messaging';

import LoginScreen from './screens/LoginScreen';
import HomeScreen from './screens/HomeScreen';
import NoteDetailScreen from './screens/NoteDetailScreen';
import {saveUserFcmToken, subscribeAuthState} from './src/services/authService';
import {
  dismissNoteReminder,
  snoozeNoteReminder,
} from './src/services/noteService';
import {DEFAULT_SNOOZE_MINUTES} from './src/config/firebaseConfig';

const Stack = createNativeStackNavigator();

export default function App() {
  const [initializing, setInitializing] = useState(true);
  const [user, setUser] = useState(null);

  const presentReminderNotificationPrompt = useCallback(remoteMessage => {
    if (!remoteMessage) {
      return;
    }
    const title = remoteMessage.notification?.title || 'Taking-Note';
    const body =
      remoteMessage.notification?.body || 'You have a new notification.';
    const noteId = remoteMessage.data?.noteId;
    const isReminder = remoteMessage.data?.type === 'REMINDER_DUE' || Boolean(noteId && title.startsWith('Reminder:'));

    if (isReminder && noteId) {
      Alert.alert(title, body, [
        {
          text: `Snooze (+${DEFAULT_SNOOZE_MINUTES}m)`,
          onPress: () => {
            snoozeNoteReminder(noteId, DEFAULT_SNOOZE_MINUTES).catch(() => {});
          },
        },
        {
          text: 'Dismiss',
          style: 'cancel',
          onPress: () => {
            dismissNoteReminder(noteId, false).catch(() => {});
          },
        },
      ]);
    } else {
      Alert.alert(title, body);
    }
  }, []);

  useEffect(() => {
    const messagingInstance = getMessaging();
    let unsubscribeTokenRefresh = () => {};

    const unsubscribeAuth = subscribeAuthState(async currentUser => {
      setUser(currentUser);
      setInitializing(false);

      unsubscribeTokenRefresh();
      unsubscribeTokenRefresh = () => {};

      if (currentUser) {
        try {
          if (Platform.OS === 'android' && Platform.Version >= 33) {
            await PermissionsAndroid.request(
              PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
            );
          }
          const fcmToken = await getToken(messagingInstance);
          if (fcmToken) {
            await saveUserFcmToken(currentUser, fcmToken);
          }
          unsubscribeTokenRefresh = onTokenRefresh(
            messagingInstance,
            async refreshedToken => {
              await saveUserFcmToken(currentUser, refreshedToken).catch(
                () => {},
              );
            },
          );
        } catch (err) {
          console.warn('FCM setup warning:', err?.message || err);
        }
      }
    });

    // Foreground FCM handler
    const unsubscribeMsg = onMessage(messagingInstance, async remoteMessage => {
      presentReminderNotificationPrompt(remoteMessage);
    });

    // Background -> Foreground notification tap handler
    const unsubscribeOpened = onNotificationOpenedApp(
      messagingInstance,
      remoteMessage => {
        if (remoteMessage?.data?.type === 'REMINDER_DUE') {
          presentReminderNotificationPrompt(remoteMessage);
        }
      },
    );

    // Quit state -> Launch notification tap handler
    getInitialNotification(messagingInstance)
      .then(initialMessage => {
        if (initialMessage?.data?.type === 'REMINDER_DUE') {
          presentReminderNotificationPrompt(initialMessage);
        }
      })
      .catch(() => {});

    return () => {
      unsubscribeAuth();
      unsubscribeTokenRefresh();
      unsubscribeMsg();
      unsubscribeOpened();
    };
  }, [presentReminderNotificationPrompt]);

  if (initializing) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <NavigationContainer>
        <Stack.Navigator screenOptions={{headerShown: false}}>
          {user ? (
            <>
              <Stack.Screen name="Home" component={HomeScreen} />
              <Stack.Screen name="NoteDetail" component={NoteDetailScreen} />
            </>
          ) : (
            <Stack.Screen name="Login" component={LoginScreen} />
          )}
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
