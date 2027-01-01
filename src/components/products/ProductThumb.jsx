import React, { useState, useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { colors, radii } from '@/theme';
import { Icon } from '@/components/ui';

function getFallbackIcon(name, category) {
  const text = `${name || ''} ${category || ''}`.toLowerCase();
  if (
    text.includes('shirt') ||
    text.includes('t-shirt') ||
    text.includes('polo') ||
    text.includes('top') ||
    text.includes('blazer') ||
    text.includes('sweater') ||
    text.includes('pinafore')
  ) {
    return 'checkroom';
  }
  return 'shopping-bag';
}

function withThumbWidth(rawUri, displaySize) {
  const trimmed = rawUri.trim();
  if (!trimmed.includes('/api/v1/uploads/files/') || trimmed.includes('?')) {
    return trimmed;
  }
  const w = displaySize > 80 ? 320 : 160;
  return `${trimmed}?w=${w}`;
}

export function ProductThumb({ uri, name, category, size = 52, style }) {
  const [hasError, setHasError] = useState(false);

  const finalUri =
    typeof uri === 'string' && uri.trim().length > 0
      ? withThumbWidth(uri, size)
      : null;

  useEffect(() => {
    setHasError(false);
  }, [finalUri]);

  let imageSource = null;
  if (finalUri) {
    imageSource = { uri: finalUri };
  } else if (uri && typeof uri !== 'string') {
    imageSource = uri;
  }

  if (imageSource && !hasError) {
    return (
      <View
        style={[
          styles.container,
          { width: size, height: size, borderRadius: radii.md },
          style,
        ]}
      >
        <Image
          source={imageSource}
          style={styles.image}
          contentFit="cover"
          cachePolicy="memory-disk"
          transition={120}
          recyclingKey={finalUri || undefined}
          onError={() => setHasError(true)}
        />
      </View>
    );
  }

  const iconName = getFallbackIcon(name, category);

  return (
    <View
      style={[
        styles.fallback,
        { width: size, height: size, borderRadius: radii.md },
        style,
      ]}
    >
      <Icon name={iconName} size={size * 0.48} color={colors.secondary} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#F3F0EC',
    borderWidth: 1,
    borderColor: '#E8E3DE',
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  fallback: {
    backgroundColor: '#F3F0EC',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E8E3DE',
  },
});
