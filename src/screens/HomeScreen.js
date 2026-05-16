import React, { useState, useEffect } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  Modal, TextInput, Alert, ActivityIndicator, Share,
  KeyboardAvoidingView, Platform
} from 'react-native';
import { useAuthStore } from '../hooks/useAuthStore';
import { createGroup, joinGroupByCode, getUserGroups } from '../services/firestore';

export default function HomeScreen({ navigation }) {
  const { user, profile } = useAuthStore();
  const [groups, setGroups] = useState([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [modalMode, setModalMode] = useState('create');
  const [inputValue, setInputValue] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user) return;
    const unsub = getUserGroups(user.uid, setGroups);
    return unsub;
  }, [user]);

  const handleCreate = async () => {
    if (!inputValue.trim()) return;
    setLoading(true);
    try {
      const groupId = await createGroup(inputValue.trim(), user.uid);
      setModalVisible(false);
      setInputValue('');
      Alert.alert(
        '✅ Group Created!',
        `Share this code with friends to join:\n\n${groupId}`,
        [
          { text: 'Share Code', onPress: () => Share.share({ message: `Join my SafeGroup! Code: ${groupId}` }) },
          { text: 'Done' }
        ]
      );
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async () => {
    if (!inputValue.trim()) return;
    setLoading(true);
    try {
      await joinGroupByCode(inputValue.trim(), user.uid);
      setModalVisible(false);
      setInputValue('');
    } catch (e) {
      Alert.alert('Invalid code', 'Group not found. Check the code and try again.');
    } finally {
      setLoading(false);
    }
  };

  const renderGroup = ({ item }) => (
    <TouchableOpacity
      style={styles.groupCard}
      onPress={() => navigation.navigate('Chat', { groupId: item.id, groupName: item.name, members: item.members })}
    >
      <View style={styles.groupAvatar}>
        <Text style={styles.groupAvatarText}>{item.name[0].toUpperCase()}</Text>
      </View>
      <View style={styles.groupInfo}>
        <Text style={styles.groupName}>{item.name}</Text>
        <Text style={styles.groupMeta}>{item.members?.length || 1} members</Text>
      </View>
      <Text style={styles.chevron}>›</Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Hi {profile?.displayName?.split(' ')[0] || 'there'} 👋</Text>
          <Text style={styles.headerTitle}>Your Groups</Text>
        </View>
        <TouchableOpacity style={styles.sosQuickBtn} onPress={() => navigation.navigate('SOS')}>
          <Text style={styles.sosQuickText}>🚨 SOS</Text>
        </TouchableOpacity>
      </View>

      {groups.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyIcon}>🛡️</Text>
          <Text style={styles.emptyText}>No groups yet</Text>
          <Text style={styles.emptySubtext}>Create or join a group to get started</Text>
        </View>
      ) : (
        <FlatList
          data={groups}
          keyExtractor={item => item.id}
          renderItem={renderGroup}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8 }}
        />
      )}

      <View style={styles.fabRow}>
        <TouchableOpacity
          style={[styles.fab, styles.fabSecondary]}
          onPress={() => { setModalMode('join'); setModalVisible(true); }}
        >
          <Text style={styles.fabText}>+ Join</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.fab}
          onPress={() => { setModalMode('create'); setModalVisible(true); }}
        >
          <Text style={styles.fabText}>+ Create</Text>
        </TouchableOpacity>
      </View>

      <Modal visible={modalVisible} transparent animationType="slide">
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <TouchableOpacity
            style={styles.modalDismiss}
            onPress={() => { setModalVisible(false); setInputValue(''); }}
          />
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {modalMode === 'create' ? '🛡️ New Group' : '🔑 Join Group'}
            </Text>
            <Text style={styles.modalLabel}>
              {modalMode === 'create' ? 'Group name' : 'Enter group code'}
            </Text>
            <TextInput
              style={styles.modalInput}
              value={inputValue}
              onChangeText={setInputValue}
              placeholder={modalMode === 'create' ? 'e.g. Dublin Cyclists' : 'Paste group code here'}
              placeholderTextColor="#555"
              autoFocus
            />
            <View style={styles.modalBtns}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => { setModalVisible(false); setInputValue(''); }}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalConfirmBtn, loading && styles.btnDisabled]}
                onPress={modalMode === 'create' ? handleCreate : handleJoin}
                disabled={loading}
              >
                {loading
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={styles.modalConfirmText}>
                      {modalMode === 'create' ? 'Create' : 'Join'}
                    </Text>
                }
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f1117' },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end',
    paddingHorizontal: 20, paddingTop: 60, paddingBottom: 20,
  },
  greeting: { fontSize: 14, color: '#666' },
  headerTitle: { fontSize: 28, fontWeight: '800', color: '#fff', marginTop: 2 },
  sosQuickBtn: {
    backgroundColor: '#ff3b30',
    paddingHorizontal: 16, paddingVertical: 10,
    borderRadius: 20,
  },
  sosQuickText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyIcon: { fontSize: 64, marginBottom: 16 },
  emptyText: { fontSize: 20, fontWeight: '700', color: '#fff' },
  emptySubtext: { fontSize: 14, color: '#555', marginTop: 8 },
  groupCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#1a1d27', borderRadius: 16,
    padding: 16, marginBottom: 12,
  },
  groupAvatar: {
    width: 46, height: 46, borderRadius: 23,
    backgroundColor: '#2a1f3d', justifyContent: 'center', alignItems: 'center',
  },
  groupAvatarText: { fontSize: 20, color: '#a78bfa' },
  groupInfo: { flex: 1, marginLeft: 14 },
  groupName: { fontSize: 16, fontWeight: '700', color: '#fff' },
  groupMeta: { fontSize: 13, color: '#555', marginTop: 3 },
  chevron: { fontSize: 22, color: '#444' },
  fabRow: {
    flexDirection: 'row', gap: 12,
    position: 'absolute', bottom: 34, right: 20,
  },
  fab: {
    backgroundColor: '#ff3b30', paddingHorizontal: 22,
    paddingVertical: 14, borderRadius: 30,
    shadowColor: '#ff3b30', shadowOpacity: 0.4,
    shadowOffset: { width: 0, height: 4 }, shadowRadius: 12,
  },
  fabSecondary: { backgroundColor: '#1a1d27', borderWidth: 1, borderColor: '#2a2d3a' },
  fabText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  modalDismiss: { flex: 1 },
  modalCard: {
    backgroundColor: '#1a1d27', borderTopLeftRadius: 28, borderTopRightRadius: 28,
    padding: 28, paddingBottom: 48,
  },
  modalTitle: { fontSize: 22, fontWeight: '800', color: '#fff', marginBottom: 20 },
  modalLabel: { fontSize: 13, color: '#666', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 1 },
  modalInput: {
    backgroundColor: '#0f1117', borderRadius: 14,
    paddingHorizontal: 18, paddingVertical: 16,
    fontSize: 16, color: '#fff', borderWidth: 1, borderColor: '#2a2d3a',
  },
  modalBtns: { flexDirection: 'row', gap: 12, marginTop: 20 },
  modalCancelBtn: {
    flex: 1, backgroundColor: '#0f1117',
    borderRadius: 14, paddingVertical: 16, alignItems: 'center',
    borderWidth: 1, borderColor: '#2a2d3a',
  },
  modalCancelText: { color: '#666', fontWeight: '600' },
  modalConfirmBtn: {
    flex: 1, backgroundColor: '#ff3b30',
    borderRadius: 14, paddingVertical: 16, alignItems: 'center',
  },
  modalConfirmText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  btnDisabled: { opacity: 0.5 },
});
