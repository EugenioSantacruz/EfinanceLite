import React from 'react';
import { View, StyleSheet, SafeAreaView } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { useResponsive } from '../hooks/useResponsive';
import { BankingText, SecureButton, Card } from '../components/ui';
import { CheckCircle2 } from 'lucide-react-native';

export interface ReceiptDetailItem {
  label: string;
  value: string;
  isHighlight?: boolean;
}

export interface SuccessReceiptTemplateProps {
  title?: string;
  subtitle?: string;
  details: ReceiptDetailItem[];
  primaryButtonTitle?: string;
  onPrimaryPress: () => void;
  secondaryButtonTitle?: string;
  onSecondaryPress?: () => void;
}

export const SuccessReceiptTemplate: React.FC<SuccessReceiptTemplateProps> = ({
  title = '¡Operación Exitosa!',
  subtitle = 'El movimiento fue procesado y sincronizado con tu planilla.',
  details,
  primaryButtonTitle = 'Volver al Inicio',
  onPrimaryPress,
  secondaryButtonTitle = 'Nueva Operación',
  onSecondaryPress,
}) => {
  const { theme } = useTheme();
  const { formMaxWidth, horizontalPadding } = useResponsive();

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.colors.canvas }]}>
      <View
        style={[
          styles.container,
          {
            paddingHorizontal: horizontalPadding,
            maxWidth: formMaxWidth,
            width: '100%',
            alignSelf: 'center',
          },
        ]}
      >

        {/* Animated Check Icon */}
        <View style={styles.topSection}>
          <View style={[styles.checkCircle, { backgroundColor: theme.colors.emeraldSoft }]}>
            <CheckCircle2 size={54} color={theme.colors.emerald} strokeWidth={2.2} />
          </View>
          <BankingText variant="title" tone="ink" style={{ marginTop: 16, textAlign: 'center' }}>
            {title}
          </BankingText>
          <BankingText variant="caption" tone="soft" style={{ marginTop: 6, textAlign: 'center' }}>
            {subtitle}
          </BankingText>
        </View>

        {/* Central Ticket Card */}
        <Card variant="surface" style={styles.ticketCard}>
          {details.map((item, idx) => (
            <View
              key={idx}
              style={[
                styles.ticketRow,
                idx < details.length - 1 && { borderBottomWidth: 1, borderBottomColor: theme.colors.line },
              ]}
            >
              <BankingText variant="label" tone="muted">
                {item.label}
              </BankingText>
              <BankingText
                variant={item.isHighlight ? 'bodySemibold' : 'bodyMedium'}
                tone={item.isHighlight ? 'ink' : 'soft'}
                style={{ textAlign: 'right' }}
              >
                {item.value}
              </BankingText>
            </View>
          ))}
        </Card>

        {/* Action Buttons */}
        <View style={styles.actionsContainer}>
          <SecureButton
            title={primaryButtonTitle}
            onPress={onPrimaryPress}
            variant="primary"
            style={{ marginBottom: 12 }}
          />
          {secondaryButtonTitle && onSecondaryPress && (
            <SecureButton
              title={secondaryButtonTitle}
              onPress={onSecondaryPress}
              variant="secondary"
            />
          )}
        </View>

      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  container: {
    flex: 1,
    justifyContent: 'space-between',
    paddingVertical: 24,
  },
  topSection: {
    alignItems: 'center',
    marginTop: 20,
  },
  checkCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ticketCard: {
    marginVertical: 24,
    padding: 20,
  },
  ticketRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
  },
  actionsContainer: {
    marginBottom: 16,
  },
});
