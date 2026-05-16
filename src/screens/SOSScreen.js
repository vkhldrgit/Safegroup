// src/screens/SOSScreen.js
// Full-screen SOS panel — big red button + group selector

import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  Animated, Alert, ScrollView, ActivityIndicator
} from 'react-native';
import * as Location from 'expo-location';
import * as Haptics from 'expo-haptics';
import { useAuthStore } from '../hooks/useAuthStore';
import { getUserGroups, sendSOSAlert } from '../services/firestore';
import { broadcastSOSPush } from '../services/notifications';

const HOLD_SECONDS = 3;

export default function SOSScreen() {
  const { user, profile } = useAuthStore();
  const [groups, setGroups] = useState([]);
  const [selectedGroups, setSelectedGroups] = useState([]);
  const [holding, setHolding] = useState(false);
  const [countdown, setCountdown] = useState(HOLD_SECONDS);
  const [triggered, setTriggered] = useState(false);
  const [sending, setSending] = useState(false);
  const holdTimer = useRef(null);
  const countdownInterval = useRef(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!user) return;
    const unsub = getUserGroups(user.uid, (g) => {
      setGroups(g);
      setSelectedGroups(g.map(x => x.id)); // default: all selected
    });
    return unsub;
  }, [user]);

  // Pulse animation when holding
  useEffect(() => {
    if (holding) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.08, duration: 500, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 500, useNativeDriver: true }),
        ])
      ).start();
    } else {
      pulseAnim.stopAnimation();
      Animated.spring(pulseAnim, { toValue: 1, useNativeDriver: true }).start();
    }
  }, [holding]);

  const startHold = () => {
    setHolding(true);
    setCountdown(HOLD_SECONDS);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    let count = HOLD_SECONDS;
    countdownInterval.current = setInterval(() => {
      count -= 1;
      setCountdown(count);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      if (count <= 0) clearInterval(countdownInterval.current);
    }, 1000);

    holdTimer.current = setTimeout(fireSOS, HOLD_SECONDS * 1000);
  };

  const cancelHold = () => {
    setHolding(false);
    setCountdown(HOLD_SECONDS);
    clearTimeout(holdTimer.current);
    clearInterval(countdownInterval.current);
  };

  const fireSOS = async () => {
    setHolding(false);
    setSending(true);
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      let locData = null;
      if (status === 'granted') {
        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        locData = { latitude: loc.coords.latitude, longitude: loc.coords.longitude };
      }

      for (const groupId of selectedGroups) {
        const group = groups.find(g => g.id === groupId);
        if (!group) continue;
        await sendSOSAlert(groupId, user.uid, profile?.displayName || user.phoneNumber, locData);
        await broadcastSOSPush(group.members, user.uid, profile?.displayName, group.name);
      }

      setTriggered(true);
    } catch (e) {
      Alert.alert('SOS Failed', 'Could not send SOS. Please call emergency services directly.\n\n📞 999 / 112');
    } finally {
      setSending(false);
    }
  };

  const toggleGroup = (id) => {
    setSelectedGroups(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  if (triggered) {
    return (
      <View style={styles.triggeredContainer}>
        <Text style={styles.triggeredIcon}>✅</Text>
        <Text style={styles.triggeredTitle}>SOS Sent!</Text>
        <Text style={styles.triggeredSubtext}>
          Your location has been shared with {selectedGroups.length} group{selectedGroups.length !== 1 ? 's' : ''}.
          {'\n\n'}All members have been notified.
        </Text>
        <Text style={styles.emergencyNote}>
          📞 In a life-threatening emergency, call 999 or 112
        </Text>
        <TouchableOpacity style={styles.resetBtn} onPress={() => setTriggered(false)}>
          <Text style={styles.resetBtnText}>Done</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.pageTitle}>SOS Alert</Text>
      <Text style={styles.pageSubtext}>Hold the button for {HOLD_SECONDS} seconds to send an alert to your groups.</Text>

      {/* Big SOS Button */}
      <View style={styles.btnWrapper}>
        <Animated.View style={[styles.sosRing, holding && styles.sosRingActive, { transform: [{ scale: pulseAnim }] }]}>
          <TouchableOpacity
            style={[styles.sosBtn, holding && styles.sosBtnActive]}
            onPressIn={startHold}
            onPressOut={cancelHold}
            activeOpacity={1}
          >
            {sending ? (
              <ActivityIndicator color="#fff" size="large" />
            ) : (
              <>
                <Text style={styles.sosBtnIcon}>🚨</Text>
                <Text style={styles.sosBtnLabel}>
                  {holding ? countdown.toString() : 'SOS'}
                </Text>
                <Text style={styles.sosBtnHint}>
                  {holding ? 'Keep holding...' : 'Hold to send'}
                </Text>
              </>
            )}
          </TouchableOpacity>
        </Animated.View>
      </View>

      {/* Group selector */}
      <Text style={styles.sectionLabel}>Alert these groups:</Text>
      {groups.map(group => (
        <TouchableOpacity
          key={group.id}
          style={[styles.groupRow, selectedGroups.includes(group.id) && styles.groupRowSelected]}
          onPress={() => toggleGroup(group.id)}
        >
          <View style={styles.groupCheck}>
            {selectedGroups.includes(group.id) && <Text style={styles.checkmark}>✓</Text>}
          </View>
          <Text style={styles.groupRowName}>{group.name}</Text>
          <Text style={styles.groupRowMeta}>{group.members?.length} members</Text>
        </TouchableOpacity>
      ))}

      <View style={styles.emergencyInfo}>
        <Text style={styles.emergencyTitle}>🇮🇪 Emergency Numbers</Text>
        <Text style={styles.emergencyLine}>Police / Fire / Ambulance: 999 or 112</Text>
        <Text style={styles.emergencyLine}>Samaritans: 116 123</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f1117' },
  content: { paddingHorizontal: 20, paddingTop: 60, paddingBottom: 40 },
  pageTitle: { fontSize: 32, fontWeight: '800', color: '#fff' },
  pageSubtext: { fontSize: 15, color: '#666', marginTop: 8, marginBottom: 40, lineHeight: 22 },
  btnWrapper: { alignItems: 'center', marginBottom: 44 },
  sosRing: {
    width: 200, height: 200, borderRadius: 100,
    borderWidth: 3, borderColor: '#2d0a0a',
    justifyContent: 'center', alignItems: 'center',
    backgroundColor: '#1a0505',
  },
  sosRingActive: {
    borderColor: '#ff3b30',
    shadowColor: '#ff3b30', shadowOpacity: 0.6,
    shadowOffset: { width: 0, height: 0 }, shadowRadius: 30,
  },
  sosBtn: {
    width: 168, height: 168, borderRadius: 84,
    backgroundColor: '#1a0505', justifyContent: 'center',
    alignItems: 'center', borderWidth: 2, borderColor: '#ff3b30',
  },
  sosBtnActive: { backgroundColor: '#ff3b30' },
  sosBtnIcon: { fontSize: 36, marginBottom: 4 },
  sosBtnLabel: { fontSize: 36, fontWeight: '900', color: '#fff', lineHeight: 40 },
  sosBtnHint: { fontSize: 12, color: 'rgba(255,255,255,0.6)', marginTop: 4 },
  sectionLabel: {
    fontSize: 13, color: '#666', textTransform: 'uppercase',
    letterSpacing: 1, marginBottom: 12, fontWeight: '600',
  },
  groupRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#1a1d27', borderRadius: 14,
    padding: 14, marginBottom: 8,
    borderWidth: 1, borderColor: '#2a2d3a',
  },
  groupRowSelected: { borderColor: '#ff3b30' },
  groupCheck: {
    width: 24, height: 24, borderRadius: 12,
    borderWidth: 2, borderColor: '#ff3b30',
    justifyContent: 'center', alignItems: 'center',
    marginRight: 12,
  },
  checkmark: { color: '#ff3b30', fontWeight: '900', fontSize: 14 },
  groupRowName: { flex: 1, color: '#fff', fontWeight: '600', fontSize: 16 },
  groupRowMeta: { color: '#555', fontSize: 13 },
  emergencyInfo: {
    backgroundColor: '#1a1a0a', borderRadius: 14, padding: 16,
    marginTop: 28, borderWidth: 1, borderColor: '#3a3a10',
  },
  emergencyTitle: { color: '#fbbf24', fontWeight: '700', fontSize: 14, marginBottom: 8 },
  emergencyLine: { color: '#888', fontSize: 14, marginBottom: 4 },
  triggeredContainer: {
    flex: 1, backgroundColor: '#0a1a0a',
    justifyContent: 'center', alignItems: 'center',
    paddingHorizontal: 32,
  },
  triggeredIcon: { fontSize: 80, marginBottom: 20 },
  triggeredTitle: { fontSize: 32, fontWeight: '900', color: '#4ade80', marginBottom: 16 },
  triggeredSubtext: { fontSize: 16, color: '#aaa', textAlign: 'center', lineHeight: 26 },
  emergencyNote: { marginTop: 24, fontSize: 14, color: '#fbbf24', textAlign: 'center' },
  resetBtn: {
    marginTop: 40, backgroundColor: '#1a1d27',
    paddingHorizontal: 40, paddingVertical: 16, borderRadius: 14,
  },
  resetBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
});
