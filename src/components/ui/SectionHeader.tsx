import React from 'react';
import { View, StyleSheet, TextStyle } from 'react-native';
import { BankingText } from './BankingText';
import { useTheme } from '../../context/ThemeContext';

export interface SectionHeaderProps {
  title: string;
  actionText?: string;
  onActionPress?: () => void;
  style?: TextStyle;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  actionText,
  onActionPress,
}) => {
  const { theme } = useTheme();

  return (
    <View style={[styles.container, { marginBottom: theme.spacing.inner }]}>
      <BankingText variant="label" tone="muted">
        {title}
      </BankingText>
      {actionText && (
        <BankingText
          variant="captionMedium"
          tone="soft"
          onPress={onActionPress}
          accessibilityRole="button"
        >
          {actionText}
        </BankingText>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 4,
    paddingTop: 8,
  },
});

