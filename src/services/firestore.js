import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where
} from 'firebase/firestore';
import { db } from './firebase';

// ─── USERS ──────────────────────────────────────────────────

export const createUser = async (uid, phone, displayName) => {
  await setDoc(doc(db, 'users', uid), {
    uid, phone,
    displayName: displayName || phone,
    avatar: null,
    createdAt: serverTimestamp(),
    expoPushToken: null,
  });
};

export const getUser = async (uid) => {
  const snap = await getDoc(doc(db, 'users', uid));
  return snap.exists() ? snap.data() : null;
};

export const updatePushToken = async (uid, token) => {
  await updateDoc(doc(db, 'users', uid), { expoPushToken: token });
};

export const updateUserLocation = async (uid, location) => {
  await updateDoc(doc(db, 'users', uid), {
    location: {
      latitude: location.coords.latitude,
      longitude: location.coords.longitude,
      updatedAt: serverTimestamp(),
    }
  });
};

// ─── GROUPS ─────────────────────────────────────────────────

export const createGroup = async (name, creatorUid) => {
  const ref = await addDoc(collection(db, 'groups'), {
    name,
    createdBy: creatorUid,
    members: [creatorUid],
    createdAt: serverTimestamp(),
  });
  return ref.id;
};

export const joinGroupByCode = async (groupId, uid) => {
  const groupRef = doc(db, 'groups', groupId);
  const snap = await getDoc(groupRef);
  if (!snap.exists()) throw new Error('Group not found');
  await updateDoc(groupRef, { members: arrayUnion(uid) });
  return snap.data();
};

export const getUserGroups = (uid, callback) => {
  const q = query(collection(db, 'groups'), where('members', 'array-contains', uid));
  return onSnapshot(q, (snap) => {
    const groups = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    callback(groups);
  });
};

export const getGroupMembers = async (memberUids) => {
  const promises = memberUids.map(uid => getDoc(doc(db, 'users', uid)));
  const snaps = await Promise.all(promises);
  return snaps.filter(s => s.exists()).map(s => s.data());
};

export const listenGroup = (groupId, callback) => {
  return onSnapshot(doc(db, 'groups', groupId), (snap) => {
    if (snap.exists()) callback({ id: snap.id, ...snap.data() });
  });
};

export const renameGroup = async (groupId, newName) => {
  await updateDoc(doc(db, 'groups', groupId), { name: newName });
};

export const exitGroup = async (groupId, uid) => {
  await updateDoc(doc(db, 'groups', groupId), { members: arrayRemove(uid) });
};

export const deleteGroup = async (groupId) => {
  const messagesRef = collection(db, 'groups', groupId, 'messages');
  const messagesSnap = await getDocs(messagesRef);
  const deletePromises = messagesSnap.docs.map(d => deleteDoc(d.ref));
  await Promise.all(deletePromises);
  await deleteDoc(doc(db, 'groups', groupId));
};

// ─── MESSAGES ───────────────────────────────────────────────

export const sendMessage = async (groupId, uid, displayName, text, type = 'text', locationData = null) => {
  await addDoc(collection(db, 'groups', groupId, 'messages'), {
    uid, displayName, text, type,
    location: locationData,
    createdAt: serverTimestamp(),
  });
};

export const listenMessages = (groupId, callback) => {
  const q = query(
    collection(db, 'groups', groupId, 'messages'),
    orderBy('createdAt', 'asc')
  );
  return onSnapshot(q, (snap) => {
    const messages = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    callback(messages);
  });
};

// ─── SOS ────────────────────────────────────────────────────

export const sendSOSAlert = async (groupId, uid, displayName, location) => {
  await sendMessage(
    groupId, uid, displayName,
    `🚨 SOS ALERT from ${displayName}!\nLocation shared below. Please respond immediately.`,
    'sos', location
  );
  await addDoc(collection(db, 'sos_events'), {
    groupId, uid, displayName, location,
    triggeredAt: serverTimestamp(),
    resolved: false,
  });
};