import React from 'react';
import { View, StyleSheet, TextStyle } from 'react-native';
import { BankingText, BankingTextVariant } from './BankingText';
import { Moneda } from '../../types/domain';
import { formatMoney } from '../../utils/formatters';
import { usePrivacy } from '../../context/PrivacyContext';

export interface MoneyProps {
  value: number;
  currency?: Moneda;
  variant?: BankingTextVariant;
  tone?: 'ink' | 'soft' | 'muted' | 'emerald' | 'danger';
  forceVisible?: boolean;
  prefix?: string;
  style?: TextStyle;
}

export const Money: React.FC<MoneyProps> = ({
  value,
  currency = 'PYG',
  variant = 'bodySemibold',
  tone = 'ink',
  forceVisible = false,
  prefix = '',
  style,
}) => {
  const { hidden } = usePrivacy();
  const shouldMask = hidden && !forceVisible;

  if (shouldMask) {
    const maskDots = variant === 'amountHero' ? 'Gs. •••••••' : '••••••';
    return (
      <BankingText
        variant={variant}
        tone="muted"
        style={[
          {
            letterSpacing: variant === 'amountHero' ? 2 : 1.5,
            opacity: 0.85,
          },
          style,
        ]}
      >
        {maskDots}
      </BankingText>
    );
  }

  const formatted = formatMoney(value, currency);

  return (
    <BankingText variant={variant} tone={tone} style={style}>
      {prefix ? `${prefix} ` : ''}
      {formatted}
    </BankingText>
  );
};

