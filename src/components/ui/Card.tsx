import React from 'react';
import { View, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import { useTheme } from '../../context/ThemeContext';

export interface CardProps {
  children: React.ReactNode;
  variant?: 'surface' | 'subtle' | 'elevated' | 'outline';
  style?: StyleProp<ViewStyle>;
}

export const Card: React.FC<CardProps> = ({ children, variant = 'surface', style }) => {
  const { theme } = useTheme();

  const getBackgroundColor = () => {
    switch (variant) {
      case 'subtle':
        return theme.colors.surfaceSubtle;
      case 'surface':
      case 'elevated':
      case 'outline':
      default:
        return theme.colors.surface;
    }
  };

  const getBorderColor = () => {
    if (variant === 'outline') {
      return theme.colors.line;
    }
    return theme.colors.lineSubtle;
  };

  return (
    <View
      style={[
        styles.base,
        {
          backgroundColor: getBackgroundColor(),
          borderColor: getBorderColor(),
          borderRadius: theme.radii.card,
        },
        variant === 'elevated' && theme.shadows.card,
        style,
      ]}
    >
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  base: {
    padding: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
});
