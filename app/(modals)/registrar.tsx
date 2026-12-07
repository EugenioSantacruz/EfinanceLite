import React, { useState, useEffect } from 'react';
import { View, StyleSheet, TextInput, ScrollView, TouchableOpacity } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SecureFormTemplate } from '../../src/templates/SecureFormTemplate';
import {
  AmountInput,
  PickerCard,
  Chip,
  BottomSheetPicker,
  BankingText,
  Card,
  ListRow,
  IconBadge,
  SecureButton,
} from '../../src/components/ui';
import { useCuentas } from '../../src/hooks/useCuentas';
import { useDashboardV2 } from '../../src/hooks/useEfinanceV2';
import { useCategorias } from '../../src/hooks/useCategorias';
import { useMovimientos } from '../../src/hooks/useMovimientos';
import { useCotizacion } from '../../src/hooks/useCotizacion';
import { Moneda, TipoMovimiento } from '../../src/types/domain';
import { STORAGE_KEYS } from '../../src/constants/config';
import { parseAmountInput, toPYG, formatMoney, formatAmountInputLive } from '../../src/utils/formatters';
import { getTodayISODate, formatDateDMY } from '../../src/utils/dates';
import { getAccountIcon, getCategoryIcon } from '../../src/utils/icons';
import { isTarjetaCredito, isLiquidez } from '../../src/utils/accounts';
import { groupAccountsByEntity, groupCategoriesByMacro } from '../../src/utils/grouping';
import { useTheme } from '../../src/context/ThemeContext';
import {
  CheckCircle2,
  ShieldAlert,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownLeft,
  RotateCcw,
  SlidersHorizontal,
  CalendarClock,
} from 'lucide-react-native';

export default function RegistrarModal() {
  const router = useRouter();
  const { theme } = useTheme();
  const { tipoInicial } = useLocalSearchParams<{ tipoInicial?: TipoMovimiento }>();

  const { cuentas } = useCuentas();
  const { data: dashboardV2 } = useDashboardV2();
  const { categorias } = useCategorias();
  const { movimientos, registrarMovimiento, registrarCompraCuotas, isRegistering } = useMovimientos(100);
  const { cotizacion } = useCotizacion();

  const [tipo, setTipo] = useState<TipoMovimiento>(
    tipoInicial === 'Retorno' || tipoInicial === 'Ingreso' || tipoInicial === 'Gasto'
      ? tipoInicial
      : 'Gasto'
  );
  const [moneda, setMoneda] = useState<Moneda>('PYG');
  const [amountStr, setAmountStr] = useState('');
  const [selectedCuentaId, setSelectedCuentaId] = useState('');
  const [selectedCategoriaMacro, setSelectedCategoriaMacro] = useState('');
  const [selectedSubcategoria, setSelectedSubcategoria] = useState('');
  const [nota, setNota] = useState('');
  const [fecha] = useState(getTodayISODate());

  // ===========================================================================
  // REGLA 7: COMPRAS EN CUOTAS (PROYECCIÓN EN Cuotas_Proyectadas)
  // ===========================================================================
  const [cuotasCount, setCuotasCount] = useState<number>(1);
  const [reintegroPct, setReintegroPct] = useState<number>(0);
  const [reintegroStr, setReintegroStr] = useState<string>('');
  const [showReintegroCustom, setShowReintegroCustom] = useState<boolean>(false);

  const [showAdvancedFields, setShowAdvancedFields] = useState(false);
  const [confirmNegativeBalance, setConfirmNegativeBalance] = useState(false);

  const [showCuentaPicker, setShowCuentaPicker] = useState(false);
  const [showCategoriaPicker, setShowCategoriaPicker] = useState(false);

  useEffect(() => {
    if (cuentas.length === 0) return;
    // Solo inicializar si todavía no hay una cuenta válida seleccionada
    if (selectedCuentaId && cuentas.some((c) => c.id === selectedCuentaId)) {
      return;
    }
    AsyncStorage.getItem(STORAGE_KEYS.LAST_SELECTED_ACCOUNT).then((id) => {
      const target = (id ? cuentas.find((c) => c.id === id) : undefined) || cuentas[0];
      if (target) {
        setSelectedCuentaId(target.id);
        setMoneda(target.moneda);
      }
    });
  }, [cuentas, selectedCuentaId]);

  useEffect(() => {
    if (tipoInicial === 'Retorno') {
      setTipo('Retorno');
      setSelectedCategoriaMacro('Retorno / Reembolso');
      setSelectedSubcategoria('Gasto Compartido (Amigos/Cena)');
    } else if (tipoInicial === 'Ingreso') {
      setTipo('Ingreso');
    }
  }, [tipoInicial]);

  const frequentCategories =
    tipo === 'Retorno'
      ? [
          { sub: 'Gasto Compartido (Amigos/Cena)', macro: 'Retorno / Reembolso', tipo: 'Retorno' as TipoMovimiento },
          { sub: 'Devolución Familiar (Mamá/Otros)', macro: 'Retorno / Reembolso', tipo: 'Retorno' as TipoMovimiento },
          { sub: 'Reintegro Bancario / Compra', macro: 'Retorno / Reembolso', tipo: 'Retorno' as TipoMovimiento },
        ]
      : tipo === 'Ingreso'
      ? [
          { sub: 'Salario', macro: 'Ingresos Laborales', tipo: 'Ingreso' as TipoMovimiento },
          { sub: 'Adelanto', macro: 'Ingresos Laborales', tipo: 'Ingreso' as TipoMovimiento },
          { sub: 'Otros Ingresos', macro: 'Ingresos Extra', tipo: 'Ingreso' as TipoMovimiento },
        ]
      : [
          { sub: 'Supermercado', macro: 'Alimentación', tipo: 'Gasto' as TipoMovimiento },
          { sub: 'Restaurantes', macro: 'Alimentación', tipo: 'Gasto' as TipoMovimiento },
          { sub: 'Combustible', macro: 'Transporte', tipo: 'Gasto' as TipoMovimiento },
          { sub: 'Farmacia', macro: 'Salud', tipo: 'Gasto' as TipoMovimiento },
          { sub: 'Servicios', macro: 'Vivienda', tipo: 'Gasto' as TipoMovimiento },
        ];

  const handleSelectChip = (item: { sub: string; macro: string; tipo: TipoMovimiento }) => {
    setSelectedCategoriaMacro(item.macro);
    setSelectedSubcategoria(item.sub);
    setTipo(item.tipo);
  };

  const selectedCuenta = cuentas.find((c) => c.id === selectedCuentaId);
  const rawAmount = parseAmountInput(amountStr, moneda);
  const reintegroAmount =
    tipo === 'Gasto' && cuotasCount === 1
      ? showReintegroCustom
        ? Math.min(rawAmount, parseAmountInput(reintegroStr, moneda))
        : reintegroPct > 0
        ? Math.round((rawAmount * reintegroPct) / 100)
        : 0
      : 0;
  const netAmount = Math.max(0, rawAmount - reintegroAmount);

  const isCreditCard = isTarjetaCredito(selectedCuenta?.tipo);

  const deudaActual = isCreditCard ? Math.abs(Math.min(0, selectedCuenta?.saldo || 0)) : 0;
  const limiteCredito = selectedCuenta?.limiteCredito || 0;
  const creditoDisponible = isCreditCard
    ? selectedCuenta?.creditoDisponible !== undefined
      ? selectedCuenta.creditoDisponible
      : Math.max(0, limiteCredito - deudaActual)
    : Infinity;

  // Si es en cuotas, el monto de cada cuota mensual es rawAmount / cuotasCount,
  // pero en la tarjeta de crédito el compromiso verifica el monto contra el disponible:
  const cuotaMensualMonto = cuotasCount > 1 ? Math.round(rawAmount / cuotasCount) : rawAmount;

  const isExceedingCreditLimit =
    isCreditCard && tipo === 'Gasto' && limiteCredito > 0 && rawAmount > creditoDisponible;

  const last10CardMovements = isCreditCard
    ? movimientos.filter((m) => m.idCuenta === selectedCuenta?.id).slice(0, 10)
    : [];

  const isDebitOrCash = Boolean(selectedCuenta && isLiquidez(selectedCuenta.tipo));

  const projectedBalance = selectedCuenta
    ? tipo === 'Ingreso' || tipo === 'Retorno'
      ? selectedCuenta.saldo + rawAmount
      : selectedCuenta.saldo - rawAmount
    : 0;

  const willGoNegative = Boolean(isDebitOrCash && tipo === 'Gasto' && rawAmount > 0 && projectedBalance < 0);

  const isValid =
    rawAmount > 0 &&
    !!selectedCuentaId &&
    !!selectedCategoriaMacro &&
    !isExceedingCreditLimit;

  const executeRegistration = async () => {
    if (!isValid) return;

    const montoPYG = toPYG(rawAmount, moneda, cotizacion);
    const descFinal = nota.trim() || selectedSubcategoria || selectedCategoriaMacro;

    try {
      // Si es compra con Tarjeta de Crédito en más de 1 cuota -> Proyectar en Cuotas_Proyectadas
      if (isCreditCard && tipo === 'Gasto' && cuotasCount > 1) {
        const now = new Date();
        const mesInicio = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

        await registrarCompraCuotas({
          idCuenta: selectedCuentaId,
          descripcion: descFinal,
          montoTotalPYG: montoPYG,
          cuotasTotales: cuotasCount,
          mesInicio,
          categoriaMacro: selectedCategoriaMacro,
          fecha,
        });

        AsyncStorage.setItem(STORAGE_KEYS.LAST_SELECTED_ACCOUNT, selectedCuentaId).catch(() => {});

        router.replace({
          pathname: '/(modals)/comprobante',
          params: {
            title: `¡Compra en ${cuotasCount} Cuotas Proyectada!`,
            subtitle: `Se guardaron las ${cuotasCount} cuotas en Cuotas_Proyectadas y se impactó la Cuota 1 en este mes.`,
            montoFormatted: `${cuotasCount}x de ${formatMoney(cuotaMensualMonto, moneda)} (Total: ${formatMoney(rawAmount, moneda)})`,
            cuentaNombre: selectedCuenta?.nombre || 'Tarjeta',
            categoria: `${selectedCategoriaMacro} → ${selectedSubcategoria || selectedCategoriaMacro}`,
            fecha,
            descripcion: `${descFinal} (Cuota 1/${cuotasCount})`,
          },
        });
        return;
      }

      // Registro normal de 1 pago
      const payload = {
        fecha,
        tipo,
        idCuenta: selectedCuentaId,
        categoriaMacro: selectedCategoriaMacro,
        subcategoria: selectedSubcategoria || selectedCategoriaMacro,
        moneda,
        monto: rawAmount,
        montoPYG,
        tasaCambio: cotizacion,
        descripcion: descFinal,
      };

      await registrarMovimiento(payload);

      if (tipo === 'Gasto' && reintegroAmount > 0) {
        const reintegroPYG = toPYG(reintegroAmount, moneda, cotizacion);
        await registrarMovimiento({
          fecha,
          tipo: 'Retorno',
          idCuenta: selectedCuentaId,
          categoriaMacro: 'Retorno / Reembolso',
          subcategoria: selectedSubcategoria || selectedCategoriaMacro,
          moneda,
          monto: reintegroAmount,
          montoPYG: reintegroPYG,
          tasaCambio: cotizacion,
          descripcion: `Reintegro / Cashback: ${descFinal}`,
        });
      }

      AsyncStorage.setItem(STORAGE_KEYS.LAST_SELECTED_ACCOUNT, selectedCuentaId).catch(() => {});

      router.replace({
        pathname: '/(modals)/comprobante',
        params: {
          title: `¡${tipo} Registrado!`,
          subtitle:
            tipo === 'Gasto' && reintegroAmount > 0
              ? `Gasto bruto ${formatMoney(rawAmount, moneda)} − reintegro ${formatMoney(reintegroAmount, moneda)} = ${formatMoney(netAmount, moneda)} neto.`
              : 'El movimiento impactó tu saldo en Google Sheets.',
          montoFormatted: formatMoney(reintegroAmount > 0 ? netAmount : rawAmount, moneda),
          cuentaNombre: selectedCuenta?.nombre || 'Cuenta',
          categoria: `${selectedCategoriaMacro} → ${selectedSubcategoria || selectedCategoriaMacro}`,
          fecha,
          descripcion: payload.descripcion,
        },
      });
    } catch (err: any) {
      alert(`Error al registrar: ${err.message}`);
    }
  };

  const handleSubmit = async () => {
    if (!isValid) return;

    if (willGoNegative && !confirmNegativeBalance) {
      setConfirmNegativeBalance(true);
      return;
    }

    await executeRegistration();
  };

  const cuentaSections = groupAccountsByEntity(cuentas, dashboardV2?.entidades);

  const defaultRetornoCats = [
    { id: 'RET-1', tipo: 'Retorno' as TipoMovimiento, categoriaMacro: 'Retorno / Reembolso', subcategoria: 'Gasto Compartido (Amigos/Cena)' },
    { id: 'RET-2', tipo: 'Retorno' as TipoMovimiento, categoriaMacro: 'Retorno / Reembolso', subcategoria: 'Devolución Familiar (Mamá/Otros)' },
    { id: 'RET-3', tipo: 'Retorno' as TipoMovimiento, categoriaMacro: 'Retorno / Reembolso', subcategoria: 'Reintegro Bancario / Compra' },
  ];

  const filteredCategorias =
    tipo === 'Retorno'
      ? categorias.some((c) => c.tipo === 'Retorno')
        ? categorias.filter((c) => c.tipo === 'Retorno')
        : defaultRetornoCats
      : categorias.filter((c) => c.tipo === tipo);
  const categoriaSections = groupCategoriesByMacro(filteredCategorias);

  const installmentOptions = [1, 2, 3, 6, 10, 12, 18];

  return (
    <SecureFormTemplate
      title="Registro Rápido"
      onClose={() => router.back()}
      submitTitle={
        isExceedingCreditLimit
          ? 'Bloqueado: Límite de Tarjeta Superado'
          : willGoNegative && confirmNegativeBalance
          ? 'Confirmar (Quedará en Negativo)'
          : isCreditCard && cuotasCount > 1
          ? `Proyectar ${cuotasCount} Cuotas de ${formatMoney(cuotaMensualMonto, moneda)}`
          : `Confirmar ${tipo}`
      }
      onSubmit={handleSubmit}
      isSubmitting={isRegistering}
      isValid={isValid}
      headerSlot={
        <AmountInput
          value={amountStr}
          onChangeValue={(txt) => {
            setAmountStr(txt);
            setConfirmNegativeBalance(false);
          }}
          currency={moneda}
          accountName={selectedCuenta?.nombre}
          onPressAccount={() => setShowCuentaPicker(true)}
        />
      }
    >
      {/* Selector Rápido Gasto / Ingreso / Retorno */}
      <View style={styles.typeSelectorContainer}>
        <Chip
          label="Gasto"
          icon={ArrowUpRight}
          selected={tipo === 'Gasto'}
          onPress={() => {
            if (tipo !== 'Gasto') {
              setTipo('Gasto');
              setSelectedCategoriaMacro('');
              setSelectedSubcategoria('');
            }
          }}
          style={{ flex: 1 }}
        />
        <Chip
          label="Ingreso"
          icon={ArrowDownLeft}
          selected={tipo === 'Ingreso'}
          onPress={() => {
            if (tipo !== 'Ingreso') {
              setTipo('Ingreso');
              setCuotasCount(1);
              setSelectedCategoriaMacro('');
              setSelectedSubcategoria('');
            }
          }}
          style={{ flex: 1 }}
        />
        <Chip
          label="Retorno"
          icon={RotateCcw}
          selected={tipo === 'Retorno'}
          onPress={() => {
            if (tipo !== 'Retorno') {
              setTipo('Retorno');
              setCuotasCount(1);
              setSelectedCategoriaMacro('Retorno / Reembolso');
              setSelectedSubcategoria('Gasto Compartido (Amigos/Cena)');
            }
          }}
          style={{ flex: 1 }}
        />
      </View>

      {tipo === 'Retorno' && (
        <BankingText variant="caption" tone="emerald" style={{ marginBottom: 12 }}>
          Suma plata a tu cuenta bancaria, pero se muestra separado de tus Ingresos Laborales para no inflar tu sueldo del mes.
        </BankingText>
      )}

      {/* Chips de 1 Toque con Ícono Lucide + Título */}
      <BankingText variant="label" tone="muted" style={{ marginBottom: 8 }}>
        1 TOQUE PARA ELEGIR CATEGORÍA FRECUENTE
      </BankingText>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
        {frequentCategories.map((cat) => (
          <Chip
            key={cat.sub}
            label={cat.sub}
            icon={getCategoryIcon(cat.macro, cat.sub)}
            selected={selectedSubcategoria === cat.sub}
            onPress={() => handleSelectChip(cat)}
          />
        ))}
      </ScrollView>

      {/* Selector de Cuotas si la cuenta elegida es Tarjeta de Crédito y es un Gasto */}
      {isCreditCard && tipo === 'Gasto' && (
        <View style={{ marginBottom: 16 }}>
          <BankingText variant="label" tone="muted" style={{ marginBottom: 8 }}>
            PLAN DE CUOTAS (PROYECCIÓN AUTOMÁTICA)
          </BankingText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {installmentOptions.map((n) => (
              <Chip
                key={n}
                label={n === 1 ? '1 Pago' : `${n} Cuotas`}
                icon={n > 1 ? CalendarClock : undefined}
                selected={cuotasCount === n}
                onPress={() => setCuotasCount(n)}
              />
            ))}
          </ScrollView>
        </View>
      )}

      {/* Tarjeta de Resumen Validador Instantáneo */}
      {Boolean(rawAmount > 0 && selectedCategoriaMacro && !isExceedingCreditLimit) && (
        <Card
          variant="surface"
          style={[
            styles.validationSummaryCard,
            {
              borderColor: theme.colors.navy,
              backgroundColor: theme.colors.surface,
            },
          ]}
        >
          <View style={styles.summaryTopRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <CheckCircle2 size={16} color={theme.colors.emerald} style={{ marginRight: 6 }} />
              <BankingText variant="label" tone="emerald">
                RESUMEN DE VALIDACIÓN PREVIA
              </BankingText>
            </View>
            <TouchableOpacity
              onPress={() => setShowAdvancedFields(!showAdvancedFields)}
              style={styles.editToggleBtn}
            >
              <SlidersHorizontal size={13} color={theme.colors.navy} style={{ marginRight: 4 }} />
              <BankingText variant="captionMedium" style={{ color: theme.colors.navy }}>
                {showAdvancedFields ? 'Ocultar detalles' : 'Editar cuenta/nota'}
              </BankingText>
            </TouchableOpacity>
          </View>

          <BankingText variant="bodySemibold" tone="ink" style={{ marginTop: 8 }}>
            {isCreditCard && cuotasCount > 1
              ? `Compra de ${formatMoney(rawAmount, moneda)} en ${cuotasCount} cuotas de ${formatMoney(cuotaMensualMonto, moneda)}`
              : `${tipo} de ${formatMoney(rawAmount, moneda)} en ${selectedSubcategoria || selectedCategoriaMacro}`}
          </BankingText>

          <BankingText variant="caption" tone="soft" style={{ marginTop: 4 }}>
            Cuenta: <BankingText variant="captionMedium">{selectedCuenta?.nombre}</BankingText> • Macro:{' '}
            <BankingText variant="captionMedium">{selectedCategoriaMacro}</BankingText> • Hoy
          </BankingText>

          <View style={[styles.resultingBalanceRow, { borderTopColor: theme.colors.line }]}>
            <BankingText variant="caption" tone="muted">
              {isCreditCard
                ? cuotasCount > 1
                  ? 'Impacto en el gasto de este mes (Cuota 1):'
                  : 'Disponible en tarjeta tras la compra:'
                : 'Saldo resultante en cuenta:'}
            </BankingText>
            <BankingText
              variant="captionMedium"
              tone={willGoNegative ? 'danger' : 'ink'}
            >
              {isCreditCard
                ? cuotasCount > 1
                  ? formatMoney(cuotaMensualMonto, moneda)
                  : formatMoney(creditoDisponible - rawAmount, moneda)
                : formatMoney(projectedBalance, moneda)}
            </BankingText>
          </View>
        </Card>
      )}

      {/* Aviso de Confirmación de Saldo Negativo */}
      {willGoNegative && (
        <Card
          variant="surface"
          style={[
            styles.warningBox,
            {
              backgroundColor: theme.colors.warningSoft,
              borderColor: theme.colors.warning,
            },
          ]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <IconBadge icon={AlertTriangle} tone="warning" boxSize={36} size={18} />
            <View style={{ marginLeft: 10, flex: 1 }}>
              <BankingText variant="bodySemibold" tone="ink">
                Esta cuenta quedará en negativo ({formatMoney(projectedBalance, moneda)})
              </BankingText>
              <BankingText variant="caption" tone="soft">
                Tocá el botón inferior nuevamente para confirmar que deseás continuar.
              </BankingText>
            </View>
          </View>
        </Card>
      )}

      {/* Bloqueo Estricto de Límite de Crédito + Últimos 10 Consumos */}
      {isExceedingCreditLimit && (
        <View style={{ marginBottom: 16 }}>
          <Card
            variant="surface"
            style={[
              styles.dangerBox,
              {
                backgroundColor: theme.colors.dangerSoft,
                borderColor: theme.colors.danger,
              },
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
              <IconBadge icon={ShieldAlert} tone="danger" boxSize={36} size={18} />
              <View style={{ marginLeft: 10, flex: 1 }}>
                <BankingText variant="bodySemibold" tone="danger">
                  LÍMITE DE CRÉDITO SUPERADO
                </BankingText>
                <BankingText variant="caption" tone="ink">
                  Intentás gastar {formatMoney(rawAmount, moneda)}, pero tu disponible en{' '}
                  {selectedCuenta?.nombre} es de {formatMoney(creditoDisponible, moneda)}.
                </BankingText>
              </View>
            </View>
            <SecureButton
              title="Cambiar de Cuenta"
              variant="secondary"
              onPress={() => setShowCuentaPicker(true)}
            />
          </Card>

          <BankingText variant="label" tone="muted" style={{ marginTop: 12, marginBottom: 8 }}>
            ÚLTIMOS 10 CONSUMOS DE {selectedCuenta?.nombre.toUpperCase()}
          </BankingText>
          <Card variant="surface">
            {last10CardMovements.length === 0 ? (
              <BankingText variant="caption" tone="soft">
                No hay movimientos recientes cargados en esta tarjeta.
              </BankingText>
            ) : (
              last10CardMovements.map((mov, idx) => (
                <ListRow
                  key={mov.id || idx}
                  lucideIcon={getCategoryIcon(mov.categoriaMacro, mov.subcategoria)}
                  title={mov.descripcion || mov.subcategoria}
                  subtitle={`${mov.categoriaMacro} • ${formatDateDMY(mov.fecha)}`}
                  rightAmount={mov.monto}
                  currency={mov.moneda}
                  type={mov.tipo}
                  showDivider={idx < last10CardMovements.length - 1}
                />
              ))
            )}
          </Card>
        </View>
      )}

      {/* Campos adicionales */}
      {(showAdvancedFields || !selectedCategoriaMacro) && (
        <View style={{ marginTop: 4 }}>
          <PickerCard
            label="CUENTA (DEFINE LA MONEDA AUTOMÁTICAMENTE)"
            value={selectedCuenta ? `${selectedCuenta.nombre} (${selectedCuenta.moneda})` : ''}
            placeholder="Seleccionar cuenta..."
            lucideIcon={getAccountIcon(selectedCuenta?.tipo)}
            onPress={() => setShowCuentaPicker(true)}
          />

          <PickerCard
            label="CATEGORÍA & SUBCATEGORÍA"
            value={
              selectedCategoriaMacro
                ? `${selectedCategoriaMacro}${selectedSubcategoria ? ` → ${selectedSubcategoria}` : ''}`
                : ''
            }
            placeholder="Elegir del catálogo completo..."
            lucideIcon={getCategoryIcon(selectedCategoriaMacro, selectedSubcategoria)}
            onPress={() => setShowCategoriaPicker(true)}
          />

          <View style={styles.inputBlock}>
            <BankingText variant="label" tone="muted" style={{ marginBottom: 6 }}>
              DESCRIPCIÓN / NOTA
            </BankingText>
            <TextInput
              value={nota}
              onChangeText={setNota}
              placeholder="Opcional (ej: Almuerzo, Supermercado)"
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

          {tipo === 'Gasto' && cuotasCount === 1 && (
            <View style={[styles.inputBlock, { marginBottom: 24 }]}>
              <BankingText variant="label" tone="muted" style={{ marginBottom: 8 }}>
                ¿TIENE REINTEGRO / CASHBACK? (OPCIONAL)
              </BankingText>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                {[0, 10, 15, 20, 25, 30].map((pct) => (
                  <Chip
                    key={pct}
                    label={pct === 0 ? 'Sin reintegro' : `${pct}%`}
                    icon={pct > 0 ? RotateCcw : undefined}
                    selected={!showReintegroCustom && reintegroPct === pct}
                    onPress={() => {
                      setShowReintegroCustom(false);
                      setReintegroPct(pct);
                    }}
                  />
                ))}
                <Chip
                  label="Monto exacto"
                  selected={showReintegroCustom}
                  onPress={() => {
                    setShowReintegroCustom(true);
                    setReintegroPct(0);
                  }}
                />
              </View>

              {showReintegroCustom && (
                <TextInput
                  value={reintegroStr}
                  onChangeText={(txt) => setReintegroStr(formatAmountInputLive(txt, moneda))}
                  keyboardType="numeric"
                  placeholder={`Monto devuelto en ${moneda} (ej: 30.000)`}
                  placeholderTextColor={theme.colors.inkMuted}
                  style={[
                    styles.textInput,
                    {
                      backgroundColor: theme.colors.surface,
                      borderColor: theme.colors.emerald,
                      color: theme.colors.ink,
                      borderRadius: theme.radii.control,
                      marginBottom: 8,
                    },
                  ]}
                />
              )}

              {reintegroAmount > 0 && rawAmount > 0 && (
                <Card variant="subtle" style={{ padding: 12, marginTop: 4, marginBottom: 8 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <BankingText variant="caption" tone="soft">
                      Gasto bruto − Reintegro ({formatMoney(reintegroAmount, moneda)})
                    </BankingText>
                    <BankingText variant="bodySemibold" tone="emerald">
                      Neto: {formatMoney(netAmount, moneda)}
                    </BankingText>
                  </View>
                </Card>
              )}
            </View>
          )}
        </View>
      )}

      <BottomSheetPicker
        visible={showCuentaPicker}
        onClose={() => setShowCuentaPicker(false)}
        title="Elegir Entidad y Producto"
        sections={cuentaSections}
        selectedId={selectedCuentaId}
        onSelect={(item) => {
          setSelectedCuentaId(item.id);
          setConfirmNegativeBalance(false);
          AsyncStorage.setItem(STORAGE_KEYS.LAST_SELECTED_ACCOUNT, item.id).catch(() => {});
          const c = cuentas.find((x) => x.id === item.id);
          if (c) {
            setMoneda(c.moneda);
            if (!isTarjetaCredito(c.tipo)) {
              setCuotasCount(1);
            }
          }
        }}
      />

      <BottomSheetPicker
        visible={showCategoriaPicker}
        onClose={() => setShowCategoriaPicker(false)}
        title={`Categorías (${tipo})`}
        sections={categoriaSections}
        groupMode="drilldown"
        onSelect={(item) => {
          setSelectedCategoriaMacro(item.subtitle || item.title);
          setSelectedSubcategoria(item.title);
        }}
      />
    </SecureFormTemplate>
  );
}

const styles = StyleSheet.create({
  typeSelectorContainer: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  validationSummaryCard: {
    borderWidth: 2,
    padding: 16,
    marginBottom: 16,
  },
  summaryTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  editToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  resultingBalanceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  warningBox: {
    borderWidth: 1,
    padding: 14,
    marginBottom: 16,
  },
  dangerBox: {
    borderWidth: 1,
    padding: 14,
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
