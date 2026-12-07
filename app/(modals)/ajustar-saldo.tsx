import React, { useState, useEffect } from 'react';
import { View, StyleSheet, TextInput } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SecureFormTemplate } from '../../src/templates/SecureFormTemplate';
import {
  AmountInput,
  PickerCard,
  BottomSheetPicker,
  BankingText,
  Card,
  Chip,
  ListRow,
  IconBadge,
  SectionHeader,
} from '../../src/components/ui';
import { useCuentas } from '../../src/hooks/useCuentas';
import { useDashboardV2 } from '../../src/hooks/useEfinanceV2';
import { useMovimientos } from '../../src/hooks/useMovimientos';
import { useCotizacion } from '../../src/hooks/useCotizacion';
import { parseAmountInput, formatMoney, toPYG } from '../../src/utils/formatters';
import { getTodayISODate, formatDateDMY } from '../../src/utils/dates';
import { getAccountIcon, getCategoryIcon } from '../../src/utils/icons';
import { isTarjetaCredito } from '../../src/utils/accounts';
import { groupAccountsByEntity } from '../../src/utils/grouping';
import { useTheme } from '../../src/context/ThemeContext';
import {
  Sparkles,
  SearchCheck,
  CheckCircle2,
  AlertTriangle,
  ArrowUpDown,
} from 'lucide-react-native';

export default function AjustarSaldoModal() {
  const router = useRouter();
  const { theme } = useTheme();
  const { cuentaId } = useLocalSearchParams<{ cuentaId?: string }>();

  const { cuentas } = useCuentas();
  const { data: dashboardV2 } = useDashboardV2();
  const { movimientos, registrarMovimiento, isRegistering } = useMovimientos(100);
  const { cotizacion } = useCotizacion();

  const [mode, setMode] = useState<'directo' | 'auditoria'>('directo');
  const [selectedCuentaId, setSelectedCuentaId] = useState(cuentaId || '');
  const [realBalanceStr, setRealBalanceStr] = useState('');
  const [nota, setNota] = useState('');
  const [showCuentaPicker, setShowCuentaPicker] = useState(false);

  const selectedCuenta =
    cuentas.find((c) => c.id === selectedCuentaId) || cuentas[0];

  useEffect(() => {
    if (selectedCuenta && !selectedCuentaId) {
      setSelectedCuentaId(selectedCuenta.id);
    }
  }, [selectedCuenta]);

  const isCreditCard = isTarjetaCredito(selectedCuenta?.tipo);

  const saldoAppActual = selectedCuenta
    ? isCreditCard
      ? Math.abs(Math.min(0, selectedCuenta.saldo))
      : selectedCuenta.saldo
    : 0;

  const saldoRealBanco = parseAmountInput(realBalanceStr, selectedCuenta?.moneda || 'PYG');
  const hasTypedReal = realBalanceStr.trim().length > 0;

  // Diferencia entre lo que dice el banco real y lo que dice la app
  // En cuentas de efectivo/banco: si Real > App => falta un Ingreso; si Real < App => falta un Gasto
  // En tarjetas de crédito (donde el usuario ingresa su deuda real del extracto):
  // si DeudaReal > DeudaApp => falta cargar un Gasto; si DeudaReal < DeudaApp => falta un Ingreso/Pago
  const delta = hasTypedReal ? saldoRealBanco - saldoAppActual : 0;
  const absDelta = Math.abs(delta);

  const ajusteTipo = isCreditCard
    ? delta > 0
      ? 'Gasto'
      : 'Ingreso'
    : delta > 0
    ? 'Ingreso'
    : 'Gasto';

  const isValid = hasTypedReal && absDelta > 0 && !!selectedCuenta;

  const handleApplyAdjustment = async () => {
    if (!isValid || !selectedCuenta) return;

    const montoPYG = toPYG(absDelta, selectedCuenta.moneda, cotizacion);

    try {
      await registrarMovimiento({
        fecha: getTodayISODate(),
        tipo: ajusteTipo,
        idCuenta: selectedCuenta.id,
        categoriaMacro: 'Conciliación Bancaria',
        subcategoria: 'Ajuste de Saldo',
        moneda: selectedCuenta.moneda,
        monto: absDelta,
        montoPYG,
        tasaCambio: cotizacion,
        descripcion:
          nota.trim() ||
          `Ajuste de conciliación (Saldo Real: ${formatMoney(saldoRealBanco, selectedCuenta.moneda)})`,
      });

      router.replace({
        pathname: '/(modals)/comprobante',
        params: {
          title: '¡Saldo Conciliado con Éxito!',
          subtitle: 'Se generó el movimiento de ajuste y el saldo quedó igualado a tu banco.',
          montoFormatted: `${ajusteTipo === 'Ingreso' ? '+' : '-'} ${formatMoney(absDelta, selectedCuenta.moneda)}`,
          cuentaNombre: selectedCuenta.nombre,
          categoria: 'Conciliación Bancaria → Ajuste de Saldo',
          fecha: getTodayISODate(),
          descripcion: `Nuevo saldo en App: ${formatMoney(saldoRealBanco, selectedCuenta.moneda)}`,
        },
      });
    } catch (err: any) {
      alert(`Error al ajustar saldo: ${err.message}`);
    }
  };

  const cuentaSections = groupAccountsByEntity(cuentas, dashboardV2?.entidades);

  // Movimientos recientes de la cuenta seleccionada para el Modo B (Auditoría)
  const movimientosCuenta = movimientos
    .filter((m) => m.idCuenta === selectedCuenta?.id)
    .slice(0, 12);

  return (
    <SecureFormTemplate
      title="Conciliación & Ajuste de Saldo"
      onClose={() => router.back()}
      submitTitle={
        !hasTypedReal
          ? 'Ingresá el saldo real de tu banco'
          : absDelta === 0
          ? '¡El saldo ya coincide al 100%!'
          : `Generar Ajuste de ${formatMoney(absDelta, selectedCuenta?.moneda || 'PYG')}`
      }
      onSubmit={handleApplyAdjustment}
      isSubmitting={isRegistering}
      isValid={isValid}
      headerSlot={
        <AmountInput
          value={realBalanceStr}
          onChangeValue={setRealBalanceStr}
          currency={selectedCuenta?.moneda || 'PYG'}
          accountName={selectedCuenta?.nombre || 'Cuenta'}
        />
      }
    >
      {/* Selector de Modo: Opción A (Ajuste Directo) vs Opción B (Auditoría de Diferencias) */}
      <View style={styles.modesRow}>
        <Chip
          label="Ajuste Directo"
          icon={Sparkles}
          selected={mode === 'directo'}
          onPress={() => setMode('directo')}
          style={{ flex: 1 }}
        />
        <Chip
          label="Auditar Cuentas"
          icon={SearchCheck}
          selected={mode === 'auditoria'}
          onPress={() => setMode('auditoria')}
          style={{ flex: 1 }}
        />
      </View>

      {/* Selector de Cuenta */}
      <PickerCard
        label="CUENTA O TARJETA A CONCILIAR"
        value={selectedCuenta ? `${selectedCuenta.nombre} (${selectedCuenta.moneda})` : ''}
        placeholder="Elegir cuenta..."
        lucideIcon={getAccountIcon(selectedCuenta?.tipo)}
        onPress={() => setShowCuentaPicker(true)}
      />

      {/* Comparador Matemático En Vivo: Saldo App vs Saldo Real Banco */}
      {selectedCuenta && (
        <Card
          variant="surface"
          style={[
            styles.diffCard,
            {
              borderColor:
                hasTypedReal && absDelta === 0
                  ? theme.colors.emerald
                  : hasTypedReal
                  ? theme.colors.navy
                  : theme.colors.line,
            },
          ]}
        >
          <View style={styles.diffRow}>
            <BankingText variant="caption" tone="soft">
              {isCreditCard ? 'Deuda registrada hoy en la App:' : 'Saldo registrado hoy en la App:'}
            </BankingText>
            <BankingText variant="bodySemibold" tone="ink">
              {formatMoney(saldoAppActual, selectedCuenta.moneda)}
            </BankingText>
          </View>

          <View style={styles.diffRow}>
            <BankingText variant="caption" tone="soft">
              {isCreditCard ? 'Deuda real según tu extracto:' : 'Saldo real según tu Home Banking:'}
            </BankingText>
            <BankingText variant="bodySemibold" tone="ink">
              {hasTypedReal ? formatMoney(saldoRealBanco, selectedCuenta.moneda) : '—'}
            </BankingText>
          </View>

          {hasTypedReal && (
            <View style={[styles.deltaBanner, { borderTopColor: theme.colors.line }]}>
              {absDelta === 0 ? (
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <CheckCircle2 size={16} color={theme.colors.emerald} style={{ marginRight: 6 }} />
                  <BankingText variant="bodySemibold" tone="emerald">
                    Sin diferencias: tu cuenta está conciliada al centavo.
                  </BankingText>
                </View>
              ) : (
                <View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <ArrowUpDown size={15} color={theme.colors.navy} style={{ marginRight: 6 }} />
                      <BankingText variant="bodySemibold" tone="ink">
                        Diferencia detectada:
                      </BankingText>
                    </View>
                    <BankingText
                      variant="bodySemibold"
                      tone={ajusteTipo === 'Ingreso' ? 'emerald' : 'danger'}
                    >
                      {ajusteTipo === 'Ingreso' ? '+' : '-'}{' '}
                      {formatMoney(absDelta, selectedCuenta.moneda)}
                    </BankingText>
                  </View>
                  <BankingText variant="caption" tone="soft" style={{ marginTop: 4 }}>
                    Se creará un movimiento de{' '}
                    <BankingText variant="captionMedium">{ajusteTipo}</BankingText> por{' '}
                    {formatMoney(absDelta, selectedCuenta.moneda)} bajo &ldquo;Ajuste de Saldo&rdquo;.
                  </BankingText>
                </View>
              )}
            </View>
          )}
        </Card>
      )}

      {mode === 'directo' ? (
        <View style={styles.inputBlock}>
          <BankingText variant="label" tone="muted" style={{ marginBottom: 6 }}>
            NOTA DE CONCILIACIÓN (OPCIONAL)
          </BankingText>
          <TextInput
            value={nota}
            onChangeText={setNota}
            placeholder="Ej: Redondeo o gasto menor en efectivo no anotado"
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
      ) : (
        /* OPCIÓN B: AUDITORÍA DE DIFERENCIAS EN CUENTAS Y ÚLTIMOS MOVIMIENTOS */
        <View style={{ marginTop: 8 }}>
          <SectionHeader
            title="PANORAMA DE TODAS TUS CUENTAS"
            actionText="Tocá una para auditar"
          />
          <Card variant="surface" style={{ marginBottom: 18 }}>
            {cuentas.map((c, idx) => (
              <ListRow
                key={c.id}
                lucideIcon={getAccountIcon(c.tipo)}
                iconTone={c.id === selectedCuenta?.id ? 'cobalt' : 'muted'}
                title={c.nombre}
                subtitle={c.tipo}
                rightAmount={c.saldo}
                currency={c.moneda}
                showDivider={idx < cuentas.length - 1}
                onPress={() => setSelectedCuentaId(c.id)}
              />
            ))}
          </Card>

          <SectionHeader
            title={`ÚLTIMOS MOVIMIENTOS EN ${selectedCuenta?.nombre.toUpperCase() || 'CUENTA'}`}
            actionText="Tocá para editar si hubo error"
          />
          <Card variant="surface">
            {movimientosCuenta.length === 0 ? (
              <BankingText variant="caption" tone="soft">
                No hay movimientos registrados en esta cuenta.
              </BankingText>
            ) : (
              movimientosCuenta.map((mov, idx) => (
                <ListRow
                  key={mov.id || idx}
                  lucideIcon={getCategoryIcon(mov.categoriaMacro, mov.subcategoria)}
                  title={mov.descripcion || mov.subcategoria}
                  subtitle={`${mov.categoriaMacro} • ${formatDateDMY(mov.fecha)}`}
                  rightAmount={mov.monto}
                  currency={mov.moneda}
                  type={mov.tipo}
                  showDivider={idx < movimientosCuenta.length - 1}
                  onPress={() =>
                    router.push({
                      pathname: '/(modals)/editar-movimiento',
                      params: { ...mov },
                    })
                  }
                />
              ))
            )}
          </Card>
        </View>
      )}

      <BottomSheetPicker
        visible={showCuentaPicker}
        onClose={() => setShowCuentaPicker(false)}
        title="Elegir Cuenta a Conciliar"
        sections={cuentaSections}
        selectedId={selectedCuenta?.id}
        onSelect={(it) => setSelectedCuentaId(it.id)}
      />
    </SecureFormTemplate>
  );
}

const styles = StyleSheet.create({
  modesRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  diffCard: {
    padding: 16,
    borderWidth: 1.5,
    marginBottom: 16,
  },
  diffRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  deltaBanner: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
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

