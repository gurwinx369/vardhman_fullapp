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
import {
  Card,
  FormField,
  SegmentedControl,
  Chip,
  Toggle,
  BottomSheet,
  Button,
  Icon,
} from '@/components/ui';
import { SizeStockTable } from '@/components/products/SizeStockTable';
import { PhotoUploader } from '@/components/products/PhotoUploader';
import { ClassChipGrid } from '@/components/schools/ClassChipGrid';
import { useAppStore } from '@/store/useAppStore';
import { USE_MOCK_DATA } from '@/data/config';
import { PRODUCT_CATEGORIES, GENDERS } from '@/constants';
import { ALL_CLASSES } from '@/utils/classes';

function mapSizesForForm(product) {
  if (product?.sizes?.length > 0) {
    const fallbackPrice = product.sellingPrice ?? product.price ?? '';
    const fallbackMrp = product.mrp ?? '';
    return product.sizes.map((s) => ({
      variantId: s.variantId || null,
      size: String(s.size ?? ''),
      color: s.color || 'Default',
      stock: String(s.stock ?? 0),
      price: s.price !== undefined && s.price !== null ? String(s.price) : String(fallbackPrice),
      mrp: s.mrp !== undefined && s.mrp !== null ? String(s.mrp) : String(fallbackMrp),
    }));
  }
  return [{ variantId: null, size: '28', color: 'Default', stock: '10', price: '', mrp: '' }];
}

function validateProductData({ name, description, sizes }) {
  const trimmedName = name.trim();
  if (trimmedName.length < 2) {
    return 'Item name must be at least 2 characters.';
  }
  if (trimmedName.length > 150) {
    return 'Item name must not exceed 150 characters.';
  }

  if (description.trim().length > 2000) {
    return 'Description must not exceed 2000 characters.';
  }

  if (!sizes || sizes.length === 0) {
    return 'Add at least one size variant.';
  }

  const seenKeys = new Set();
  for (const s of sizes) {
    const sizeLabel = String(s.size || '').trim();
    const colorLabel = String(s.color || 'Default').trim();
    if (!sizeLabel) {
      return 'Every row in the size table needs a size label (e.g. "28" or "M").';
    }
    const key = `${sizeLabel.toLowerCase()}::${colorLabel.toLowerCase()}`;
    if (seenKeys.has(key)) {
      return `Duplicate variant found for size "${sizeLabel}" (${colorLabel}).`;
    }
    seenKeys.add(key);

    const stockStr = String(s.stock ?? '').trim();
    if (!/^\d+$/.test(stockStr)) {
      return `Stock for size "${sizeLabel}" must be a whole number >= 0.`;
    }

    const priceStr = String(s.price ?? '').trim();
    const numPrice = Number(priceStr);
    if (!priceStr || Number.isNaN(numPrice) || numPrice <= 0 || numPrice > 1000000) {
      return `Enter a valid Rate / Selling Price (₹) for size "${sizeLabel}".`;
    }

    const mrpStr = String(s.mrp ?? '').trim();
    const numMrp = mrpStr ? Number(mrpStr) : numPrice;
    if (Number.isNaN(numMrp) || numMrp <= 0 || numMrp > 1000000) {
      return `Enter a valid MRP (₹) for size "${sizeLabel}".`;
    }

    if (numPrice > numMrp) {
      return `Rate (₹${numPrice}) cannot exceed MRP (₹${numMrp}) for size "${sizeLabel}".`;
    }
  }

  return null;
}

export default function AddProductScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const params = useLocalSearchParams();
  const editId = params.editId ? String(params.editId) : null;

  const schools = useAppStore((s) => s.schools);
  const products = useAppStore((s) => s.products);
  const loadingStore = useAppStore((s) => s.loading);
  const fetchProducts = useAppStore((s) => s.fetchProducts);
  const addProduct = useAppStore((s) => s.addProduct);
  const updateProduct = useAppStore((s) => s.updateProduct);
  const deleteProduct = useAppStore((s) => s.deleteProduct);

  const existingProduct = useMemo(
    () => (editId ? products.find((p) => String(p.id) === editId) : null),
    [editId, products]
  );

  const [fetchingMissing, setFetchingMissing] = useState(false);
  const [missingTried, setMissingTried] = useState(false);
  const hydratedIdRef = useRef(existingProduct ? String(existingProduct.id) : null);
  const skipDirtyCheckRef = useRef(false);
  const classesTouchedRef = useRef(Boolean(existingProduct));

  useEffect(() => {
    if (!editId || existingProduct || USE_MOCK_DATA || missingTried) return;
    let active = true;
    setFetchingMissing(true);
    fetchProducts()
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
  }, [editId, existingProduct, missingTried, fetchProducts]);

  const [photos, setPhotos] = useState(
    existingProduct?.photos ? [...existingProduct.photos] : []
  );
  const [schoolId, setSchoolId] = useState(
    existingProduct ? existingProduct.schoolId || '' : ''
  );
  const [selectedClasses, setSelectedClasses] = useState(
    existingProduct?.classes ? [...existingProduct.classes] : ['Class 1', 'Class 2', 'Class 3']
  );
  const [name, setName] = useState(existingProduct?.name || '');
  const [category, setCategory] = useState(existingProduct?.category || 'shirts');
  const [gender, setGender] = useState(existingProduct?.gender || 'Unisex');
  const [description, setDescription] = useState(existingProduct?.description || '');
  const [useSamePrice, setUseSamePrice] = useState(false); // OFF by default to avoid confusion
  const [sellingPrice, setSellingPrice] = useState(
    existingProduct ? String(existingProduct.sellingPrice ?? existingProduct.price ?? '') : ''
  );
  const [mrp, setMrp] = useState(
    existingProduct ? String(existingProduct.mrp ?? '') : ''
  );
  const [sizes, setSizes] = useState(() => mapSizesForForm(existingProduct));
  const [includeInSet, setIncludeInSet] = useState(
    existingProduct ? Boolean(existingProduct.isSetItem) : false
  );
  const [isDraft, setIsDraft] = useState(
    existingProduct ? Boolean(existingProduct.draft) : false
  );

  // Sync form fields once a cold-loaded editId arrives
  useEffect(() => {
    if (!existingProduct || hydratedIdRef.current === String(existingProduct.id)) return;
    hydratedIdRef.current = String(existingProduct.id);
    classesTouchedRef.current = true;
    setPhotos(existingProduct.photos ? [...existingProduct.photos] : []);
    setSchoolId(existingProduct.schoolId || '');
    setSelectedClasses(existingProduct.classes ? [...existingProduct.classes] : []);
    setName(existingProduct.name || '');
    setCategory(existingProduct.category || 'shirts');
    setGender(existingProduct.gender || 'Unisex');
    setDescription(existingProduct.description || '');
    setSellingPrice(String(existingProduct.sellingPrice ?? existingProduct.price ?? ''));
    setMrp(String(existingProduct.mrp ?? ''));
    setSizes(mapSizesForForm(existingProduct));
    setIncludeInSet(Boolean(existingProduct.isSetItem));
    setIsDraft(Boolean(existingProduct.draft));
  }, [existingProduct]);

  const initialSnapshot = useMemo(
    () =>
      JSON.stringify({
        photos: existingProduct?.photos || [],
        schoolId: existingProduct ? existingProduct.schoolId || '' : '',
        selectedClasses: existingProduct?.classes || ['Class 1', 'Class 2', 'Class 3'],
        name: existingProduct?.name || '',
        category: existingProduct?.category || 'shirts',
        gender: existingProduct?.gender || 'Unisex',
        description: existingProduct?.description || '',
        sizes: mapSizesForForm(existingProduct),
        includeInSet: Boolean(existingProduct?.isSetItem),
        isDraft: Boolean(existingProduct?.draft),
      }),
    [existingProduct]
  );

  const isDirty = useMemo(() => {
    if (editId && !existingProduct) return false;
    return (
      JSON.stringify({
        photos,
        schoolId,
        selectedClasses,
        name,
        category,
        gender,
        description,
        sizes,
        includeInSet,
        isDraft,
      }) !== initialSnapshot
    );
  }, [
    editId,
    existingProduct,
    photos,
    schoolId,
    selectedClasses,
    name,
    category,
    gender,
    description,
    sizes,
    includeInSet,
    isDraft,
    initialSnapshot,
  ]);

  const [schoolSheetVisible, setSchoolSheetVisible] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const isBusy = isSubmitting || isDeleting;

  useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', (e) => {
      if (!isDirty || skipDirtyCheckRef.current || isBusy) return;
      e.preventDefault();
      Alert.alert(
        'Discard Changes?',
        'You have unsaved changes to this product. Leave without saving?',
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

  const selectedSchool = useMemo(
    () => (schoolId ? schools.find((s) => String(s.id) === String(schoolId)) : null),
    [schools, schoolId]
  );

  const availableClasses =
    selectedSchool?.classes?.length > 0 ? selectedSchool.classes : ALL_CLASSES;

  const handleApplySamePrice = () => {
    const numPrice = Number(sellingPrice);
    if (!String(sellingPrice).trim() || Number.isNaN(numPrice) || numPrice <= 0) {
      Alert.alert('Invalid Rate', 'Enter a valid selling price greater than ₹0 first.');
      return;
    }
    const mrpStr = String(mrp).trim();
    const numMrp = mrpStr ? Number(mrpStr) : numPrice;
    if (Number.isNaN(numMrp) || numMrp < numPrice) {
      Alert.alert('Invalid MRP', `MRP must be at least ₹${numPrice}.`);
      return;
    }
    setSizes((prev) =>
      prev.map((row) => ({
        ...row,
        price: String(numPrice),
        mrp: String(numMrp),
      }))
    );
  };

  const handleSave = async (draftOverride = null) => {
    const validationError = validateProductData({
      name,
      description,
      sizes,
    });
    if (validationError) {
      Alert.alert('Validation Error', validationError);
      return;
    }

    const normalizedSizes = sizes.map((s) => {
      const rowPrice = Number(String(s.price).trim());
      const rowMrpStr = String(s.mrp ?? '').trim();
      const rowMrp = rowMrpStr ? Number(rowMrpStr) : rowPrice;
      return {
        ...s,
        price: rowPrice,
        mrp: rowMrp,
      };
    });
    const minPrice = Math.min(...normalizedSizes.map((s) => s.price));
    const minMrp = Math.min(...normalizedSizes.map((s) => s.mrp));

    const payload = {
      name: name.trim(),
      schoolId: schoolId || null,
      category,
      gender,
      description: description.trim(),
      sellingPrice: minPrice,
      price: minPrice,
      mrp: minMrp,
      classes: selectedClasses,
      photos,
      sizes: normalizedSizes,
      isSetItem: includeInSet,
      draft: draftOverride !== null ? draftOverride : isDraft,
    };

    setIsSubmitting(true);
    try {
      if (existingProduct) {
        await updateProduct(existingProduct.id, payload);
        skipDirtyCheckRef.current = true;
        Alert.alert('Updated', USE_MOCK_DATA ? 'Product updated in demo catalog.' : 'Product updated successfully.', [
          { text: 'OK', onPress: () => router.back() },
        ]);
      } else {
        await addProduct(payload);
        skipDirtyCheckRef.current = true;
        Alert.alert(
          'Saved',
          payload.draft
            ? (USE_MOCK_DATA ? 'Draft saved in demo catalog.' : 'Draft saved.')
            : 'Product published!',
          [{ text: 'OK', onPress: () => router.back() }]
        );
      }
    } catch (err) {
      Alert.alert('Save Failed', err?.message || 'Could not save product.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = () => {
    if (!existingProduct) return;
    Alert.alert(
      'Delete Product',
      `Remove "${existingProduct.name}" from the ${USE_MOCK_DATA ? 'demo ' : ''}catalog?`,
      [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setIsDeleting(true);
          try {
            await deleteProduct(existingProduct.id);
            skipDirtyCheckRef.current = true;
            router.back();
          } catch (err) {
            Alert.alert('Delete Failed', err?.message || 'Could not delete product.');
          } finally {
            setIsDeleting(false);
          }
        },
      },
    ]);
  };

  if (editId && !existingProduct) {
    return (
      <View style={styles.screen}>
        <AppHeader
          title="Edit Product"
          subtitle={fetchingMissing || loadingStore ? 'Loading...' : 'Not found'}
          showBack
        />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 }}>
          {fetchingMissing || loadingStore ? (
            <ActivityIndicator size="large" color={colors.primary} />
          ) : (
            <>
              <Text style={styles.cardHeader}>Product not found</Text>
              <Text style={styles.helperText}>
                This item may have been deleted or could not be loaded.
              </Text>
              <Button title="BACK TO PRODUCTS" onPress={() => router.back()} size="sm" />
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
        title={existingProduct ? 'Edit Product' : 'Add Product'}
        subtitle={
          existingProduct
            ? existingProduct.sku || existingProduct.id.slice(0, 8)
            : (USE_MOCK_DATA ? 'Demo catalog item' : 'New catalog item')
        }
        showBack
        rightActions={
          existingProduct ? (
            <TouchableOpacity
              onPress={handleDelete}
              disabled={isBusy}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              accessibilityRole="button"
              accessibilityLabel="Delete product"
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
          <PhotoUploader photos={photos} onChangePhotos={setPhotos} />
        </Card>

        <Card style={styles.formCard}>
          <Text style={styles.cardHeader}>School &amp; Class Mapping</Text>

          <FormField
            label="School"
            value={selectedSchool ? selectedSchool.name : 'Universal (All Schools)'}
            editable={false}
            onPress={() => setSchoolSheetVisible(true)}
            rightIcon={<Icon name="expand-more" size={20} color={colors.secondary} />}
          />

          <Text style={styles.subLabel}>Applies to classes</Text>
          <ClassChipGrid
            selectedClasses={selectedClasses}
            onChangeClasses={(next) => {
              classesTouchedRef.current = true;
              setSelectedClasses(next);
            }}
            availableClasses={availableClasses}
            showPresets={false}
          />
        </Card>

        <Card style={styles.formCard}>
          <Text style={styles.cardHeader}>Item Details</Text>

          <FormField
            label="Item name"
            value={name}
            onChangeText={setName}
            placeholder="e.g. Full-Sleeve Oxford Cotton Shirt"
            required
          />

          <Text style={styles.subLabel}>Category</Text>
          <View style={styles.categoryChipsGrid}>
            {PRODUCT_CATEGORIES.filter((c) => c.slug !== 'all').map((cat) => (
              <Chip
                key={cat.slug}
                label={cat.label}
                selected={category === cat.slug}
                onPress={() => setCategory(cat.slug)}
                size="sm"
                variant="dark"
              />
            ))}
          </View>

          <Text style={[styles.subLabel, { marginTop: 14 }]}>For</Text>
          <SegmentedControl options={GENDERS} value={gender} onChange={setGender} />

          <FormField
            label="Description"
            value={description}
            onChangeText={setDescription}
            placeholder="Fabric specs, features, washing instructions..."
            multiline
            numberOfLines={3}
            style={{ marginTop: 14 }}
          />
        </Card>

        <Card style={styles.formCard}>
          <Text style={styles.cardHeader}>Size, Stock &amp; Rate</Text>
          <Text style={styles.helperText}>
            Set a separate Rate and MRP for each size below (e.g. &quot;28&quot;, &quot;30&quot;, &quot;M&quot;, &quot;XL&quot;).
          </Text>

          <SizeStockTable
            sizes={sizes}
            onChangeSizes={setSizes}
            defaultPrice={useSamePrice ? sellingPrice : ''}
            defaultMrp={useSamePrice ? mrp : ''}
          />

          <View style={{ height: 12 }} />
          <Toggle
            value={useSamePrice}
            onValueChange={setUseSamePrice}
            label="Use same price for all sizes"
            description="Optional shortcut to fill every row at once"
          />

          {useSamePrice && (
            <View style={{ marginTop: 12, gap: 10 }}>
              <View style={styles.priceRow}>
                <View style={styles.priceCol}>
                  <FormField
                    label="Rate / Selling Price (₹)"
                    value={sellingPrice}
                    onChangeText={setSellingPrice}
                    keyboardType="numeric"
                    prefix={<Text style={styles.currencyPrefix}>₹</Text>}
                  />
                </View>
                <View style={styles.priceCol}>
                  <FormField
                    label="MRP (₹)"
                    value={mrp}
                    onChangeText={setMrp}
                    keyboardType="numeric"
                    prefix={<Text style={styles.currencyPrefix}>₹</Text>}
                  />
                </View>
              </View>
              <Button
                title="APPLY TO ALL SIZES"
                variant="outline"
                size="sm"
                onPress={handleApplySamePrice}
              />
            </View>
          )}
        </Card>

        <Card style={styles.formCard}>
          <Toggle
            value={includeInSet}
            onValueChange={setIncludeInSet}
            label="Mark as IN SET item"
            description="Highlights this garment as part of a prescribed school set"
          />
          <View style={{ height: 12 }} />
          <Toggle
            value={isDraft}
            onValueChange={setIsDraft}
            label="Keep as draft"
            description="Hidden from active SKUs until published"
          />
        </Card>
      </ScrollView>

      <StickyActionBar
        leftTitle={isDraft ? 'PUBLISH NOW' : 'SAVE DRAFT'}
        onLeftPress={() => handleSave(isDraft ? false : true)}
        leftDisabled={isBusy}
        rightTitle={
          isDraft
            ? (existingProduct ? 'UPDATE DRAFT' : 'SAVE AS DRAFT')
            : (existingProduct ? 'UPDATE ITEM' : 'PUBLISH ITEM')
        }
        onRightPress={() => handleSave(null)}
        rightLoading={isSubmitting}
        rightDisabled={isBusy}
      />

      <BottomSheet
        visible={schoolSheetVisible}
        onClose={() => setSchoolSheetVisible(false)}
        title="Select School"
      >
        <View style={styles.schoolList}>
          <TouchableOpacity
            onPress={() => {
              setSchoolId('');
              setSchoolSheetVisible(false);
            }}
            style={[styles.schoolOptionRow, !schoolId && styles.schoolOptionRowActive]}
          >
            <View>
              <Text style={[styles.schoolOptionName, !schoolId && styles.schoolOptionNameActive]}>
                Universal (No specific school)
              </Text>
              <Text style={styles.schoolOptionMeta}>Visible for all schools</Text>
            </View>
            {!schoolId && <Icon name="check" size={20} color={colors.primary} />}
          </TouchableOpacity>

          {schools.map((school) => {
            const isSelected = String(school.id) === String(schoolId);
            return (
              <TouchableOpacity
                key={school.id}
                onPress={() => {
                  setSchoolId(String(school.id));
                  if (school.classes?.length > 0 && (!classesTouchedRef.current || selectedClasses.length === 0)) {
                    setSelectedClasses(school.classes);
                  }
                  setSchoolSheetVisible(false);
                }}
                style={[styles.schoolOptionRow, isSelected && styles.schoolOptionRowActive]}
              >
                <View>
                  <Text
                    style={[
                      styles.schoolOptionName,
                      isSelected && styles.schoolOptionNameActive,
                    ]}
                  >
                    {school.name}
                  </Text>
                  <Text style={styles.schoolOptionMeta}>
                    {school.board} • {school.productCount || 0} products
                  </Text>
                </View>
                {isSelected && <Icon name="check" size={20} color={colors.primary} />}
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
    marginBottom: 6,
  },
  helperText: {
    fontFamily: fonts.regular,
    fontSize: 11,
    color: colors.muted,
    lineHeight: 15,
    marginBottom: 8,
  },
  subLabel: {
    fontFamily: fonts.semiBold,
    fontSize: 12,
    color: colors.secondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
    marginTop: 6,
  },
  categoryChipsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  priceRow: {
    flexDirection: 'row',
    gap: 12,
  },
  priceCol: {
    flex: 1,
  },
  currencyPrefix: {
    fontFamily: fonts.bold,
    fontSize: 14,
    color: colors.secondary,
  },
  schoolList: {
    paddingBottom: 12,
  },
  schoolOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F0EC',
  },
  schoolOptionRowActive: {
    backgroundColor: colors.blush,
    paddingHorizontal: 10,
    borderRadius: radii.md,
  },
  schoolOptionName: {
    fontFamily: fonts.semiBold,
    fontSize: 14,
    color: colors.ink,
  },
  schoolOptionNameActive: {
    color: colors.primary,
  },
  schoolOptionMeta: {
    fontFamily: fonts.regular,
    fontSize: 11,
    color: colors.muted,
    marginTop: 2,
  },
});
