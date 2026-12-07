import React from 'react';
import { TouchableOpacity, StyleSheet, ViewStyle, View } from 'react-native';
import { BankingText } from './BankingText';
import { useTheme } from '../../context/ThemeContext';
import { LucideIcon } from 'lucide-react-native';

export interface ChipProps {
  label: string;
  selected?: boolean;
  icon?: LucideIcon;
  onPress: () => void;
  style?: ViewStyle;
}

export const Chip: React.FC<ChipProps> = ({
  label,
  selected = false,
  icon: Icon,
  onPress,
  style,
}) => {
  const { theme } = useTheme();

  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? theme.colors.navy : theme.colors.surfaceSubtle,
          borderColor: selected ? theme.colors.navy : theme.colors.line,
          borderRadius: theme.radii.pill,
        },
        style,
      ]}
    >
      {Icon && (
        <View style={{ marginRight: 6 }}>
          <Icon
            size={14}
            color={selected ? '#FFFFFF' : theme.colors.navy}
            strokeWidth={2.2}
          />
        </View>
      )}
      <BankingText
        variant="captionMedium"
        tone={selected ? 'primaryText' : 'soft'}
      >
        {label}
      </BankingText>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
    marginBottom: 8,
  },
});
