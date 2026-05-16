import { create } from 'zustand';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../services/firebase';
import { createUser, getUser } from '../services/firestore';
import { registerForPushNotifications } from '../services/notifications';

export const useAuthStore = create((set, get) => ({
  user: null,
  profile: null,
  loading: true,
  error: null,

  init: () => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          let profile = await getUser(firebaseUser.uid);
          if (!profile) {
            await createUser(firebaseUser.uid, firebaseUser.phoneNumber, firebaseUser.phoneNumber);
            profile = await getUser(firebaseUser.uid);
          }
          set({ user: firebaseUser, profile, loading: false });
        } catch (e) {
          console.error('Auth store error:', e);
          set({ user: firebaseUser, profile: null, loading: false });
        }
      } else {
        set({ user: null, profile: null, loading: false });
      }
    }, (error) => {
      console.error('Auth state error:', error);
      set({ loading: false });
    });
    return unsubscribe;
  },

  setProfile: (profile) => set({ profile }),

  signOut: async () => {
    const { signOut } = await import('firebase/auth');
    await signOut(auth);
    set({ user: null, profile: null });
  },
}));
