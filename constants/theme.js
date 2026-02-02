export const COLORS = {
  primary: '#1E40AF', // Blue 800 - Main Theme Color
  primaryLight: '#EFF6FF', // Blue 50
  primaryBorder: '#BFDBFE', // Blue 200
  
  secondary: '#64748B', // Slate 500
  
  success: '#22c55e', // Green 500
  successBg: '#DCFCE7', // Green 100
  successBorder: '#BBF7D0', // Green 200
  
  danger: '#ef4444', // Red 500
  dangerBg: '#FEE2E2', // Red 100
  
  warning: '#F59E0B', // Amber 500
  warningBg: '#FEF3C7', // Amber 100
  
  background: '#F1F5F9', // Slate 100 - App Background
  surface: '#FFFFFF', // Card/Input Background
  
  text: '#0F172A', // Slate 900 - Main Text
  textSecondary: '#475569', // Slate 600 - Subtitles/Labels
  textLight: '#94a3b8', // Slate 400 - Placeholders
  
  border: '#E2E8F0', // Slate 200
  inputBorder: '#CBD5E1', // Slate 300
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  xxxl: 40,
};

export const SIZES = {
  touchTarget: 44, // Minimum touch target size
  iconSmall: 20,
  iconMedium: 24,
  iconLarge: 32,
  buttonHeight: 48,
  buttonHeightSmall: 36,
};

export const SHADOWS = {
  none: {
    shadowColor: 'transparent',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  small: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  medium: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 4,
  },
  large: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 8,
  },
};
