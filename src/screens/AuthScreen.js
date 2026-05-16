import React, { useState, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, ActivityIndicator, Alert
} from 'react-native';
import { FirebaseRecaptchaVerifierModal } from 'expo-firebase-recaptcha';
import { PhoneAuthProvider, signInWithCredential } from 'firebase/auth';
import { auth } from '../services/firebase';
import app from '../services/firebase';

export default function AuthScreen() {
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState('phone');
  const [loading, setLoading] = useState(false);
  const [verificationId, setVerificationId] = useState(null);
  const recaptchaVerifier = useRef(null);

  const sendOTP = async () => {
    const cleaned = phone.replace(/\s/g, '');
    if (!cleaned.startsWith('+') || cleaned.length < 10) {
      Alert.alert('Invalid number', 'Enter your number with country code e.g. +353 87 123 4567');
      return;
    }
    setLoading(true);
    try {
      const phoneProvider = new PhoneAuthProvider(auth);
      const vid = await phoneProvider.verifyPhoneNumber(
        cleaned,
        recaptchaVerifier.current
      );
      setVerificationId(vid);
      setStep('otp');
      Alert.alert('Code sent!', 'Enter 123456 as the test code');
    } catch (err) {
      Alert.alert('Error sending OTP', err.message);
    } finally {
      setLoading(false);
    }
  };

  const verifyOTP = async () => {
    if (otp.length !== 6) {
      Alert.alert('Invalid code', 'Please enter all 6 digits');
      return;
    }
    if (!verificationId) {
      Alert.alert('Error', 'Please request OTP first');
      return;
    }
    setLoading(true);
    try {
      const credential = PhoneAuthProvider.credential(verificationId, otp);
      const result = await signInWithCredential(auth, credential);
      Alert.alert('Success!', 'Logged in as ' + result.user.phoneNumber);
    } catch (err) {
      Alert.alert('Verify Error', err.code + ': ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <FirebaseRecaptchaVerifierModal
        ref={recaptchaVerifier}
        firebaseConfig={app.options}
        attemptInvisibleVerification={true}
      />

      <View style={styles.inner}>
        <View style={styles.header}>
          <Text style={styles.logo}>🛡️</Text>
          <Text style={styles.title}>SafeGroup</Text>
          <Text style={styles.subtitle}>Stay connected. Stay safe.</Text>
        </View>

        {step === 'phone' ? (
          <View>
            <Text style={styles.label}>Your phone number</Text>
            <TextInput
              style={styles.input}
              value={phone}
              onChangeText={setPhone}
              placeholder="+353 87 123 4567"
              placeholderTextColor="#555"
              keyboardType="phone-pad"
              autoFocus
            />
            <Text style={styles.hint}>Include your country code (e.g. +353 for Ireland)</Text>
            <TouchableOpacity
              style={[styles.btn, loading && styles.btnDisabled]}
              onPress={sendOTP}
              disabled={loading}
            >
              {loading
                ? <ActivityIndicator color="#fff" />
                : <Text style={styles.btnText}>Send OTP →</Text>
              }
            </TouchableOpacity>
          </View>
        ) : (
          <View>
            <Text style={styles.label}>Enter 6-digit code</Text>
            <Text style={styles.hint}>Sent to {phone} — use 123456 for testing</Text>
            <TextInput
              style={[styles.input, styles.otpInput]}
              value={otp}
              onChangeText={setOtp}
              placeholder="123456"
              placeholderTextColor="#555"
              keyboardType="number-pad"
              maxLength={6}
              autoFocus
            />
            <TouchableOpacity
              style={[styles.btn, loading && styles.btnDisabled]}
              onPress={verifyOTP}
              disabled={loading}
            >
              {loading
                ? <ActivityIndicator color="#fff" />
                : <Text style={styles.btnText}>Verify & Join →</Text>
              }
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setStep('phone')} style={styles.back}>
              <Text style={styles.backText}>← Change number</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f1117' },
  inner: { flex: 1, paddingHorizontal: 28, justifyContent: 'center' },
  header: { alignItems: 'center', marginBottom: 48 },
  logo: { fontSize: 64, marginBottom: 12 },
  title: { fontSize: 32, fontWeight: '800', color: '#fff', letterSpacing: -1 },
  subtitle: { fontSize: 15, color: '#666', marginTop: 6 },
  label: { fontSize: 13, fontWeight: '600', color: '#888', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 10 },
  hint: { fontSize: 12, color: '#555', marginBottom: 20, marginTop: 4 },
  input: {
    backgroundColor: '#1a1d27', borderRadius: 14,
    paddingHorizontal: 18, paddingVertical: 16,
    fontSize: 17, color: '#fff', borderWidth: 1, borderColor: '#2a2d3a',
  },
  otpInput: { fontSize: 28, letterSpacing: 12, textAlign: 'center' },
  btn: {
    backgroundColor: '#ff3b30', borderRadius: 14,
    paddingVertical: 16, alignItems: 'center', marginTop: 20,
  },
  btnDisabled: { opacity: 0.5 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  back: { alignItems: 'center', marginTop: 20 },
  backText: { color: '#666', fontSize: 14 },
});
