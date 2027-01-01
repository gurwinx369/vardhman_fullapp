import React from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { colors, fonts, radii } from '@/theme';
import { Icon } from '@/components/ui';
import { LOW_STOCK_THRESHOLD } from '@/constants';

export function SizeStockTable({
  sizes = [],
  onChangeSizes,
  defaultPrice = '',
  defaultMrp = '',
}) {
  const handleUpdate = (index, field, value) => {
    const updated = [...sizes];
    updated[index] = { ...updated[index], [field]: value };
    onChangeSizes(updated);
  };

  const handleRemove = (index) => {
    if (sizes.length <= 1) return;
    const row = sizes[index];
    const hasStock = Number(row?.stock) > 0;
    const isSaved = Boolean(row?.variantId);
    if (hasStock || isSaved) {
      Alert.alert(
        'Remove Size',
        `Remove size "${row?.size || ''}"${hasStock ? ` (${row.stock} in stock)` : ''}?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Remove',
            style: 'destructive',
            onPress: () => onChangeSizes(sizes.filter((_, i) => i !== index)),
          },
        ]
      );
      return;
    }
    onChangeSizes(sizes.filter((_, i) => i !== index));
  };

  const handleAddSize = () => {
    const existing = new Set(sizes.map((s) => String(s.size || '').trim().toLowerCase()));
    const last = sizes[sizes.length - 1];
    let candidate = last?.size && !isNaN(Number(last.size)) ? Number(last.size) + 2 : 30;
    while (existing.has(String(candidate).toLowerCase())) {
      candidate += 2;
    }
    const inheritedPrice =
      last?.price !== undefined && String(last.price).trim() !== ''
        ? String(last.price)
        : String(defaultPrice ?? '');
    const inheritedMrp =
      last?.mrp !== undefined && String(last.mrp).trim() !== ''
        ? String(last.mrp)
        : String(defaultMrp ?? '');
    onChangeSizes([
      ...sizes,
      {
        variantId: null,
        size: String(candidate),
        color: 'Default',
        stock: '10',
        price: inheritedPrice,
        mrp: inheritedMrp,
      },
    ]);
  };

  return (
    <View style={styles.container}>
      {sizes.map((item, index) => {
        const stockNum = Number(item.stock);
        const isLow =
          item.stock !== '' && !isNaN(stockNum) && stockNum > 0 && stockNum <= LOW_STOCK_THRESHOLD;
        const isOut = item.stock !== '' && !isNaN(stockNum) && stockNum === 0;
        const label = item.size || `row ${index + 1}`;

        return (
          <View key={`size-row-${index}`} style={styles.rowCard}>
            {/* Line 1: Size + Stock Qty + Delete */}
            <View style={styles.topLine}>
              <View style={styles.sizeCol}>
                <Text style={styles.fieldLabel}>Size</Text>
                <TextInput
                  value={item.size}
                  onChangeText={(val) => handleUpdate(index, 'size', val)}
                  placeholder="28"
                  accessibilityLabel={`Size for row ${index + 1}`}
                  style={styles.cellInput}
                />
                {item.color && item.color !== 'Default' ? (
                  <Text style={styles.colorSub} numberOfLines={1}>
                    {item.color}
                  </Text>
                ) : null}
              </View>

              <View style={styles.stockCol}>
                <View style={styles.labelRow}>
                  <Text style={styles.fieldLabel}>Stock Qty</Text>
                  {isLow && (
                    <View style={styles.lowStockBadge}>
                      <Text style={styles.lowStockBadgeText}>Low</Text>
                    </View>
                  )}
                  {isOut && (
                    <View style={styles.outStockBadge}>
                      <Text style={styles.outStockBadgeText}>Out</Text>
                    </View>
                  )}
                </View>
                <TextInput
                  value={String(item.stock ?? '')}
                  onChangeText={(val) => handleUpdate(index, 'stock', val)}
                  keyboardType="number-pad"
                  placeholder="0"
                  accessibilityLabel={`Stock quantity for size ${label}`}
                  style={styles.cellInput}
                />
              </View>

              <TouchableOpacity
                onPress={() => handleRemove(index)}
                disabled={sizes.length <= 1}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                style={[styles.deleteBtn, sizes.length <= 1 && styles.disabledBtn]}
                accessibilityRole="button"
                accessibilityLabel={`Remove size ${label}`}
                accessibilityState={{ disabled: sizes.length <= 1 }}
              >
                <Icon
                  name="delete"
                  size={18}
                  color={sizes.length <= 1 ? '#D1D5DB' : colors.muted}
                />
              </TouchableOpacity>
            </View>

            {/* Line 2: Per-size Selling Price (Rate) + MRP */}
            <View style={styles.priceLine}>
              <View style={styles.priceCol}>
                <Text style={styles.fieldLabel}>Rate / Selling Price (₹) *</Text>
                <View style={styles.currencyInputWrap}>
                  <Text style={styles.currencyPrefix}>₹</Text>
                  <TextInput
                    value={String(item.price ?? '')}
                    onChangeText={(val) => handleUpdate(index, 'price', val)}
                    keyboardType="numeric"
                    placeholder="330"
                    accessibilityLabel={`Rate for size ${label}`}
                    style={[styles.cellInput, styles.currencyInput]}
                  />
                </View>
              </View>

              <View style={styles.priceCol}>
                <Text style={styles.fieldLabel}>MRP (₹)</Text>
                <View style={styles.currencyInputWrap}>
                  <Text style={styles.currencyPrefix}>₹</Text>
                  <TextInput
                    value={String(item.mrp ?? '')}
                    onChangeText={(val) => handleUpdate(index, 'mrp', val)}
                    keyboardType="numeric"
                    placeholder="350"
                    accessibilityLabel={`MRP for size ${label}`}
                    style={[styles.cellInput, styles.currencyInput]}
                  />
                </View>
              </View>
            </View>
          </View>
        );
      })}

      {/* Add Size Button */}
      <TouchableOpacity
        onPress={handleAddSize}
        style={styles.addSizeBtn}
        activeOpacity={0.7}
      >
        <Icon name="add" size={16} color={colors.primary} />
        <Text style={styles.addSizeText}>Add size</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FAF8F5',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    marginTop: 8,
  },
  rowCard: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E8E3DE',
    backgroundColor: colors.surface,
    gap: 8,
  },
  topLine: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
  },
  priceLine: {
    flexDirection: 'row',
    gap: 10,
  },
  sizeCol: {
    width: '34%',
  },
  stockCol: {
    flex: 1,
  },
  priceCol: {
    flex: 1,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  fieldLabel: {
    fontFamily: fonts.semiBold,
    fontSize: 10,
    color: colors.secondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 4,
  },
  cellInput: {
    backgroundColor: '#FAF8F5',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.ink,
    minHeight: 38,
  },
  currencyInputWrap: {
    position: 'relative',
    justifyContent: 'center',
  },
  currencyPrefix: {
    position: 'absolute',
    left: 10,
    zIndex: 1,
    fontFamily: fonts.semiBold,
    fontSize: 13,
    color: colors.muted,
  },
  currencyInput: {
    paddingLeft: 24,
  },
  colorSub: {
    fontFamily: fonts.regular,
    fontSize: 10,
    color: colors.muted,
    marginTop: 2,
  },
  lowStockBadge: {
    backgroundColor: colors.warningBg,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radii.sm,
  },
  lowStockBadgeText: {
    fontFamily: fonts.bold,
    fontSize: 9,
    color: colors.warningText,
  },
  outStockBadge: {
    backgroundColor: colors.blush,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radii.sm,
  },
  outStockBadgeText: {
    fontFamily: fonts.bold,
    fontSize: 9,
    color: colors.error,
  },
  deleteBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledBtn: {
    opacity: 0.4,
  },
  addSizeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    gap: 4,
    backgroundColor: colors.surface,
  },
  addSizeText: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
    color: colors.primary,
  },
});
