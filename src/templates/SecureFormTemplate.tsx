import React from 'react';
import {
  View,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { useResponsive } from '../hooks/useResponsive';
import { BankingText, SecureButton, HamsterLoader } from '../components/ui';
import { X, ShieldCheck } from 'lucide-react-native';

export interface SecureFormTemplateProps {
  title: string;
  onClose?: () => void;
  headerSlot?: React.ReactNode;
  submitTitle: string;
  onSubmit: () => void;
  isSubmitting?: boolean;
  isValid?: boolean;
  children: React.ReactNode;
}

export const SecureFormTemplate: React.FC<SecureFormTemplateProps> = ({
  title,
  onClose,
  headerSlot,
  submitTitle,
  onSubmit,
  isSubmitting = false,
  isValid = true,
  children,
}) => {
  const { theme } = useTheme();
  const { formMaxWidth, horizontalPadding } = useResponsive();

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.colors.canvas }]}>
      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: theme.colors.line, maxWidth: formMaxWidth }]}>
          <BankingText variant="title" tone="ink">
            {title}
          </BankingText>
          {onClose && (
            <TouchableOpacity
              onPress={onClose}
              style={[styles.closeButton, { backgroundColor: theme.colors.surfaceSubtle }]}
              accessibilityLabel="Cerrar modal"
            >
              <X size={19} color={theme.colors.navy} strokeWidth={2.3} />
            </TouchableOpacity>
          )}
        </View>

        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingHorizontal: horizontalPadding, maxWidth: formMaxWidth }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {headerSlot && <View style={styles.headerSlot}>{headerSlot}</View>}
          <View style={styles.formFields}>{children}</View>
        </ScrollView>

        {/* Footer con Botón Primario Fijo */}
        <View
          style={[
            styles.footer,
            {
              backgroundColor: theme.colors.surface,
              borderTopColor: theme.colors.line,
              paddingHorizontal: horizontalPadding,
              maxWidth: formMaxWidth,
            },
          ]}
        >
          <SecureButton
            title={submitTitle}
            onPress={onSubmit}
            loading={isSubmitting}
            disabled={!isValid || isSubmitting}
            variant="primary"
          />
        </View>

        {/* Overlay de Procesamiento Seguro con Google Sheets */}
        {isSubmitting && (
          <View style={styles.submittingOverlay}>
            <View
              style={[
                styles.submittingCard,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.line,
                  borderRadius: theme.radii.card,
                  ...theme.shadows.floating,
                },
              ]}
            >
              <HamsterLoader sizeEmPx={11} />
              <BankingText variant="bodySemibold" tone="ink" style={{ marginTop: 14, textAlign: 'center' }}>
                Procesando operación...
              </BankingText>
              <View style={styles.submittingSubRow}>
                <ShieldCheck size={14} color={theme.colors.emerald} style={{ marginRight: 5 }} />
                <BankingText variant="caption" tone="soft">
                  Sincronizando con Google Sheets
                </BankingText>
              </View>
            </View>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  keyboardContainer: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingVertical: 18,
    paddingBottom: 40,
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
  },
  headerSlot: {
    marginBottom: 16,
  },
  formFields: {
    flex: 1,
  },
  footer: {
    paddingVertical: 16,
    borderTopWidth: 1,
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
  },
  submittingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    zIndex: 999,
  },
  submittingCard: {
    width: '100%',
    maxWidth: 280,
    paddingVertical: 24,
    paddingHorizontal: 20,
    alignItems: 'center',
    borderWidth: 1,
  },
  submittingSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
  },
});
