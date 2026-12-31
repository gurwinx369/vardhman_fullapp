import React from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { colors, fonts, radii } from '@/theme';
import { Icon } from '@/components/ui';
import { LOW_STOCK_THRESHOLD } from '@/constants';

export function SizeStockTable({ sizes = [], onChangeSizes }) {
  const handleUpdate = (index, field, value) => {
    const updated = [...sizes];
    updated[index] = { ...updated[index], [field]: value };
    onChangeSizes(updated);
  };

  const handleRemove = (index) => {
    if (sizes.length <= 1) return; // Keep at least one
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
    // Guess next size increment without duplicating an existing size
    const existing = new Set(sizes.map((s) => String(s.size || '').trim().toLowerCase()));
    const lastSize = sizes[sizes.length - 1]?.size;
    let candidate = lastSize && !isNaN(Number(lastSize)) ? Number(lastSize) + 2 : 30;
    while (existing.has(String(candidate).toLowerCase())) {
      candidate += 2;
    }
    onChangeSizes([...sizes, { variantId: null, size: String(candidate), color: 'Default', stock: '10' }]);
  };

  return (
    <View style={styles.container}>
      {/* Table Header */}
      <View style={styles.tableHeader}>
        <Text style={[styles.headerCell, styles.sizeCol]}>Size</Text>
        <Text style={[styles.headerCell, styles.stockCol]}>Stock Qty</Text>
        <Text style={[styles.headerCell, styles.actionCol]}>Action</Text>
      </View>

      {/* Rows */}
      {sizes.map((item, index) => {
        const stockNum = Number(item.stock);
        const isLow = item.stock !== '' && !isNaN(stockNum) && stockNum > 0 && stockNum <= LOW_STOCK_THRESHOLD;
        const isOut = item.stock !== '' && !isNaN(stockNum) && stockNum === 0;

        return (
          <View key={`size-row-${index}`} style={styles.row}>
            {/* Size Cell */}
            <View style={[styles.cell, styles.sizeCol]}>
              <TextInput
                value={item.size}
                onChangeText={(val) => handleUpdate(index, 'size', val)}
                placeholder="24"
                accessibilityLabel={`Size for row ${index + 1}`}
                style={styles.cellInput}
              />
              {item.color && item.color !== 'Default' ? (
                <Text style={styles.colorSub} numberOfLines={1}>
                  {item.color}
                </Text>
              ) : null}
            </View>

            {/* Stock Cell */}
            <View style={[styles.cell, styles.stockCol]}>
              <View style={styles.stockInputRow}>
                <TextInput
                  value={String(item.stock ?? '')}
                  onChangeText={(val) => handleUpdate(index, 'stock', val)}
                  keyboardType="number-pad"
                  placeholder="0"
                  accessibilityLabel={`Stock quantity for size ${item.size || index + 1}`}
                  style={[styles.cellInput, styles.stockInput]}
                />
                {isLow && (
                  <View style={styles.lowStockBadge}>
                    <Text style={styles.lowStockBadgeText}>Low Stock</Text>
                  </View>
                )}
                {isOut && (
                  <View style={styles.outStockBadge}>
                    <Text style={styles.outStockBadgeText}>Out of stock</Text>
                  </View>
                )}
              </View>
            </View>

            {/* Action Cell */}
            <View style={[styles.cell, styles.actionCol]}>
              <TouchableOpacity
                onPress={() => handleRemove(index)}
                disabled={sizes.length <= 1}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                style={[styles.deleteBtn, sizes.length <= 1 && styles.disabledBtn]}
                accessibilityRole="button"
                accessibilityLabel={`Remove size ${item.size || index + 1}`}
                accessibilityState={{ disabled: sizes.length <= 1 }}
              >
                <Icon
                  name="delete"
                  size={18}
                  color={sizes.length <= 1 ? '#D1D5DB' : colors.muted}
                />
              </TouchableOpacity>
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
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#F3F0EC',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerCell: {
    fontFamily: fonts.semiBold,
    fontSize: 11,
    color: colors.secondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  sizeCol: {
    width: '30%',
  },
  stockCol: {
    flex: 1,
  },
  actionCol: {
    width: 50,
    alignItems: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F0EC',
    backgroundColor: colors.surface,
  },
  cell: {
    justifyContent: 'center',
  },
  cellInput: {
    backgroundColor: '#FAF8F5',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    paddingHorizontal: 8,
    paddingVertical: 5,
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.ink,
    minHeight: 34,
  },
  stockInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stockInput: {
    minWidth: 60,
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
    paddingVertical: 2,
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
    paddingVertical: 2,
    borderRadius: radii.sm,
  },
  outStockBadgeText: {
    fontFamily: fonts.bold,
    fontSize: 9,
    color: colors.error,
  },
  deleteBtn: {
    padding: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledBtn: {
    opacity: 0.4,
  },
  addSizeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    gap: 4,
    backgroundColor: colors.surface,
  },
  addSizeText: {
    fontFamily: fonts.semiBold,
    fontSize: 12,
    color: colors.primary,
  },
});
