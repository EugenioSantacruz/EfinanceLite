import React from 'react';
import { View, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import { LucideIcon } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';

export interface IconBadgeProps {
  icon: LucideIcon;
  tone?: 'cobalt' | 'emerald' | 'danger' | 'warning' | 'muted';
  size?: number;
  boxSize?: number;
  style?: StyleProp<ViewStyle>;
}

export const IconBadge: React.FC<IconBadgeProps> = ({
  icon: Icon,
  tone = 'cobalt',
  size = 18,
  boxSize = 38,
  style,
}) => {
  const { theme } = useTheme();

  const getBackground = () => {
    switch (tone) {
      case 'emerald':
        return theme.colors.emeraldSoft;
      case 'danger':
        return theme.colors.dangerSoft;
      case 'warning':
        return theme.colors.warningSoft;
      case 'muted':
      case 'cobalt':
      default:
        return theme.colors.surfaceSubtle;
    }
  };

  const getIconColor = () => {
    switch (tone) {
      case 'emerald':
        return theme.colors.emerald;
      case 'danger':
        return theme.colors.danger;
      case 'warning':
        return theme.colors.warning;
      case 'muted':
        return theme.colors.inkSoft;
      case 'cobalt':
      default:
        return theme.colors.navy; // #2563EB en Nordic Cobalt
    }
  };

  return (
    <View
      style={[
        styles.box,
        {
          width: boxSize,
          height: boxSize,
          borderRadius: Math.round(boxSize * 0.28),
          backgroundColor: getBackground(),
        },
        style,
      ]}
    >
      <Icon size={size} color={getIconColor()} strokeWidth={2.2} />
    </View>
  );
};

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});

