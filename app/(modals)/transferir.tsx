import React, { useState, useEffect, useRef } from 'react';
import { View, StyleSheet, TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import { SecureFormTemplate } from '../../src/templates/SecureFormTemplate';
import { AmountInput, PickerCard, BottomSheetPicker, BankingText, Card } from '../../src/components/ui';
import { useCuentas } from '../../src/hooks/useCuentas';
import { useDashboardV2 } from '../../src/hooks/useEfinanceV2';
import { useMovimientos } from '../../src/hooks/useMovimientos';
import { useCotizacion } from '../../src/hooks/useCotizacion';
import { Moneda } from '../../src/types/domain';
import { parseAmountInput, formatMoney, formatAmountInputLive } from '../../src/utils/formatters';
import { getTodayISODate } from '../../src/utils/dates';
import { getAccountIcon } from '../../src/utils/icons';
import { groupAccountsByEntity } from '../../src/utils/grouping';
import { useTheme } from '../../src/context/ThemeContext';
import { ArrowUpRight, ArrowDownLeft, ArrowLeftRight } from 'lucide-react-native';

export default function TransferirModal() {
  const router = useRouter();
  const { theme } = useTheme();

  const { cuentas } = useCuentas();
  const { data: dashboardV2 } = useDashboardV2();
  const { registrarTransferencia, isTransferring } = useMovimientos();
  const { cotizacion } = useCotizacion();

  const [amountStr, setAmountStr] = useState('');
  const [moneda, setMoneda] = useState<Moneda>('PYG');
  const [origenId, setOrigenId] = useState('');
  const [destinoId, setDestinoId] = useState('');
  const [tasaStr, setTasaStr] = useState('');
  const [montoDestinoStr, setMontoDestinoStr] = useState('');
  const [nota, setNota] = useState('');

  const [showOrigenPicker, setShowOrigenPicker] = useState(false);
  const [showDestinoPicker, setShowDestinoPicker] = useState(false);
  const manualDestinoRef = useRef(false);

  useEffect(() => {
    if (cotizacion && !tasaStr) {
      setTasaStr(formatAmountInputLive(String(cotizacion), 'PYG'));
    }
  }, [cotizacion]);

  const origenCuenta = cuentas.find((c) => c.id === origenId);
  const destinoCuenta = cuentas.find((c) => c.id === destinoId);

  const monedaOrigen: Moneda = origenCuenta?.moneda || moneda;
  const monedaDestino: Moneda = destinoCuenta?.moneda || monedaOrigen;
  const isCrossCurrency = Boolean(origenCuenta && destinoCuenta && monedaOrigen !== monedaDestino);

  const rawAmount = parseAmountInput(amountStr, monedaOrigen);
  const tasaAplicada = parseAmountInput(tasaStr, 'PYG') || cotizacion || 7500;

  // Recalcular automáticamente monto destino cuando cambia el monto origen o la tasa
  useEffect(() => {
    if (manualDestinoRef.current) {
      manualDestinoRef.current = false;
      return;
    }
    if (!isCrossCurrency) {
      setMontoDestinoStr(amountStr);
      return;
    }
    if (rawAmount <= 0 || tasaAplicada <= 0) {
      setMontoDestinoStr('');
      return;
    }
    if (monedaOrigen === 'PYG' && monedaDestino === 'USD') {
      const calcUsd = Number((rawAmount / tasaAplicada).toFixed(2));
      setMontoDestinoStr(formatAmountInputLive(String(calcUsd), 'USD'));
    } else if (monedaOrigen === 'USD' && monedaDestino === 'PYG') {
      const calcPyg = Math.round(rawAmount * tasaAplicada);
      setMontoDestinoStr(formatAmountInputLive(String(calcPyg), 'PYG'));
    }
  }, [rawAmount, tasaAplicada, isCrossCurrency, monedaOrigen, monedaDestino]);

  const handleMontoDestinoManualChange = (txt: string) => {
    const formatted = formatAmountInputLive(txt, monedaDestino);
    setMontoDestinoStr(formatted);
    const parsedDest = parseAmountInput(formatted, monedaDestino);
    // Si ya ingresó el monto en PYG y escribe los USD recibidos (ej. 1.640.250 Gs -> 270 USD), ajustamos la tasa exacta (6.075)
    if (rawAmount > 0 && parsedDest > 0) {
      if (monedaOrigen === 'PYG' && monedaDestino === 'USD') {
        const nuevaTasa = Math.round(rawAmount / parsedDest);
        manualDestinoRef.current = true;
        setTasaStr(formatAmountInputLive(String(nuevaTasa), 'PYG'));
      } else if (monedaOrigen === 'USD' && monedaDestino === 'PYG') {
        const nuevaTasa = Math.round(parsedDest / rawAmount);
        manualDestinoRef.current = true;
        setTasaStr(formatAmountInputLive(String(nuevaTasa), 'PYG'));
      }
    }
  };

  const montoDestino = isCrossCurrency
    ? parseAmountInput(montoDestinoStr, monedaDestino)
    : rawAmount;

  const isValid =
    rawAmount > 0 &&
    montoDestino > 0 &&
    !!origenId &&
    !!destinoId &&
    origenId !== destinoId;

  const handleSubmit = async () => {
    if (!isValid || !origenCuenta || !destinoCuenta) return;

    const descDefault = isCrossCurrency
      ? `Cambio ${monedaOrigen} → ${monedaDestino} (Tasa: ${formatMoney(tasaAplicada, 'PYG')})`
      : 'Transferencia entre cuentas';

    try {
      await registrarTransferencia({
        origenId,
        destinoId,
        idCuentaOrigen: origenId,
        idCuentaDestino: destinoId,
        nombreCuentaOrigen: origenCuenta.nombre,
        nombreCuentaDestino: destinoCuenta.nombre,
        moneda: monedaOrigen,
        monedaOrigen,
        monedaDestino,
        monto: rawAmount,
        montoDestino,
        tasa: tasaAplicada,
        fecha: getTodayISODate(),
        nota: nota.trim() || descDefault,
      });

      router.replace({
        pathname: '/(modals)/comprobante',
        params: {
          title: isCrossCurrency ? '¡Cambio de Moneda Exitoso!' : '¡Transferencia Exitosa!',
          subtitle: isCrossCurrency
            ? `Salieron ${formatMoney(rawAmount, monedaOrigen)} y se acreditaron ${formatMoney(montoDestino, monedaDestino)}.`
            : 'Fondos transferidos y actualizados.',
          montoFormatted: isCrossCurrency
            ? `${formatMoney(rawAmount, monedaOrigen)} → ${formatMoney(montoDestino, monedaDestino)}`
            : formatMoney(rawAmount, monedaOrigen),
          cuentaNombre: origenCuenta.nombre,
          cuentaDestinoNombre: destinoCuenta.nombre,
          categoria: 'Transferencia Interna',
          fecha: getTodayISODate(),
          descripcion: nota.trim() || descDefault,
        },
      });
    } catch (err: any) {
      alert(`Error en la transferencia: ${err.message}`);
    }
  };

  const cuentaSections = groupAccountsByEntity(cuentas, dashboardV2?.entidades);

  return (
    <SecureFormTemplate
      title="Transferir / Cambiar Moneda"
      onClose={() => router.back()}
      submitTitle={
        isCrossCurrency && montoDestino > 0
          ? `Transferir y Acreditar ${formatMoney(montoDestino, monedaDestino)}`
          : 'Confirmar Transferencia'
      }
      onSubmit={handleSubmit}
      isSubmitting={isTransferring}
      isValid={isValid}
      headerSlot={
        <AmountInput
          value={amountStr}
          onChangeValue={setAmountStr}
          currency={monedaOrigen}
          accountName={origenCuenta ? `${origenCuenta.nombre} (Salida)` : undefined}
        />
      }
    >
      <PickerCard
        label="DESDE CUENTA ORIGEN (DÉBITO)"
        value={origenCuenta ? `${origenCuenta.nombre} (${origenCuenta.moneda})` : ''}
        placeholder="Seleccionar cuenta de salida..."
        lucideIcon={ArrowUpRight}
        onPress={() => setShowOrigenPicker(true)}
      />

      <PickerCard
        label="HACIA CUENTA DESTINO (CRÉDITO)"
        value={destinoCuenta ? `${destinoCuenta.nombre} (${destinoCuenta.moneda})` : ''}
        placeholder="Seleccionar cuenta de entrada..."
        lucideIcon={ArrowDownLeft}
        onPress={() => setShowDestinoPicker(true)}
        error={origenId && destinoId && origenId === destinoId ? 'El origen y destino no pueden ser iguales' : undefined}
      />

      {/* Panel Bimoneda Inteligente cuando las cuentas tienen distinta moneda (ej. PYG -> USD) */}
      {isCrossCurrency && origenCuenta && destinoCuenta && (
        <Card
          variant="surface"
          style={[
            styles.conversionBox,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.navy,
            },
          ]}
        >
          <View style={styles.conversionHeader}>
            <ArrowLeftRight size={16} color={theme.colors.navy} style={{ marginRight: 6 }} />
            <BankingText variant="label" tone="ink">
              CONVERSIÓN BIMONEDA ({monedaOrigen} → {monedaDestino})
            </BankingText>
          </View>

          <View style={styles.conversionGrid}>
            <View style={{ flex: 1 }}>
              <BankingText variant="caption" tone="soft" style={{ marginBottom: 4 }}>
                Tasa de cambio (Gs/USD)
              </BankingText>
              <TextInput
                value={tasaStr}
                onChangeText={(txt) => setTasaStr(formatAmountInputLive(txt, 'PYG'))}
                keyboardType="number-pad"
                placeholder="6.075"
                placeholderTextColor={theme.colors.inkMuted}
                style={[
                  styles.miniInput,
                  {
                    backgroundColor: theme.colors.surfaceSubtle,
                    borderColor: theme.colors.line,
                    color: theme.colors.ink,
                  },
                ]}
              />
            </View>

            <View style={{ flex: 1 }}>
              <BankingText variant="caption" tone="soft" style={{ marginBottom: 4 }}>
                Recibís en {destinoCuenta.nombre} ({monedaDestino})
              </BankingText>
              <TextInput
                value={montoDestinoStr}
                onChangeText={handleMontoDestinoManualChange}
                keyboardType={monedaDestino === 'USD' ? 'decimal-pad' : 'number-pad'}
                placeholder="0"
                placeholderTextColor={theme.colors.inkMuted}
                style={[
                  styles.miniInput,
                  {
                    backgroundColor: theme.colors.emeraldSoft,
                    borderColor: theme.colors.emerald,
                    color: theme.colors.emerald,
                    fontWeight: '700',
                  },
                ]}
              />
            </View>
          </View>

          <BankingText variant="caption" tone="soft" style={{ marginTop: 8 }}>
            Se descontarán <BankingText variant="captionMedium">{formatMoney(rawAmount, monedaOrigen)}</BankingText> de{' '}
            {origenCuenta.nombre} y se sumarán exactamente{' '}
            <BankingText variant="captionMedium" tone="emerald">
              {formatMoney(montoDestino, monedaDestino)}
            </BankingText>{' '}
            en {destinoCuenta.nombre}.
          </BankingText>
        </Card>
      )}

      {/* Nota opcional */}
      <View style={styles.inputBlock}>
        <BankingText variant="label" tone="muted" style={{ marginBottom: 6 }}>
          CONCEPTO / NOTA
        </BankingText>
        <TextInput
          value={nota}
          onChangeText={setNota}
          placeholder="Opcional (ej: Compra de dólares, ahorro)"
          placeholderTextColor={theme.colors.inkMuted}
          style={[
            styles.textInput,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.line,
              color: theme.colors.ink,
              borderRadius: theme.radii.control,
            },
          ]}
        />
      </View>

      <BottomSheetPicker
        visible={showOrigenPicker}
        onClose={() => setShowOrigenPicker(false)}
        title="Cuenta Origen (Entidad)"
        sections={cuentaSections}
        selectedId={origenId}
        onSelect={(it) => {
          setOrigenId(it.id);
          const c = cuentas.find((x) => x.id === it.id);
          if (c) {
            setMoneda(c.moneda);
            setAmountStr(formatAmountInputLive(amountStr, c.moneda));
          }
        }}
      />

      <BottomSheetPicker
        visible={showDestinoPicker}
        onClose={() => setShowDestinoPicker(false)}
        title="Cuenta Destino (Entidad)"
        sections={cuentaSections}
        selectedId={destinoId}
        onSelect={(it) => setDestinoId(it.id)}
      />
    </SecureFormTemplate>
  );
}

const styles = StyleSheet.create({
  conversionBox: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    marginBottom: 16,
  },
  conversionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  conversionGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  miniInput: {
    height: 44,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 15,
    fontWeight: '600',
  },
  inputBlock: {
    marginBottom: 16,
  },
  textInput: {
    height: 52,
    borderWidth: 1,
    paddingHorizontal: 16,
    fontSize: 15,
  },
});

