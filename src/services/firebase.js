import { initializeApp } from 'firebase/app';
import { initializeAuth, getReactNativePersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';

const firebaseConfig = {
  apiKey: "AIzaSyCo3eKV6oLsV7auF0tqw7UFKK9jVzzsxUE",
  authDomain: "safegroup-c5b2c.firebaseapp.com",
  projectId: "safegroup-c5b2c",
  storageBucket: "safegroup-c5b2c.firebasestorage.app",
  messagingSenderId: "387184123720",
  appId: "1:387184123720:web:1a87f33f854fec6feadd7d"
};

const app = initializeApp(firebaseConfig);

export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage)
});
export const db = getFirestore(app);
export default app;
