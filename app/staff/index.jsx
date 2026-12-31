import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
  StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
  const insets = useSafeAreaInsets();
  const currentUser = useAuthStore((s) => s.user);
  const isAdmin = currentUser?.role === 'admin';

  const staff = useAppStore((s) => s.staff);
  const staffError = useAppStore((s) => s.staffError);
  const loading = useAppStore((s) => s.loading);
  const fetchStaff = useAppStore((s) => s.fetchStaff);
  const inviteStaff = useAppStore((s) => s.inviteStaff);
  const updateStaff = useAppStore((s) => s.updateStaff);
  const resetStaffPassword = useAppStore((s) => s.resetStaffPassword);

  const [refreshing, setRefreshing] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [inviteUsername, setInviteUsername] = useState('');
  const [invitePassword, setInvitePassword] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('staff');
  const [inviteError, setInviteError] = useState('');
  const [inviting, setInviting] = useState(false);

  const [resetTarget, setResetTarget] = useState(null);
  const [resetPasswordValue, setResetPasswordValue] = useState('');
  const [resetError, setResetError] = useState('');
  const [resetting, setResetting] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await fetchStaff();
    } catch (err) {
      Alert.alert('Refresh Failed', err?.message || 'Could not refresh staff list.');
    } finally {
      setRefreshing(false);
    }
  }, [fetchStaff]);

  const handleInvite = async () => {
    setInviteError('');
    if (inviteName.trim().length < 2) {
      setInviteError('Name must be at least 2 characters.');
      return;
    }
    const cleanUsername = inviteUsername.trim().toLowerCase();
    const cleanEmail = inviteEmail.trim().toLowerCase();

    if (!USE_MOCK_DATA) {
      if (!/^[a-z0-9._-]{3,32}$/.test(cleanUsername)) {
        setInviteError('Username must be 3-32 lowercase letters, numbers, ., _, or -.');
        return;
      }
      if (invitePassword.length < 10) {
        setInviteError('Initial password must be at least 10 characters.');
        return;
      }
    } else if (!cleanEmail.includes('@')) {
      setInviteError('Enter a valid email address.');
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
        payload.password = invitePassword;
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
      setInviteError('');
      Alert.alert(
        USE_MOCK_DATA ? 'Added' : 'Created',
        USE_MOCK_DATA
          ? 'Demo staff member added to in-memory team list.'
          : 'Staff member created and ready to sign in with username & password.'
      );
    } catch (err) {
      setInviteError(err?.message || 'Could not add staff member.');
    } finally {
      setInviting(false);
    }
  };

  const handleConfirmResetPassword = async () => {
    if (!resetTarget) return;
    setResetError('');
    if (resetPasswordValue.length < 10) {
      setResetError('New password must be at least 10 characters.');
      return;
    }
    setResetting(true);
    try {
      await resetStaffPassword(resetTarget.id, resetPasswordValue);
      setResetTarget(null);
      setResetPasswordValue('');
      setResetError('');
      Alert.alert('Password Reset', 'Password updated and all active sessions for this user were revoked.');
    } catch (err) {
      setResetError(err?.message || 'Could not reset password.');
    } finally {
      setResetting(false);
    }
  };

  const handleToggleActive = (member) => {
    if (updatingId) return;
    if (member.id === currentUser?.id) {
      Alert.alert(
        'Blocked',
        USE_MOCK_DATA
          ? 'You cannot disable your own demo admin account.'
          : 'You cannot disable your own admin account.'
      );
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
            setUpdatingId(member.id);
            try {
              await updateStaff(member.id, { active: nextActive });
            } catch (err) {
              Alert.alert('Update Failed', err?.message || 'Could not update staff status.');
            } finally {
              setUpdatingId(null);
            }
          },
        },
      ]
    );
  };

  const handleToggleRole = (member) => {
    if (updatingId) return;
    if (member.id === currentUser?.id) {
      Alert.alert(
        'Blocked',
        USE_MOCK_DATA
          ? 'You cannot demote your own demo admin account.'
          : 'You cannot demote your own admin account.'
      );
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
            setUpdatingId(member.id);
            try {
              await updateStaff(member.id, { role: nextRole });
            } catch (err) {
              Alert.alert('Update Failed', err?.message || 'Could not update staff role.');
            } finally {
              setUpdatingId(null);
            }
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
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: Math.max(insets.bottom, 16) + 84 },
        ]}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        renderItem={({ item }) => {
          const isSelf = item.id === currentUser?.id;
          const isRowBusy = updatingId === item.id;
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
                        setResetError('');
                      }}
                      disabled={isRowBusy}
                      variant="outline"
                      size="sm"
                    />
                  )}
                  {!isSelf && (
                    <>
                      <Button
                        title={item.role === 'admin' ? 'MAKE STAFF' : 'MAKE ADMIN'}
                        onPress={() => handleToggleRole(item)}
                        disabled={isRowBusy}
                        loading={isRowBusy}
                        variant="outline"
                        size="sm"
                      />
                      <Button
                        title={item.active ? 'DISABLE' : 'ENABLE'}
                        onPress={() => handleToggleActive(item)}
                        disabled={isRowBusy}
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
          loading && staff.length === 0 ? (
            <View style={{ paddingVertical: 48, alignItems: 'center' }}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : staffError && staff.length === 0 ? (
            <EmptyState
              icon="warning"
              title="Could not load staff"
              subtitle={staffError}
              actionTitle="Retry"
              onAction={onRefresh}
            />
          ) : (
            <EmptyState
              icon="info"
              title="No staff accounts"
              subtitle={USE_MOCK_DATA ? 'Tap ADD STAFF to add a demo team member.' : 'Tap ADD STAFF to invite a team member.'}
            />
          )
        }
      />

      <TouchableOpacity
        style={[styles.fab, { bottom: Math.max(insets.bottom, 16) + 4 }]}
        onPress={() => {
          setInviteError('');
          setInviteOpen(true);
        }}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel="Add staff member"
      >
        <Icon name="add" size={20} color="#FFFFFF" />
        <Text style={styles.fabText}>ADD STAFF</Text>
      </TouchableOpacity>

      <BottomSheet
        visible={inviteOpen}
        onClose={() => {
          if (!inviting) setInviteOpen(false);
        }}
        dismissDisabled={inviting}
        title={USE_MOCK_DATA ? 'Add Demo Staff Member' : 'Invite Staff Member'}
      >
        <View style={{ paddingBottom: 12 }}>
          {inviteError ? (
            <Text style={styles.sheetError}>{inviteError}</Text>
          ) : null}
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
        onClose={() => {
          if (!resetting) setResetTarget(null);
        }}
        dismissDisabled={resetting}
        title={resetTarget ? `Reset Password — ${resetTarget.name}` : 'Reset Password'}
      >
        <View style={{ paddingBottom: 12 }}>
          {resetError ? (
            <Text style={styles.sheetError}>{resetError}</Text>
          ) : null}
          <FormField
            label="New Password (min 10 chars)"
            value={resetPasswordValue}
            onChangeText={(v) => {
              setResetPasswordValue(v);
              if (resetError) setResetError('');
            }}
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
    flexWrap: 'wrap',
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
    flexWrap: 'wrap',
    gap: 8,
  },
  sheetError: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.error,
    marginBottom: 10,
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
