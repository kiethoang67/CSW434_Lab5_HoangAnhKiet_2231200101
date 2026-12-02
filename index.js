/**
 * @format
 */

import {AppRegistry} from 'react-native';
import {
  getMessaging,
  setBackgroundMessageHandler,
} from '@react-native-firebase/messaging';
import App from './App';
import {name as appName} from './app.json';

// Register background/quit-state FCM handler for Android (Lab 5 & Lab 6 requirement)
setBackgroundMessageHandler(getMessaging(), async remoteMessage => {
  console.log('Handled background FCM message:', remoteMessage?.messageId);
});

AppRegistry.registerComponent(appName, () => App);
