import React from 'react';
import { Switch, View, Text, Pressable, StyleSheet } from 'react-native';
import { colors, fonts } from '@/theme';

export function Toggle({
  value,
  onValueChange,
  label,
  description,
  disabled = false,
  style,
}) {
  const checked = Boolean(value);

  const handleToggle = () => {
    if (!disabled && onValueChange) {
      onValueChange(!checked);
    }
  };

  return (
    <Pressable
      onPress={handleToggle}
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityState={{ checked, disabled }}
      style={[styles.container, style]}
    >
      {(label || description) && (
        <View style={styles.textContainer}>
          {label && <Text style={styles.label}>{label}</Text>}
          {description && <Text style={styles.description}>{description}</Text>}
        </View>
      )}
      <Switch
        value={checked}
        onValueChange={(next) => {
          if (!disabled && onValueChange) onValueChange(Boolean(next));
        }}
        disabled={disabled}
        trackColor={{ false: '#D9D4CE', true: colors.primary }}
        thumbColor={'#FFFFFF'}
        ios_backgroundColor="#D9D4CE"
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  textContainer: {
    flex: 1,
    marginRight: 12,
  },
  label: {
    fontFamily: fonts.semiBold,
    fontSize: 14,
    color: colors.ink,
    lineHeight: 18,
  },
  description: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.muted,
    lineHeight: 16,
    marginTop: 2,
  },
});
