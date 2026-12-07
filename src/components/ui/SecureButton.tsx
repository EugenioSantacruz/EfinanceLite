import React from 'react';
import {
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  ViewStyle,
  TextStyle,
} from 'react-native';
import { BankingText } from './BankingText';
import { useTheme } from '../../context/ThemeContext';

export interface SecureButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  loading?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  style?: ViewStyle;
}

export const SecureButton: React.FC<SecureButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  icon,
  style,
}) => {
  const { theme } = useTheme();

  const getBackgroundColor = () => {
    if (disabled) return theme.colors.surfaceSubtle;
    switch (variant) {
      case 'primary':
        return theme.colors.navy;
      case 'secondary':
        return theme.colors.surfaceSubtle;
      case 'danger':
        return theme.colors.danger;
      case 'ghost':
        return 'transparent';
      default:
        return theme.colors.navy;
    }
  };

  const getTextColorTone = () => {
    if (disabled) return 'muted';
    switch (variant) {
      case 'primary':
        return 'primaryText';
      case 'danger':
        return 'primaryText';
      case 'secondary':
        return 'ink';
      case 'ghost':
        return 'soft';
      default:
        return 'primaryText';
    }
  };

  const isInteractive = !loading && !disabled;

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={isInteractive ? onPress : undefined}
      disabled={!isInteractive}
      style={[
        styles.button,
        {
          backgroundColor: getBackgroundColor(),
          borderRadius: theme.radii.control,
          borderColor: variant === 'ghost' ? 'transparent' : theme.colors.lineSubtle,
        },
        style,
      ]}
      accessibilityRole="button"
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={variant === 'primary' || variant === 'danger' ? '#FFFFFF' : theme.colors.ink}
        />
      ) : (
        <>
          {icon}
          <BankingText
            variant="bodyMedium"
            tone={getTextColorTone()}
            style={[styles.text, icon ? { marginLeft: 8 } : null]}
          >
            {title}
          </BankingText>
        </>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    height: 52,
    minWidth: 44,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  text: {
    textAlign: 'center',
  },
});

