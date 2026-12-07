import React, { useState, useEffect } from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SecureFormTemplate } from '../../src/templates/SecureFormTemplate';
import {
  AmountInput,
  PickerCard,
  BottomSheetPicker,
  BankingText,
  Card,
  Chip,
  IconBadge,
} from '../../src/components/ui';
import { useCuentas } from '../../src/hooks/useCuentas';
import { useDashboardV2 } from '../../src/hooks/useEfinanceV2';
import { useMovimientos } from '../../src/hooks/useMovimientos';
import { useCotizacion } from '../../src/hooks/useCotizacion';
import { parseAmountInput, formatMoney } from '../../src/utils/formatters';
import { getTodayISODate } from '../../src/utils/dates';
import { getAccountIcon } from '../../src/utils/icons';
import { isTarjetaCredito, isLiquidez } from '../../src/utils/accounts';
import { groupAccountsByEntity } from '../../src/utils/grouping';
import { useTheme } from '../../src/context/ThemeContext';
import { CreditCard, CheckCircle2, Sparkles, SlidersHorizontal } from 'lucide-react-native';

export default function PagarTarjetaModal() {
  const router = useRouter();
  const { theme } = useTheme();
  const { tarjetaId } = useLocalSearchParams<{ tarjetaId?: string }>();

  const { cuentas } = useCuentas();
  const { data: dashboardV2 } = useDashboardV2();
  const { registrarTransferencia, isTransferring } = useMovimientos();
  const { cotizacion } = useCotizacion();

  // Filtrar tarjetas de crédito y cuentas de débito/liquidez
  const tarjetas = cuentas.filter((c) => isTarjetaCredito(c.tipo));
  const cuentasLiquidez = cuentas.filter((c) => isLiquidez(c.tipo));

  const [selectedTarjetaId, setSelectedTarjetaId] = useState(tarjetaId || '');
  const [selectedOrigenId, setSelectedOrigenId] = useState('');
  const [paymentMode, setPaymentMode] = useState<'total' | 'minimo' | 'custom'>('total');
  const [amountStr, setAmountStr] = useState('');

  const [showTarjetaPicker, setShowTarjetaPicker] = useState(false);
  const [showOrigenPicker, setShowOrigenPicker] = useState(false);

  const tarjetaActual =
    tarjetas.find((t) => t.id === selectedTarjetaId) || tarjetas[0];
  const origenActual =
    cuentasLiquidez.find((c) => c.id === selectedOrigenId) || cuentasLiquidez[0];

  const deudaTotal = Math.abs(Math.min(0, tarjetaActual?.saldo || 0));
  const pagoMinimo = tarjetaActual?.pagoMinimo || Math.round(deudaTotal * 0.1);

  useEffect(() => {
    if (tarjetaActual && !selectedTarjetaId) {
      setSelectedTarjetaId(tarjetaActual.id);
    }
    if (origenActual && !selectedOrigenId) {
      setSelectedOrigenId(origenActual.id);
    }
  }, [tarjetaActual, origenActual]);

  // Actualizar el monto cuando cambia el modo (Total / Mínimo)
  useEffect(() => {
    if (paymentMode === 'total') {
      setAmountStr(String(deudaTotal));
    } else if (paymentMode === 'minimo') {
      setAmountStr(String(pagoMinimo));
    }
  }, [paymentMode, deudaTotal, pagoMinimo]);

  const rawAmount = parseAmountInput(amountStr, tarjetaActual?.moneda || 'PYG');
  const esCrossCurrency = Boolean(
    origenActual && tarjetaActual && origenActual.moneda !== tarjetaActual.moneda
  );
  const montoOrigen = React.useMemo(() => {
    if (!origenActual || !tarjetaActual || origenActual.moneda === tarjetaActual.moneda) {
      return rawAmount;
    }
    if (origenActual.moneda === 'PYG' && tarjetaActual.moneda === 'USD') {
      return Math.round(rawAmount * cotizacion);
    }
    if (origenActual.moneda === 'USD' && tarjetaActual.moneda === 'PYG') {
      return cotizacion > 0 ? Math.round((rawAmount / cotizacion) * 100) / 100 : rawAmount;
    }
    return rawAmount;
  }, [rawAmount, origenActual, tarjetaActual, cotizacion]);

  const isValid =
    rawAmount > 0 && !!tarjetaActual && !!origenActual;

  const handlePayCard = async () => {
    if (!isValid || !tarjetaActual || !origenActual) return;

    try {
      await registrarTransferencia({
        origenId: origenActual.id,
        destinoId: tarjetaActual.id,
        idCuentaOrigen: origenActual.id,
        idCuentaDestino: tarjetaActual.id,
        nombreCuentaOrigen: origenActual.nombre,
        nombreCuentaDestino: tarjetaActual.nombre,
        monto: montoOrigen,
        montoDestino: rawAmount,
        moneda: origenActual.moneda,
        monedaOrigen: origenActual.moneda,
        monedaDestino: tarjetaActual.moneda,
        ...(esCrossCurrency ? { tasa: cotizacion } : {}),
        fecha: getTodayISODate(),
        nota: `Pago de Tarjeta (${
          paymentMode === 'total'
            ? 'Pago Total'
            : paymentMode === 'minimo'
            ? 'Pago Mínimo'
            : 'Pago Parcial'
        })`,
      });

      router.replace({
        pathname: '/(modals)/comprobante',
        params: {
          title: '¡Tarjeta Pagada con Éxito!',
          subtitle: 'Se registró la transferencia interna y se liberó línea de crédito.',
          montoFormatted: formatMoney(rawAmount, tarjetaActual.moneda),
          cuentaNombre: origenActual.nombre,
          cuentaDestinoNombre: tarjetaActual.nombre,
          categoria: 'Pago de Extracto de Tarjeta',
          fecha: getTodayISODate(),
          descripcion: `Nuevo saldo de deuda: ${formatMoney(Math.max(0, deudaTotal - rawAmount), tarjetaActual.moneda)}`,
        },
      });
    } catch (err: any) {
      alert(`Error al pagar tarjeta: ${err.message}`);
    }
  };

  const tarjetaSections = groupAccountsByEntity(tarjetas, dashboardV2?.entidades);
  const origenSections = groupAccountsByEntity(cuentasLiquidez, dashboardV2?.entidades);

  return (
    <SecureFormTemplate
      title="Pagar Tarjeta de Crédito"
      onClose={() => router.back()}
      submitTitle={`Pagar ${formatMoney(rawAmount, tarjetaActual?.moneda || 'PYG')}`}
      onSubmit={handlePayCard}
      isSubmitting={isTransferring}
      isValid={isValid}
      headerSlot={
        <AmountInput
          value={amountStr}
          onChangeValue={(txt) => {
            setPaymentMode('custom');
            setAmountStr(txt);
          }}
          currency={tarjetaActual?.moneda || 'PYG'}
          accountName={tarjetaActual?.nombre}
        />
      }
    >
      {/* Selector 1-Toque: Pago Total / Pago Mínimo / Otro Monto */}
      <BankingText variant="label" tone="muted" style={{ marginBottom: 8 }}>
        ELEGIR MODALIDAD DE PAGO
      </BankingText>
      <View style={styles.modesRow}>
        <Chip
          label={`Deuda Total (${formatMoney(deudaTotal, tarjetaActual?.moneda || 'PYG')})`}
          icon={CheckCircle2}
          selected={paymentMode === 'total'}
          onPress={() => setPaymentMode('total')}
        />
        <Chip
          label={`Pago Mínimo (${formatMoney(pagoMinimo, tarjetaActual?.moneda || 'PYG')})`}
          icon={Sparkles}
          selected={paymentMode === 'minimo'}
          onPress={() => setPaymentMode('minimo')}
        />
        <Chip
          label="Otro Monto"
          icon={SlidersHorizontal}
          selected={paymentMode === 'custom'}
          onPress={() => {
            setPaymentMode('custom');
            setAmountStr('');
          }}
        />
      </View>

      {/* Tarjeta a Pagar */}
      <PickerCard
        label="TARJETA A ABONAR"
        value={tarjetaActual ? tarjetaActual.nombre : ''}
        placeholder="Elegir tarjeta..."
        lucideIcon={CreditCard}
        onPress={() => setShowTarjetaPicker(true)}
      />

      {/* Cuenta Bancaria de donde sale la plata */}
      <PickerCard
        label="DEBITAR DESDE CUENTA BANCARIA / EFECTIVO"
        value={
          origenActual
            ? `${origenActual.nombre} (Disp: ${formatMoney(origenActual.saldo, origenActual.moneda)})`
            : ''
        }
        placeholder="Seleccionar cuenta origen..."
        lucideIcon={getAccountIcon(origenActual?.tipo)}
        onPress={() => setShowOrigenPicker(true)}
      />

      {/* Resumen de Impacto en Línea de Crédito */}
      {tarjetaActual && rawAmount > 0 && (
        <Card variant="subtle" style={styles.summaryBox}>
          <View style={styles.summaryRow}>
            <BankingText variant="caption" tone="soft">
              Deuda antes del pago:
            </BankingText>
            <BankingText variant="bodySemibold" tone="ink">
              {formatMoney(deudaTotal, tarjetaActual.moneda)}
            </BankingText>
          </View>
          <View style={styles.summaryRow}>
            <BankingText variant="caption" tone="soft">
              Deuda restante tras pagar:
            </BankingText>
            <BankingText variant="bodySemibold" tone="emerald">
              {formatMoney(Math.max(0, deudaTotal - rawAmount), tarjetaActual.moneda)}
            </BankingText>
          </View>
        </Card>
      )}

      <BottomSheetPicker
        visible={showTarjetaPicker}
        onClose={() => setShowTarjetaPicker(false)}
        title="Elegir Tarjeta a Pagar"
        sections={tarjetaSections}
        selectedId={tarjetaActual?.id}
        onSelect={(it) => setSelectedTarjetaId(it.id)}
      />

      <BottomSheetPicker
        visible={showOrigenPicker}
        onClose={() => setShowOrigenPicker(false)}
        title="Elegir Cuenta de Débito"
        sections={origenSections}
        selectedId={origenActual?.id}
        onSelect={(it) => setSelectedOrigenId(it.id)}
      />
    </SecureFormTemplate>
  );
}

const styles = StyleSheet.create({
  modesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 16,
  },
  summaryBox: {
    padding: 14,
    marginTop: 4,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
});

