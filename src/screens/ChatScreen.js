// src/screens/ChatScreen.js
// Real-time group chat with SOS messages and location sharing

import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Linking,
  Platform,
  StyleSheet,
  Text,
  TextInput, TouchableOpacity,
  View
} from 'react-native';
import { useAuthStore } from '../hooks/useAuthStore';
import { listenMessages, sendMessage, sendSOSAlert } from '../services/firestore';
import { broadcastSOSPush, sendMessageNotification } from '../services/notifications';

export default function ChatScreen({ route, navigation }) {
  const { groupId, groupName, members } = route.params;
  const { user, profile } = useAuthStore();
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [sosCountdown, setSosCountdown] = useState(null);
  const flatListRef = useRef(null);
  const sosHoldRef = useRef(null);

  useEffect(() => {
    navigation.setOptions({
      title: groupName,
      headerRight: () => (
    <TouchableOpacity
      style={{ marginRight: 16 }}
      onPress={() => navigation.navigate('GroupInfo', { groupId })}
    >
      <Text style={{ fontSize: 22 }}>👥</Text>
    </TouchableOpacity>
  ),
});
    const unsub = listenMessages(groupId, setMessages);
    return unsub;
  }, [groupId]);

  const handleSend = async () => {
    if (!text.trim()) return;
    const msg = text.trim();
    setText('');
    await sendMessage(groupId, user.uid, profile?.displayName || user.phoneNumber, msg, 'text');
    await sendMessageNotification(members, user.uid, profile?.displayName, msg, groupName);
  };

  const handleSOS = useCallback(async (location) => {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    const locData = location ? {
      latitude: location.coords.latitude,
      longitude: location.coords.longitude,
    } : null;
    await sendSOSAlert(groupId, user.uid, profile?.displayName || user.phoneNumber, locData);
    await broadcastSOSPush(members, user.uid, profile?.displayName, groupName);
  }, [groupId, user, profile, members, groupName]);

  const shareLocation = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission denied', 'Location access is needed to share your location.');
      return;
    }
    const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    await sendMessage(
      groupId, user.uid, profile?.displayName || user.phoneNumber,
      '📍 Shared their location',
      'location',
      { latitude: loc.coords.latitude, longitude: loc.coords.longitude }
    );
  };

  const openMap = (lat, lng) => {
    const url = Platform.OS === 'ios'
      ? `maps://?ll=${lat},${lng}&q=Location`
      : `geo:${lat},${lng}?q=${lat},${lng}`;
    Linking.openURL(url);
  };

  const renderMessage = ({ item }) => {
    const isMe = item.uid === user?.uid;
    const isSOS = item.type === 'sos';

    if (isSOS) {
      return (
        <View style={styles.sosMessage}>
          <Text style={styles.sosBadge}>🚨 SOS ALERT</Text>
          <Text style={styles.sosText}>{item.text}</Text>
          {item.location && (
            <TouchableOpacity
              style={styles.locationBtn}
              onPress={() => openMap(item.location.latitude, item.location.longitude)}
            >
              <Text style={styles.locationBtnText}>📍 Open Location in Maps</Text>
            </TouchableOpacity>
          )}
          <Text style={styles.msgTime}>
            {item.createdAt?.toDate?.()?.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </Text>
        </View>
      );
    }

    if (item.type === 'location') {
      return (
        <View style={[styles.bubble, isMe ? styles.bubbleMe : styles.bubbleThem]}>
          {!isMe && <Text style={styles.senderName}>{item.displayName}</Text>}
          <TouchableOpacity onPress={() => openMap(item.location.latitude, item.location.longitude)}>
            <Text style={styles.locationLink}>📍 Tap to view location</Text>
            <Text style={styles.locationCoords}>
              {item.location.latitude.toFixed(4)}, {item.location.longitude.toFixed(4)}
            </Text>
          </TouchableOpacity>
          <Text style={[styles.msgTime, isMe && styles.msgTimeMe]}>
            {item.createdAt?.toDate?.()?.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </Text>
        </View>
      );
    }

    return (
      <View style={[styles.bubble, isMe ? styles.bubbleMe : styles.bubbleThem]}>
        {!isMe && <Text style={styles.senderName}>{item.displayName}</Text>}
        <Text style={[styles.bubbleText, isMe && styles.bubbleTextMe]}>{item.text}</Text>
        <Text style={[styles.msgTime, isMe && styles.msgTimeMe]}>
          {item.createdAt?.toDate?.()?.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </Text>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={88}
    >
      <FlatList
        ref={flatListRef}
        data={messages}
        keyExtractor={item => item.id}
        renderItem={renderMessage}
        contentContainerStyle={styles.messageList}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
      />

      {/* Input bar */}
      <View style={styles.inputBar}>
        <TouchableOpacity style={styles.locBtn} onPress={shareLocation}>
          <Text style={styles.locBtnIcon}>📍</Text>
        </TouchableOpacity>

        <TextInput
          style={styles.input}
          value={text}
          onChangeText={setText}
          placeholder="Message..."
          placeholderTextColor="#555"
          multiline
        />

        {text.trim() ? (
          <TouchableOpacity style={styles.sendBtn} onPress={handleSend}>
            <Text style={styles.sendBtnText}>↑</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={styles.sosBtnSmall}
            onLongPress={() => handleSOS(null)}
            delayLongPress={3000}
            onPressIn={() => {
              // Show visual countdown
              setSosCountdown(3);
              const interval = setInterval(() => {
                setSosCountdown(prev => {
                  if (prev <= 1) { clearInterval(interval); return null; }
                  return prev - 1;
                });
              }, 1000);
              sosHoldRef.current = interval;
            }}
            onPressOut={() => {
              clearInterval(sosHoldRef.current);
              setSosCountdown(null);
            }}
          >
            <Text style={styles.sosBtnText}>
              {sosCountdown !== null ? sosCountdown : '🚨'}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {sosCountdown !== null && (
        <View style={styles.sosOverlay}>
          <Text style={styles.sosOverlayText}>Hold for SOS...</Text>
          <Text style={styles.sosOverlayCount}>{sosCountdown}</Text>
          <Text style={styles.sosOverlayHint}>Release to cancel</Text>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f1117' },
  messageList: { paddingHorizontal: 16, paddingVertical: 12, paddingBottom: 20 },
  bubble: {
    maxWidth: '78%', borderRadius: 18, padding: 12,
    marginBottom: 8, backgroundColor: '#1a1d27',
    alignSelf: 'flex-start',
  },
  bubbleMe: { backgroundColor: '#1e3a5f', alignSelf: 'flex-end' },
  bubbleThem: {},
  senderName: { fontSize: 11, color: '#a78bfa', fontWeight: '700', marginBottom: 4 },
  bubbleText: { fontSize: 15, color: '#ccc', lineHeight: 21 },
  bubbleTextMe: { color: '#fff' },
  msgTime: { fontSize: 10, color: '#555', marginTop: 4, alignSelf: 'flex-end' },
  msgTimeMe: { color: 'rgba(255,255,255,0.4)' },
  locationLink: { fontSize: 15, color: '#60a5fa', fontWeight: '600' },
  locationCoords: { fontSize: 11, color: '#555', marginTop: 2 },
  sosMessage: {
    backgroundColor: '#2d0a0a',
    borderWidth: 1.5, borderColor: '#ff3b30',
    borderRadius: 18, padding: 16, marginBottom: 10,
    marginHorizontal: 8,
  },
  sosBadge: {
    fontSize: 13, fontWeight: '800', color: '#ff3b30',
    textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8,
  },
  sosText: { fontSize: 15, color: '#ffccc9', lineHeight: 22 },
  locationBtn: {
    backgroundColor: '#ff3b30', borderRadius: 10,
    padding: 12, alignItems: 'center', marginTop: 12,
  },
  locationBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  inputBar: {
    flexDirection: 'row', alignItems: 'flex-end',
    paddingHorizontal: 12, paddingVertical: 10,
    borderTopWidth: 1, borderTopColor: '#1a1d27',
    backgroundColor: '#0f1117', gap: 8,
  },
  locBtn: {
    width: 40, height: 40, justifyContent: 'center', alignItems: 'center',
  },
  locBtnIcon: { fontSize: 22 },
  input: {
    flex: 1, backgroundColor: '#1a1d27',
    borderRadius: 22, paddingHorizontal: 16,
    paddingTop: 10, paddingBottom: 10,
    fontSize: 15, color: '#fff',
    maxHeight: 100, borderWidth: 1, borderColor: '#2a2d3a',
  },
  sendBtn: {
    width: 40, height: 40, backgroundColor: '#ff3b30',
    borderRadius: 20, justifyContent: 'center', alignItems: 'center',
  },
  sendBtnText: { color: '#fff', fontWeight: '900', fontSize: 18 },
  sosBtnSmall: {
    width: 40, height: 40, backgroundColor: '#2d0a0a',
    borderRadius: 20, justifyContent: 'center', alignItems: 'center',
    borderWidth: 1.5, borderColor: '#ff3b30',
  },
  sosBtnText: { fontSize: 18 },
  sosOverlay: {
    position: 'absolute', left: 0, right: 0, bottom: 70,
    backgroundColor: 'rgba(255,59,48,0.95)',
    padding: 24, alignItems: 'center',
    borderRadius: 20, marginHorizontal: 20,
    shadowColor: '#ff3b30', shadowOpacity: 0.6,
    shadowOffset: { width: 0, height: 8 }, shadowRadius: 20,
  },
  sosOverlayText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  sosOverlayCount: { color: '#fff', fontWeight: '900', fontSize: 64, lineHeight: 72 },
  sosOverlayHint: { color: 'rgba(255,255,255,0.7)', fontSize: 13 },
});
