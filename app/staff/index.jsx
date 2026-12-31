import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Alert,
  StyleSheet,
} from 'react-native';
import { colors, fonts, radii } from '@/theme';
import { AppHeader } from '@/components/layout';
import {
  StatusBadge,
  EmptyState,
  Button,
  BottomSheet,
  FormField,
  SegmentedControl,
  Icon,
} from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';
import { USE_MOCK_DATA } from '@/data/config';

export default function StaffManagementScreen() {
  const currentUser = useAuthStore((s) => s.user);
  const isAdmin = currentUser?.role === 'admin';

  const staff = useAppStore((s) => s.staff);
  const fetchStaff = useAppStore((s) => s.fetchStaff);
  const inviteStaff = useAppStore((s) => s.inviteStaff);
  const updateStaff = useAppStore((s) => s.updateStaff);
  const resetStaffPassword = useAppStore((s) => s.resetStaffPassword);

  const [refreshing, setRefreshing] = useState(false);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [inviteUsername, setInviteUsername] = useState('');
  const [invitePassword, setInvitePassword] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('staff');
  const [inviting, setInviting] = useState(false);

  const [resetTarget, setResetTarget] = useState(null);
  const [resetPasswordValue, setResetPasswordValue] = useState('');
  const [resetting, setResetting] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchStaff();
    setRefreshing(false);
  }, [fetchStaff]);

  const handleInvite = async () => {
    if (inviteName.trim().length < 2) {
      Alert.alert('Validation Error', 'Name must be at least 2 characters.');
      return;
    }
    const cleanUsername = inviteUsername.trim().toLowerCase();
    const cleanEmail = inviteEmail.trim().toLowerCase();

    if (!USE_MOCK_DATA) {
      if (!/^[a-z0-9._-]{3,32}$/.test(cleanUsername)) {
        Alert.alert('Validation Error', 'Username must be 3-32 lowercase letters, numbers, ., _, or -.');
        return;
      }
      if (!invitePassword && !cleanEmail) {
        Alert.alert('Validation Error', 'Provide an initial password (min 10 chars).');
        return;
      }
      if (invitePassword && invitePassword.length < 10) {
        Alert.alert('Validation Error', 'Initial password must be at least 10 characters.');
        return;
      }
    } else if (!cleanEmail.includes('@')) {
      Alert.alert('Validation Error', 'Enter a valid email address.');
      return;
    }

    setInviting(true);
    try {
      const payload = {
        name: inviteName.trim(),
        role: inviteRole,
      };
      if (!USE_MOCK_DATA) {
        payload.username = cleanUsername;
        if (cleanEmail) payload.email = cleanEmail;
        if (invitePassword) payload.password = invitePassword;
      } else {
        payload.email = cleanEmail;
      }
      await inviteStaff(payload);
      setInviteOpen(false);
      setInviteName('');
      setInviteUsername('');
      setInvitePassword('');
      setInviteEmail('');
      setInviteRole('staff');
      Alert.alert(
        USE_MOCK_DATA ? 'Added' : 'Created',
        USE_MOCK_DATA
          ? 'Demo staff member added to in-memory team list.'
          : 'Staff member created and ready to sign in with username & password.'
      );
    } catch (err) {
      Alert.alert('Invite Failed', err?.message || 'Could not add staff member.');
    } finally {
      setInviting(false);
    }
  };

  const handleConfirmResetPassword = async () => {
    if (!resetTarget) return;
    if (resetPasswordValue.length < 10) {
      Alert.alert('Validation Error', 'New password must be at least 10 characters.');
      return;
    }
    setResetting(true);
    try {
      await resetStaffPassword(resetTarget.id, resetPasswordValue);
      setResetTarget(null);
      setResetPasswordValue('');
      Alert.alert('Password Reset', 'Password updated and all active sessions for this user were revoked.');
    } catch (err) {
      Alert.alert('Reset Failed', err?.message || 'Could not reset password.');
    } finally {
      setResetting(false);
    }
  };

  const handleToggleActive = (member) => {
    if (member.id === currentUser?.id) {
      Alert.alert('Blocked', 'You cannot disable your own demo admin account.');
      return;
    }
    const nextActive = !member.active;
    Alert.alert(
      nextActive ? 'Reactivate Staff' : 'Disable Staff',
      `${nextActive ? 'Enable' : 'Disable'} ${member.name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: nextActive ? 'Enable' : 'Disable',
          style: nextActive ? 'default' : 'destructive',
          onPress: async () => {
            await updateStaff(member.id, { active: nextActive });
          },
        },
      ]
    );
  };

  const handleToggleRole = (member) => {
    if (member.id === currentUser?.id) {
      Alert.alert('Blocked', 'You cannot demote your own demo admin account.');
      return;
    }
    const nextRole = member.role === 'admin' ? 'staff' : 'admin';
    Alert.alert(
      'Change Role',
      `Change ${member.name}'s role to ${nextRole.toUpperCase()}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          onPress: async () => {
            await updateStaff(member.id, { role: nextRole });
          },
        },
      ]
    );
  };

  if (!isAdmin) {
    return (
      <View style={styles.screen}>
        <AppHeader title="Staff Management" subtitle="ADMIN ONLY" showBack />
        <EmptyState
          icon="info"
          title="Admin access required"
          subtitle={USE_MOCK_DATA ? 'Sign in with Demo Admin to view and manage team accounts.' : 'Sign in with an admin account to manage team members.'}
        />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <AppHeader
        title="Staff Management"
        subtitle={`${staff.length} ${USE_MOCK_DATA ? 'demo ' : ''}team ${staff.length === 1 ? 'member' : 'members'}`}
        showBack
      />

      <FlatList
        data={staff}
        keyExtractor={(item) => String(item.id)}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        renderItem={({ item }) => {
          const isSelf = item.id === currentUser?.id;
          return (
            <View style={styles.card}>
              <View style={styles.topRow}>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={styles.name}>
                    {item.name} {isSelf ? '(You)' : ''}
                  </Text>
                  <Text style={styles.email}>
                    {item.username ? `@${item.username}` : ''}{item.username && item.email ? ' • ' : ''}{item.email || ''}
                  </Text>
                </View>
                <StatusBadge
                  status={item.active ? 'active' : 'disabled'}
                  label={item.active ? 'ACTIVE' : 'DISABLED'}
                />
              </View>

              <View style={styles.bottomRow}>
                <Text style={styles.roleText}>Role: {item.role.toUpperCase()}</Text>
                <View style={styles.actions}>
                  {!USE_MOCK_DATA && (
                    <Button
                      title="RESET PWD"
                      onPress={() => {
                        setResetTarget(item);
                        setResetPasswordValue('');
                      }}
                      variant="outline"
                      size="sm"
                    />
                  )}
                  {!isSelf && (
                    <>
                      <Button
                        title={item.role === 'admin' ? 'MAKE STAFF' : 'MAKE ADMIN'}
                        onPress={() => handleToggleRole(item)}
                        variant="outline"
                        size="sm"
                      />
                      <Button
                        title={item.active ? 'DISABLE' : 'ENABLE'}
                        onPress={() => handleToggleActive(item)}
                        variant={item.active ? 'dark' : 'primary'}
                        size="sm"
                      />
                    </>
                  )}
                </View>
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          <EmptyState
            icon="info"
            title="No staff accounts"
            subtitle={USE_MOCK_DATA ? 'Tap ADD STAFF to add a demo team member.' : 'Tap ADD STAFF to invite a team member.'}
          />
        }
      />

      <TouchableOpacity
        style={styles.fab}
        onPress={() => setInviteOpen(true)}
        activeOpacity={0.85}
      >
        <Icon name="add" size={20} color="#FFFFFF" />
        <Text style={styles.fabText}>ADD STAFF</Text>
      </TouchableOpacity>

      <BottomSheet
        visible={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title={USE_MOCK_DATA ? 'Add Demo Staff Member' : 'Invite Staff Member'}
      >
        <View style={{ paddingBottom: 12 }}>
          <FormField
            label="Full Name"
            value={inviteName}
            onChangeText={setInviteName}
            placeholder="e.g. Rohan Joshi"
            required
          />
          {!USE_MOCK_DATA && (
            <>
              <FormField
                label="Username"
                value={inviteUsername}
                onChangeText={setInviteUsername}
                placeholder="e.g. rohan.staff"
                autoCapitalize="none"
                autoCorrect={false}
                required
              />
              <FormField
                label="Initial Password (min 10 chars)"
                value={invitePassword}
                onChangeText={setInvitePassword}
                placeholder="Set a strong password"
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                required
              />
            </>
          )}
          <FormField
            label={USE_MOCK_DATA ? 'Email Address' : 'Email Address (Optional)'}
            value={inviteEmail}
            onChangeText={setInviteEmail}
            placeholder={USE_MOCK_DATA ? 'rohan@vardhman.demo' : 'rohan@example.com'}
            keyboardType="email-address"
            autoCapitalize="none"
            required={USE_MOCK_DATA}
          />
          <Text style={styles.subLabel}>Role</Text>
          <SegmentedControl
            options={[
              { value: 'staff', label: 'Staff' },
              { value: 'admin', label: 'Admin' },
            ]}
            value={inviteRole}
            onChange={setInviteRole}
          />

          <Button
            title={inviting ? 'ADDING...' : 'ADD MEMBER'}
            onPress={handleInvite}
            loading={inviting}
            disabled={inviting}
            style={{ marginTop: 16 }}
          />
        </View>
      </BottomSheet>

      <BottomSheet
        visible={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title={resetTarget ? `Reset Password — ${resetTarget.name}` : 'Reset Password'}
      >
        <View style={{ paddingBottom: 12 }}>
          <FormField
            label="New Password (min 10 chars)"
            value={resetPasswordValue}
            onChangeText={setResetPasswordValue}
            placeholder="Enter new password"
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            required
          />
          <Button
            title={resetting ? 'RESETTING...' : 'SET NEW PASSWORD'}
            onPress={handleConfirmResetPassword}
            loading={resetting}
            disabled={resetting}
            style={{ marginTop: 12 }}
          />
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  listContent: {
    padding: 16,
    paddingBottom: 100,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  name: {
    fontFamily: fonts.bold,
    fontSize: 14,
    color: colors.ink,
  },
  email: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.muted,
    marginTop: 2,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#F3F0EC',
    paddingTop: 10,
    gap: 8,
  },
  roleText: {
    fontFamily: fonts.semiBold,
    fontSize: 11,
    color: colors.secondary,
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  subLabel: {
    fontFamily: fonts.semiBold,
    fontSize: 12,
    color: colors.secondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  fab: {
    position: 'absolute',
    bottom: 20,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: radii.full,
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 6,
  },
  fabText: {
    fontFamily: fonts.bold,
    fontSize: 12,
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
});
