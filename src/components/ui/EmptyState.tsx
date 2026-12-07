import React from 'react';
import { View, StyleSheet, TextStyle } from 'react-native';
import { BankingText } from './BankingText';
import { IconBadge } from './IconBadge';
import { LucideIcon, Inbox } from 'lucide-react-native';

export interface EmptyStateProps {
  lucideIcon?: LucideIcon;
  iconName?: string;
  title: string;
  description?: string;
  style?: TextStyle;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  lucideIcon = Inbox,
  title,
  description,
}) => {
  return (
    <View style={styles.container}>
      <IconBadge icon={lucideIcon} tone="cobalt" boxSize={60} size={28} style={{ marginBottom: 14 }} />
      <BankingText variant="bodySemibold" tone="ink" style={styles.title}>
        {title}
      </BankingText>
      {description && (
        <BankingText variant="caption" tone="soft" style={styles.desc}>
          {description}
        </BankingText>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    paddingHorizontal: 24,
  },
  title: {
    textAlign: 'center',
    marginBottom: 6,
  },
  desc: {
    textAlign: 'center',
    lineHeight: 18,
  },
});
