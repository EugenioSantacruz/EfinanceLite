import React from 'react';
import { Text, TextProps, StyleSheet } from 'react-native';
import { useTheme } from '../../context/ThemeContext';

export type BankingTextVariant =
  | 'amountHero'
  | 'amountCard'
  | 'amountKPI'
  | 'amountList'
  | 'title'
  | 'body'
  | 'bodyMedium'
  | 'bodySemibold'
  | 'caption'
  | 'captionMedium'
  | 'label';

export type BankingTextTone = 'ink' | 'soft' | 'muted' | 'emerald' | 'danger' | 'warning' | 'primaryText' | 'cobalt';

export interface BankingTextProps extends TextProps {
  variant?: BankingTextVariant;
  tone?: BankingTextTone;
  children: React.ReactNode;
}

export const BankingText: React.FC<BankingTextProps> = ({
  variant = 'body',
  tone = 'ink',
  style,
  children,
  ...props
}) => {
  const { theme } = useTheme();

  const getToneColor = () => {
    switch (tone) {
      case 'soft':
        return theme.colors.inkSoft;
      case 'muted':
        return theme.colors.inkMuted;
      case 'emerald':
        return theme.colors.emerald;
      case 'danger':
        return theme.colors.danger;
      case 'warning':
        return theme.colors.warning;
      case 'primaryText':
        return theme.colors.primaryText;
      case 'cobalt':
        return theme.colors.primary;
      case 'ink':
      default:
        return theme.colors.ink;
    }
  };

  const typographyStyle = theme.typography[variant];

  return (
    <Text
      style={[
        {
          color: getToneColor(),
          fontSize: typographyStyle.fontSize,
          fontWeight: typographyStyle.fontWeight,
          letterSpacing: typographyStyle.letterSpacing,
          ...( 'textTransform' in typographyStyle ? { textTransform: typographyStyle.textTransform } : {} ),
        },
        style,
      ]}
      {...props}
    >
      {children}
    </Text>
  );
};

