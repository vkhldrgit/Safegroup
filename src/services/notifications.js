// src/services/notifications.js
// Expo push notifications + SOS alert broadcast

import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { updatePushToken, getGroupMembers, getUser } from './firestore';

// Configure how notifications appear when app is foregrounded
Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    const isSOS = notification.request.content.data?.type === 'sos';
    return {
      shouldShowAlert: true,
      shouldPlaySound: isSOS,   // loud sound for SOS
      shouldSetBadge: true,
      priority: isSOS
        ? Notifications.AndroidNotificationPriority.MAX
        : Notifications.AndroidNotificationPriority.DEFAULT,
    };
  },
});

// Register device and save token to Firestore
export const registerForPushNotifications = async (uid) => {
  if (!Device.isDevice) {
    console.warn('Push notifications only work on physical devices');
    return null;
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    console.warn('Push notification permission denied');
    return null;
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('sos', {
      name: 'SOS Alerts',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#FF0000',
      sound: 'default',
    });
    await Notifications.setNotificationChannelAsync('messages', {
      name: 'Group Messages',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  const token = (await Notifications.getExpoPushTokenAsync()).data;
  if (uid) await updatePushToken(uid, token);
  return token;
};

// Send SOS push notification to all group members
// NOTE: In production, move this to a Firebase Cloud Function
// to avoid exposing member tokens to clients.
export const broadcastSOSPush = async (groupMemberUids, senderUid, senderName, groupName) => {
  const messages = [];

  for (const uid of groupMemberUids) {
    if (uid === senderUid) continue; // Don't notify sender
    const user = await getUser(uid);
    if (user?.expoPushToken) {
      messages.push({
        to: user.expoPushToken,
        sound: 'default',
        title: '🚨 SOS ALERT!',
        body: `${senderName} needs help! Check ${groupName} now.`,
        data: { type: 'sos', groupName },
        priority: 'high',
        channelId: 'sos',
      });
    }
  }

  if (messages.length === 0) return;

  // Expo push API (no server needed for development)
  try {
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(messages),
    });
  } catch (err) {
    console.error('Push broadcast failed:', err);
  }
};

// Send normal group message notification
export const sendMessageNotification = async (groupMemberUids, senderUid, senderName, messageText, groupName) => {
  const messages = [];

  for (const uid of groupMemberUids) {
    if (uid === senderUid) continue;
    const user = await getUser(uid);
    if (user?.expoPushToken) {
      messages.push({
        to: user.expoPushToken,
        title: `${groupName}`,
        body: `${senderName}: ${messageText.slice(0, 80)}`,
        data: { type: 'message' },
        channelId: 'messages',
      });
    }
  }

  if (messages.length === 0) return;

  try {
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(messages),
    });
  } catch (err) {
    console.error('Message notification failed:', err);
  }
};
