import React, { forwardRef } from 'react';
import { View, Text, TextInput, StyleSheet } from 'react-native';
import { COLORS } from '../constants/theme';

const AppInput = forwardRef(({ 
  label, 
  error, 
  style, 
  containerStyle, 
  rightIcon,
  fullBorder = true,
  ...props 
}, ref) => {
  return (
    <View style={[styles.container, containerStyle]}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View style={[
        styles.inputContainer,
        fullBorder ? styles.fullBorder : styles.bottomBorder,
        error && styles.errorBorder,
        style
      ]}>
        <TextInput
          ref={ref}
          style={styles.input}
          placeholderTextColor={COLORS.textLight}
          {...props}
        />
        {rightIcon && <View style={styles.iconContainer}>{rightIcon}</View>}
      </View>
      {error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    marginBottom: 12,
    width: '100%',
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: 6,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
  },
  fullBorder: {
    borderWidth: 1.5,
    borderColor: COLORS.inputBorder,
    borderRadius: 8,
  },
  bottomBorder: {
    borderBottomWidth: 1.5,
    borderBottomColor: COLORS.inputBorder,
    backgroundColor: 'transparent',
  },
  input: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: COLORS.text,
  },
  iconContainer: {
    paddingRight: 12,
  },
  errorBorder: {
    borderColor: COLORS.danger,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 12,
    marginTop: 4,
    marginLeft: 4,
  },
});

export default AppInput;
