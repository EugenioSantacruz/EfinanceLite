import React, { useState } from 'react';
import { View, StyleSheet, TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import { SecureFormTemplate } from '../../src/templates/SecureFormTemplate';
import { BankingText, Card } from '../../src/components/ui';
import { useCotizacion } from '../../src/hooks/useCotizacion';
import { parseAmountInput, formatMoney } from '../../src/utils/formatters';
import { useTheme } from '../../src/context/ThemeContext';

export default function CotizacionModal() {
  const router = useRouter();
  const { theme } = useTheme();
  const { cotizacion, actualizarCotizacion, isUpdating } = useCotizacion();

  const [tasaStr, setTasaStr] = useState(String(cotizacion || 7500));

  const nuevaTasa = parseAmountInput(tasaStr, 'PYG');
  const isValid = nuevaTasa > 0;

  const handleUpdate = async () => {
    if (!isValid) return;

    try {
      await actualizarCotizacion(nuevaTasa);
      router.back();
    } catch (err: any) {
      alert(`Error al guardar cotización: ${err.message}`);
    }
  };

  return (
    <SecureFormTemplate
      title="Tipo de Cambio USD / PYG"
      onClose={() => router.back()}
      submitTitle="Actualizar Cotización"
      onSubmit={handleUpdate}
      isSubmitting={isUpdating}
      isValid={isValid}
    >
      <Card variant="subtle" style={styles.currentCard}>
        <BankingText variant="label" tone="muted">
          COTIZACIÓN ACTUAL
        </BankingText>
        <BankingText variant="amountCard" tone="ink" style={{ marginTop: 4 }}>
          1 USD = {formatMoney(cotizacion, 'PYG')}
        </BankingText>
        <BankingText variant="caption" tone="soft" style={{ marginTop: 4 }}>
          Usada para convertir y consolidar todo tu patrimonio neto a Guaraníes.
        </BankingText>
      </Card>

      <View style={styles.inputBlock}>
        <BankingText variant="label" tone="muted" style={{ marginBottom: 6 }}>
          NUEVA COTIZACIÓN EN GUARANÍES
        </BankingText>
        <TextInput
          value={tasaStr}
          onChangeText={setTasaStr}
          placeholder="7500"
          keyboardType="numeric"
          placeholderTextColor={theme.colors.inkMuted}
          style={[
            styles.textInput,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.lineSubtle,
              color: theme.colors.ink,
              borderRadius: theme.radii.control,
            },
          ]}
        />
      </View>
    </SecureFormTemplate>
  );
}

const styles = StyleSheet.create({
  currentCard: {
    padding: 16,
    marginBottom: 24,
  },
  inputBlock: {
    marginBottom: 16,
  },
  textInput: {
    height: 52,
    borderWidth: 1,
    paddingHorizontal: 16,
    fontSize: 16,
    fontWeight: '600',
  },
});

