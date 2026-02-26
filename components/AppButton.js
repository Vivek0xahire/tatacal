import React from 'react';
import { Pressable, Text, StyleSheet, ActivityIndicator } from 'react-native';
import * as Haptics from 'expo-haptics';
import { COLORS, SHADOWS } from '../constants/theme';

export default function AppButton({ 
  title, 
  onPress, 
  variant = 'primary', // primary, secondary, danger, outline, ghost
  disabled = false,
  loading = false,
  style,
  textStyle,
  icon
}) {
  const getBackgroundColor = () => {
    if (disabled) return '#cbd5e1';
    switch (variant) {
      case 'primary': return COLORS.primary;
      case 'secondary': return COLORS.secondary;
      case 'danger': return COLORS.danger;
      case 'success': return COLORS.success;
      case 'outline': return 'transparent';
      case 'ghost': return 'transparent';
      default: return COLORS.primary;
    }
  };

  const getTextColor = () => {
    if (disabled) return '#64748b';
    switch (variant) {
      case 'outline': return COLORS.primary;
      case 'ghost': return COLORS.textSecondary;
      default: return '#FFFFFF';
    }
  };

  const getBorderColor = () => {
    if (variant === 'outline') return COLORS.primary;
    return 'transparent';
  };

  const handlePress = () => {
    if (disabled || loading) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (onPress) onPress();
  };

  return (
    <Pressable 
      style={({ pressed }) => [
        styles.btn, 
        { 
          backgroundColor: getBackgroundColor(), 
          borderColor: getBorderColor(),
          borderWidth: variant === 'outline' ? 1.5 : 0,
          opacity: pressed ? 0.8 : 1,
        },
        variant === 'primary' && !disabled && SHADOWS.medium,
        style
      ]}
      onPress={handlePress}
      disabled={disabled || loading}
      android_ripple={{ color: 'rgba(255, 255, 255, 0.3)', borderless: false }}
    >
      {loading ? (
        <ActivityIndicator color={getTextColor()} />
      ) : (
        <>
          {icon && icon}
          <Text style={[
            styles.text, 
            { color: getTextColor(), marginLeft: icon ? 8 : 0 },
            textStyle
          ]}>
            {title}
          </Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    overflow: 'hidden', // Ensures ripple doesn't bleed out
  },
  text: {
    fontWeight: '700',
    fontSize: 16,
    letterSpacing: 0.5,
  },
});
