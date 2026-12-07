import React from 'react';
import { View, TextInput, StyleSheet, Platform, TouchableOpacity } from 'react-native';
import { BankingText } from './BankingText';
import { Moneda } from '../../types/domain';
import { useTheme } from '../../context/ThemeContext';
import { formatAmountInputLive } from '../../utils/formatters';
import { Landmark, ChevronDown, Coins } from 'lucide-react-native';

export interface AmountInputProps {
  value: string;
  onChangeValue: (text: string) => void;
  currency: Moneda;
  accountName?: string;
  onPressAccount?: () => void;
  onChangeCurrency?: (curr: Moneda) => void;
  error?: string;
}

export const AmountInput: React.FC<AmountInputProps> = ({
  value,
  onChangeValue,
  currency,
  accountName,
  onPressAccount,
  error,
}) => {
  const { theme } = useTheme();
  const isUSD = currency === 'USD';

  // Formatear visualmente con separador de miles según la moneda
  const maskedValue = formatAmountInputLive(value, currency);

  // Escala dinámica de fuente para que nunca desborde en pantallas móviles (fit-content)
  const charCount = maskedValue.length;
  const baseFontSize = theme.typography.amountHero.fontSize || 34;
  const dynamicFontSize =
    charCount > 13
      ? Math.max(20, baseFontSize - 12)
      : charCount > 10
      ? Math.max(24, baseFontSize - 8)
      : charCount > 7
      ? Math.max(28, baseFontSize - 4)
      : baseFontSize;

  const handleTextChange = (rawText: string) => {
    const formatted = formatAmountInputLive(rawText, currency);
    onChangeValue(formatted);
  };

  const BadgeContainer: any = onPressAccount ? TouchableOpacity : View;

  return (
    <View style={styles.container}>
      {/* Badge de Cuenta y Moneda con [Ícono + Texto] (clickeable si se pasa onPressAccount) */}
      <BadgeContainer
        activeOpacity={0.75}
        onPress={onPressAccount}
        style={[
          styles.currencyBadge,
          {
            backgroundColor: isUSD ? theme.colors.warningSoft : theme.colors.surfaceSubtle,
            borderColor: isUSD ? theme.colors.warning : theme.colors.line,
          },
        ]}
      >
        {accountName ? (
          <Landmark
            size={13}
            color={isUSD ? theme.colors.warning : theme.colors.navy}
            style={{ marginRight: 6 }}
          />
        ) : (
          <Coins
            size={13}
            color={isUSD ? theme.colors.warning : theme.colors.navy}
            style={{ marginRight: 6 }}
          />
        )}
        <BankingText
          variant="captionMedium"
          tone={isUSD ? 'warning' : 'ink'}
          numberOfLines={1}
          style={{ flexShrink: 1, fontWeight: '700' }}
        >
          {accountName
            ? `${accountName} • ${currency === 'PYG' ? 'PYG (Gs.)' : 'USD ($)'}`
            : `Moneda: ${currency}`}
        </BankingText>
        {onPressAccount && (
          <ChevronDown
            size={14}
            color={isUSD ? theme.colors.warning : theme.colors.navy}
            style={{ marginLeft: 5 }}
          />
        )}
      </BadgeContainer>

      {isUSD && (
        <BankingText variant="caption" tone="warning" style={{ marginBottom: 8, textAlign: 'center' }}>
          Atención: Esta cuenta opera en Dólares Estadounidenses (USD).
        </BankingText>
      )}

      <View style={styles.inputWrapper}>
        <BankingText
          variant="amountHero"
          tone="muted"
          style={[styles.symbolPrefix, { fontSize: dynamicFontSize }]}
        >
          {currency === 'PYG' ? 'Gs.' : 'US$'}
        </BankingText>

        <TextInput
          value={maskedValue}
          onChangeText={handleTextChange}
          placeholder="0"
          placeholderTextColor={theme.colors.inkMuted}
          keyboardType={isUSD ? 'decimal-pad' : 'number-pad'}
          style={[
            styles.input,
            {
              color: theme.colors.ink,
              fontSize: dynamicFontSize,
              fontWeight: theme.typography.amountHero.fontWeight,
              letterSpacing: theme.typography.amountHero.letterSpacing,
              width: Math.max(60, (maskedValue.length || 1) * (dynamicFontSize * 0.62) + 16),
              maxWidth: '78%',
            },
          ]}
          autoFocus
        />
      </View>

      {Boolean(error) && (
        <BankingText variant="caption" tone="danger" style={{ marginTop: 4, textAlign: 'center' }}>
          {error}
        </BankingText>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: 10,
    width: '100%',
    overflow: 'hidden',
  },
  currencyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 9999,
    borderWidth: 1,
    marginBottom: 8,
    maxWidth: '95%',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56,
    width: '100%',
    paddingHorizontal: 8,
  },
  symbolPrefix: {
    marginRight: 8,
    flexShrink: 0,
  },
  input: {
    padding: 0,
    margin: 0,
    textAlign: 'left',
    flexShrink: 1,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : {}),
  },
});
