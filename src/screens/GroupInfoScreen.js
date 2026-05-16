import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Modal,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';
import { useAuthStore } from '../hooks/useAuthStore';
import {
    deleteGroup,
    exitGroup,
    getGroupMembers,
    listenGroup,
    renameGroup
} from '../services/firestore';

export default function GroupInfoScreen({ route, navigation }) {
  const { groupId } = route.params;
  const { user } = useAuthStore();
  const [group, setGroup] = useState(null);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [renameModal, setRenameModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [renaming, setRenaming] = useState(false);

  const isCreator = group?.createdBy === user?.uid;

  useEffect(() => {
    const unsub = listenGroup(groupId, async (groupData) => {
      setGroup(groupData);
      setNewName(groupData.name);
      const membersList = await getGroupMembers(groupData.members || []);
      setMembers(membersList);
      setLoading(false);
    });
    return unsub;
  }, [groupId]);

  const handleCopyCode = async () => {
    await Clipboard.setStringAsync(groupId);
    Alert.alert('Copied! 📋', 'Group code copied to clipboard. Share it with friends to join.');
  };

  const handleRename = async () => {
    if (!newName.trim()) return;
    setRenaming(true);
    try {
      await renameGroup(groupId, newName.trim());
      setRenameModal(false);
      navigation.setOptions({ title: newName.trim() });
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setRenaming(false);
    }
  };

  const handleExit = () => {
    Alert.alert(
      'Exit Group',
      `Are you sure you want to leave "${group?.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Exit', style: 'destructive',
          onPress: async () => {
            try {
              await exitGroup(groupId, user.uid);
              navigation.navigate('Home');
            } catch (e) {
              Alert.alert('Error', e.message);
            }
          }
        }
      ]
    );
  };

  const handleDelete = () => {
    Alert.alert(
      '🗑️ Delete Group',
      `This will permanently delete "${group?.name}" and all its messages for everyone. This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Forever', style: 'destructive',
          onPress: async () => {
            try {
              await deleteGroup(groupId);
              navigation.navigate('Home');
            } catch (e) {
              Alert.alert('Error', e.message);
            }
          }
        }
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color="#ff3b30" size="large" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>

      {/* Group Avatar */}
      <View style={styles.avatarSection}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{group?.name?.[0]?.toUpperCase()}</Text>
        </View>
        <Text style={styles.groupName}>{group?.name}</Text>
        <Text style={styles.groupMeta}>
          {members.length} members · Created by {isCreator ? 'you' : members.find(m => m.uid === group?.createdBy)?.displayName || 'unknown'}
        </Text>
      </View>

      {/* Creator Actions */}
      {isCreator && (
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Group Settings</Text>
          <TouchableOpacity style={styles.actionRow} onPress={() => setRenameModal(true)}>
            <Text style={styles.actionIcon}>✏️</Text>
            <Text style={styles.actionText}>Rename Group</Text>
            <Text style={styles.actionChevron}>›</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Members */}
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>{members.length} Members</Text>
        {members.map((member) => (
          <View key={member.uid} style={styles.memberRow}>
            <View style={styles.memberAvatar}>
              <Text style={styles.memberAvatarText}>
                {member.displayName?.[0]?.toUpperCase() || '?'}
              </Text>
            </View>
            <View style={styles.memberInfo}>
              <Text style={styles.memberName}>
                {member.displayName}
                {member.uid === user?.uid ? ' (You)' : ''}
                {member.uid === group?.createdBy ? ' 👑' : ''}
              </Text>
              <Text style={styles.memberPhone}>{member.phone}</Text>
            </View>
          </View>
        ))}
      </View>

      {/* Group Code with Copy Button */}
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Group Code</Text>
        <View style={styles.codeBox}>
          <View style={styles.codeRow}>
            <Text style={styles.codeText}>{groupId}</Text>
            <TouchableOpacity style={styles.copyBtn} onPress={handleCopyCode}>
              <Text style={styles.copyBtnText}>📋 Copy</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.codeHint}>Share this code so others can join</Text>
        </View>
      </View>

      {/* Danger Zone */}
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Danger Zone</Text>
        {!isCreator && (
          <TouchableOpacity style={styles.dangerRow} onPress={handleExit}>
            <Text style={styles.dangerIcon}>🚪</Text>
            <Text style={styles.dangerText}>Exit Group</Text>
          </TouchableOpacity>
        )}
        {isCreator && (
          <TouchableOpacity style={styles.dangerRow} onPress={handleDelete}>
            <Text style={styles.dangerIcon}>🗑️</Text>
            <Text style={styles.dangerText}>Delete Group</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Rename Modal */}
      <Modal visible={renameModal} transparent animationType="slide">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <TouchableOpacity style={styles.modalDismiss} onPress={() => setRenameModal(false)} />
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>✏️ Rename Group</Text>
            <Text style={styles.modalLabel}>New group name</Text>
            <TextInput
              style={styles.modalInput}
              value={newName}
              onChangeText={setNewName}
              placeholder="Enter new name"
              placeholderTextColor="#555"
              autoFocus
            />
            <View style={styles.modalBtns}>
              <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setRenameModal(false)}>
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalConfirmBtn, renaming && styles.btnDisabled]}
                onPress={handleRename}
                disabled={renaming}
              >
                {renaming
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={styles.modalConfirmText}>Save</Text>
                }
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f1117' },
  content: { paddingBottom: 40 },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f1117' },
  avatarSection: { alignItems: 'center', paddingTop: 32, paddingBottom: 24, borderBottomWidth: 1, borderBottomColor: '#1a1d27' },
  avatar: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#2a1f3d', justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  avatarText: { fontSize: 36, color: '#a78bfa' },
  groupName: { fontSize: 24, fontWeight: '800', color: '#fff', marginBottom: 6 },
  groupMeta: { fontSize: 13, color: '#555', textAlign: 'center', paddingHorizontal: 20 },
  section: { paddingHorizontal: 20, paddingTop: 24 },
  sectionLabel: { fontSize: 12, color: '#555', textTransform: 'uppercase', letterSpacing: 1, fontWeight: '600', marginBottom: 12 },
  actionRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1a1d27', borderRadius: 14, padding: 16, marginBottom: 8 },
  actionIcon: { fontSize: 18, marginRight: 12 },
  actionText: { flex: 1, fontSize: 15, color: '#fff', fontWeight: '500' },
  actionChevron: { fontSize: 20, color: '#444' },
  memberRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1a1d27', borderRadius: 14, padding: 14, marginBottom: 8 },
  memberAvatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#2a1f3d', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  memberAvatarText: { fontSize: 18, color: '#a78bfa' },
  memberInfo: { flex: 1 },
  memberName: { fontSize: 15, fontWeight: '600', color: '#fff' },
  memberPhone: { fontSize: 13, color: '#555', marginTop: 2 },
  codeBox: { backgroundColor: '#1a1d27', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#2a2d3a' },
  codeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  codeText: { fontSize: 13, color: '#a78bfa', fontFamily: 'monospace', flex: 1, marginRight: 10 },
  copyBtn: { backgroundColor: '#2a1f3d', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  copyBtnText: { fontSize: 13, color: '#a78bfa', fontWeight: '600' },
  codeHint: { fontSize: 12, color: '#555' },
  dangerRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#2d0a0a', borderRadius: 14, padding: 16, marginBottom: 8, borderWidth: 1, borderColor: '#3d1010' },
  dangerIcon: { fontSize: 18, marginRight: 12 },
  dangerText: { fontSize: 15, color: '#ff3b30', fontWeight: '600' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  modalDismiss: { flex: 1 },
  modalCard: { backgroundColor: '#1a1d27', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 28, paddingBottom: 48 },
  modalTitle: { fontSize: 22, fontWeight: '800', color: '#fff', marginBottom: 20 },
  modalLabel: { fontSize: 13, color: '#666', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 1 },
  modalInput: { backgroundColor: '#0f1117', borderRadius: 14, paddingHorizontal: 18, paddingVertical: 16, fontSize: 16, color: '#fff', borderWidth: 1, borderColor: '#2a2d3a' },
  modalBtns: { flexDirection: 'row', gap: 12, marginTop: 20 },
  modalCancelBtn: { flex: 1, backgroundColor: '#0f1117', borderRadius: 14, paddingVertical: 16, alignItems: 'center', borderWidth: 1, borderColor: '#2a2d3a' },
  modalCancelText: { color: '#666', fontWeight: '600' },
  modalConfirmBtn: { flex: 1, backgroundColor: '#ff3b30', borderRadius: 14, paddingVertical: 16, alignItems: 'center' },
  modalConfirmText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  btnDisabled: { opacity: 0.5 },
});