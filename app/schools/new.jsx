import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter, useLocalSearchParams, useNavigation } from 'expo-router';
import { colors, fonts, radii } from '@/theme';
import { AppHeader, StickyActionBar } from '@/components/layout';
import { Card, FormField, Toggle, BottomSheet, Button, Icon } from '@/components/ui';
import { ClassChipGrid } from '@/components/schools/ClassChipGrid';
import { LogoUploader } from '@/components/schools/LogoUploader';
import { useAppStore } from '@/store/useAppStore';
import { USE_MOCK_DATA } from '@/data/config';
import { AFFILIATION_BOARDS } from '@/constants';
import { ALL_CLASSES } from '@/utils/classes';

export default function AddSchoolScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const params = useLocalSearchParams();
  const editId = params.editId ? String(params.editId) : null;

  const schools = useAppStore((s) => s.schools);
  const loadingStore = useAppStore((s) => s.loading);
  const fetchSchools = useAppStore((s) => s.fetchSchools);
  const addSchool = useAppStore((s) => s.addSchool);
  const updateSchool = useAppStore((s) => s.updateSchool);
  const deleteSchool = useAppStore((s) => s.deleteSchool);

  const existingSchool = useMemo(
    () => (editId ? schools.find((s) => String(s.id) === editId) : null),
    [editId, schools]
  );

  const [fetchingMissing, setFetchingMissing] = useState(false);
  const [missingTried, setMissingTried] = useState(false);
  const hydratedIdRef = useRef(existingSchool ? String(existingSchool.id) : null);
  const skipDirtyCheckRef = useRef(false);

  useEffect(() => {
    if (!editId || existingSchool || USE_MOCK_DATA || missingTried) return;
    let active = true;
    setFetchingMissing(true);
    fetchSchools()
      .catch(() => undefined)
      .finally(() => {
        if (active) {
          setFetchingMissing(false);
          setMissingTried(true);
        }
      });
    return () => {
      active = false;
    };
  }, [editId, existingSchool, missingTried, fetchSchools]);

  const [logoUrl, setLogoUrl] = useState(existingSchool?.logoUrl || null);
  const [schoolName, setSchoolName] = useState(existingSchool?.name || '');
  const [shortName, setShortName] = useState(existingSchool?.shortName || '');
  const [board, setBoard] = useState(existingSchool?.board || 'CBSE');
  const [address, setAddress] = useState(existingSchool?.address || '');
  const [location, setLocation] = useState(existingSchool?.location || '');
  const [selectedClasses, setSelectedClasses] = useState(
    existingSchool?.classes?.length > 0 ? [...existingSchool.classes] : ALL_CLASSES.slice(0, 11)
  );
  const [showInCustomerApp, setShowInCustomerApp] = useState(
    existingSchool?.showInCustomerApp !== undefined
      ? existingSchool.showInCustomerApp
      : true
  );

  useEffect(() => {
    if (!existingSchool || hydratedIdRef.current === String(existingSchool.id)) return;
    hydratedIdRef.current = String(existingSchool.id);
    setLogoUrl(existingSchool.logoUrl || null);
    setSchoolName(existingSchool.name || '');
    setShortName(existingSchool.shortName || '');
    setBoard(existingSchool.board || 'CBSE');
    setAddress(existingSchool.address || '');
    setLocation(existingSchool.location || '');
    setSelectedClasses(
      existingSchool.classes?.length > 0 ? [...existingSchool.classes] : ALL_CLASSES.slice(0, 11)
    );
    setShowInCustomerApp(
      existingSchool.showInCustomerApp !== undefined ? existingSchool.showInCustomerApp : true
    );
  }, [existingSchool]);

  const initialSnapshot = useMemo(
    () =>
      JSON.stringify({
        logoUrl: existingSchool?.logoUrl || null,
        schoolName: existingSchool?.name || '',
        shortName: existingSchool?.shortName || '',
        board: existingSchool?.board || 'CBSE',
        address: existingSchool?.address || '',
        location: existingSchool?.location || '',
        selectedClasses:
          existingSchool?.classes?.length > 0 ? existingSchool.classes : ALL_CLASSES.slice(0, 11),
        showInCustomerApp:
          existingSchool?.showInCustomerApp !== undefined ? existingSchool.showInCustomerApp : true,
      }),
    [existingSchool]
  );

  const isDirty = useMemo(() => {
    if (editId && !existingSchool) return false;
    return (
      JSON.stringify({
        logoUrl,
        schoolName,
        shortName,
        board,
        address,
        location,
        selectedClasses,
        showInCustomerApp,
      }) !== initialSnapshot
    );
  }, [
    editId,
    existingSchool,
    logoUrl,
    schoolName,
    shortName,
    board,
    address,
    location,
    selectedClasses,
    showInCustomerApp,
    initialSnapshot,
  ]);

  const [boardSheetVisible, setBoardSheetVisible] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const isBusy = isSubmitting || isDeleting;

  useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', (e) => {
      if (!isDirty || skipDirtyCheckRef.current || isBusy) return;
      e.preventDefault();
      Alert.alert(
        'Discard Changes?',
        'You have unsaved changes to this school. Leave without saving?',
        [
          { text: 'Keep Editing', style: 'cancel' },
          {
            text: 'Discard',
            style: 'destructive',
            onPress: () => navigation.dispatch(e.data.action),
          },
        ]
      );
    });
    return unsubscribe;
  }, [navigation, isDirty, isBusy]);

  const activeBoardLabel =
    AFFILIATION_BOARDS.find((b) => b.value === board)?.label || board;

  const handleSaveSchool = async () => {
    const trimmedName = schoolName.trim();
    if (trimmedName.length < 2) {
      Alert.alert('Validation Error', 'School name must be at least 2 characters.');
      return;
    }
    if (trimmedName.length > 150) {
      Alert.alert('Validation Error', 'School name must not exceed 150 characters.');
      return;
    }
    const trimmedShort = shortName.trim();
    if (trimmedShort && trimmedShort.length < 2) {
      Alert.alert('Validation Error', 'Short name must be at least 2 characters (or leave blank).');
      return;
    }
    if (selectedClasses.length === 0) {
      Alert.alert('Validation Error', 'Please select at least one class.');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        name: trimmedName,
        shortName: trimmedShort || undefined,
        board,
        address: address.trim(),
        location: location.trim(),
        classes: selectedClasses,
        logoUrl: logoUrl || null,
        showInCustomerApp,
      };

      if (existingSchool) {
        await updateSchool(existingSchool.id, payload);
        skipDirtyCheckRef.current = true;
        Alert.alert('Updated', USE_MOCK_DATA ? 'School details updated in demo store!' : 'School details updated!', [
          { text: 'OK', onPress: () => router.back() },
        ]);
      } else {
        await addSchool(payload);
        skipDirtyCheckRef.current = true;
        Alert.alert('Saved', USE_MOCK_DATA ? 'New demo school added!' : 'New school added!', [
          { text: 'OK', onPress: () => router.back() },
        ]);
      }
    } catch (err) {
      Alert.alert('Save Failed', err?.message || 'Failed to save school.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = () => {
    if (!existingSchool) return;
    const count = Number(existingSchool.productCount) || 0;
    const productNote =
      count > 0
        ? `Its ${count} ${count === 1 ? 'product' : 'products'} will switch to Universal.`
        : 'Its products will switch to Universal.';
    Alert.alert(
      'Delete School',
      `Remove "${existingSchool.name}"? ${productNote}`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setIsDeleting(true);
            try {
              await deleteSchool(existingSchool.id);
              skipDirtyCheckRef.current = true;
              router.back();
            } catch (err) {
              Alert.alert('Delete Failed', err?.message || 'Could not delete school.');
            } finally {
              setIsDeleting(false);
            }
          },
        },
      ]
    );
  };

  if (editId && !existingSchool) {
    return (
      <View style={styles.screen}>
        <AppHeader
          title="Edit School"
          subtitle={fetchingMissing || loadingStore ? 'Loading...' : 'Not found'}
          showBack
        />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 }}>
          {fetchingMissing || loadingStore ? (
            <ActivityIndicator size="large" color={colors.primary} />
          ) : (
            <>
              <Text style={styles.cardHeader}>School not found</Text>
              <Text style={styles.cardSub}>
                This school may have been deleted or could not be loaded.
              </Text>
              <Button title="BACK TO SCHOOLS" onPress={() => router.back()} size="sm" />
            </>
          )}
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.screen}
    >
      <AppHeader
        title={existingSchool ? 'Edit School' : 'Add School'}
        subtitle={USE_MOCK_DATA ? 'PARTNER INSTITUTION (DEMO)' : 'PARTNER INSTITUTION'}
        showBack
        rightActions={
          existingSchool ? (
            <TouchableOpacity
              onPress={handleDelete}
              disabled={isBusy}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              accessibilityRole="button"
              accessibilityLabel="Delete school"
              accessibilityState={{ disabled: isBusy }}
            >
              {isDeleting ? (
                <ActivityIndicator size="small" color={colors.error} />
              ) : (
                <Icon name="delete" size={20} color={colors.error} />
              )}
            </TouchableOpacity>
          ) : null
        }
      />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Card style={styles.formCard}>
          <LogoUploader logoUri={logoUrl} onChangeLogo={setLogoUrl} />
        </Card>

        <Card style={styles.formCard}>
          <Text style={styles.cardHeader}>School Details</Text>

          <FormField
            label="School Name"
            value={schoolName}
            onChangeText={setSchoolName}
            placeholder="e.g. Greenfield Public School"
            required
          />

          <FormField
            label="Short Name (Optional)"
            value={shortName}
            onChangeText={setShortName}
            placeholder="e.g. GREENFIELD"
            helper="Min 2 characters if provided"
          />

          <FormField
            label="Affiliation Board"
            value={activeBoardLabel}
            editable={false}
            onPress={() => setBoardSheetVisible(true)}
            rightIcon={<Icon name="expand-more" size={20} color={colors.secondary} />}
          />

          <FormField
            label="City / Area (Location)"
            value={location}
            onChangeText={setLocation}
            placeholder="e.g. Civil Lines, Ludhiana"
          />

          <FormField
            label="Full Address"
            value={address}
            onChangeText={setAddress}
            placeholder="Campus address, sector, city, pin code..."
            multiline
            numberOfLines={2}
          />
        </Card>

        <Card style={styles.formCard}>
          <Text style={styles.cardHeader}>Classes covered by this school</Text>
          <Text style={styles.cardSub}>Select every class this school has.</Text>

          <ClassChipGrid
            selectedClasses={selectedClasses}
            onChangeClasses={setSelectedClasses}
            availableClasses={ALL_CLASSES}
            showPresets={true}
          />
        </Card>

        <Card style={styles.formCard}>
          <Toggle
            value={showInCustomerApp}
            onValueChange={setShowInCustomerApp}
            label="Show in customer app"
            description={USE_MOCK_DATA ? 'Toggle demo visibility flag for customer storefront' : 'Show this school and its uniforms on the customer storefront'}
          />
        </Card>
      </ScrollView>

      <StickyActionBar
        leftTitle="CANCEL"
        onLeftPress={() => router.back()}
        leftDisabled={isBusy}
        rightTitle={existingSchool ? 'UPDATE SCHOOL' : 'SAVE SCHOOL'}
        onRightPress={handleSaveSchool}
        rightLoading={isSubmitting}
        rightDisabled={isBusy}
      />

      <BottomSheet
        visible={boardSheetVisible}
        onClose={() => setBoardSheetVisible(false)}
        title="Select Affiliation Board"
      >
        <View style={styles.boardList}>
          {AFFILIATION_BOARDS.map((b) => {
            const isSelected = b.value === board;
            return (
              <TouchableOpacity
                key={b.value}
                onPress={() => {
                  setBoard(b.value);
                  setBoardSheetVisible(false);
                }}
                style={[styles.boardOptionRow, isSelected && styles.boardOptionRowActive]}
              >
                <Text
                  style={[
                    styles.boardOptionText,
                    isSelected && styles.boardOptionTextActive,
                  ]}
                >
                  {b.label}
                </Text>
                {isSelected && <Icon name="check" size={18} color={colors.primary} />}
              </TouchableOpacity>
            );
          })}
        </View>
      </BottomSheet>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    gap: 14,
    paddingBottom: 32,
  },
  formCard: {
    marginBottom: 0,
  },
  cardHeader: {
    fontFamily: fonts.bold,
    fontSize: 15,
    color: colors.ink,
    marginBottom: 4,
  },
  cardSub: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.muted,
    marginBottom: 12,
  },
  boardList: {
    paddingBottom: 12,
  },
  boardOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F0EC',
  },
  boardOptionRowActive: {
    backgroundColor: colors.blush,
    paddingHorizontal: 10,
    borderRadius: radii.md,
  },
  boardOptionText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.ink,
    flex: 1,
    marginRight: 8,
  },
  boardOptionTextActive: {
    fontFamily: fonts.bold,
    color: colors.primary,
  },
});
