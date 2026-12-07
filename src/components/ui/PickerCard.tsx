import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { BankingText } from './BankingText';
import { IconBadge } from './IconBadge';
import { useTheme } from '../../context/ThemeContext';
import { LucideIcon, ChevronRight, Wallet } from 'lucide-react-native';

export interface PickerCardProps {
  label: string;
  value?: string;
  placeholder?: string;
  lucideIcon?: LucideIcon;
  iconName?: string;
  onPress: () => void;
  error?: string;
}

export const PickerCard: React.FC<PickerCardProps> = ({
  label,
  value,
  placeholder = 'Seleccionar...',
  lucideIcon,
  onPress,
  error,
}) => {
  const { theme } = useTheme();
  const SelectedIcon = lucideIcon || Wallet;

  return (
    <View style={styles.container}>
      <BankingText variant="label" tone="muted" style={{ marginBottom: 6 }}>
        {label}
      </BankingText>

      <TouchableOpacity
        activeOpacity={0.7}
        onPress={onPress}
        style={[
          styles.card,
          {
            backgroundColor: theme.colors.surface,
            borderColor: error ? theme.colors.danger : theme.colors.line,
            borderRadius: theme.radii.control,
          },
        ]}
      >
        <View style={styles.leftRow}>
          <IconBadge
            icon={SelectedIcon}
            tone={value ? 'cobalt' : 'muted'}
            boxSize={34}
            size={16}
            style={{ marginRight: 10 }}
          />
          <BankingText
            variant="bodySemibold"
            tone={value ? 'ink' : 'muted'}
            numberOfLines={1}
          >
            {value || placeholder}
          </BankingText>
        </View>

        <ChevronRight size={18} color={theme.colors.inkMuted} />
      </TouchableOpacity>

      {error ? (
        <BankingText variant="caption" tone="danger" style={{ marginTop: 4 }}>
          {error}
        </BankingText>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  card: {
    height: 54,
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
});
