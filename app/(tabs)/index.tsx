import React, { useCallback, useMemo, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { BaseContainerTemplate, ActionItem } from '../../src/templates/BaseContainerTemplate';
import {
  BankingText,
  Money,
  Card,
  SectionHeader,
  ListRow,
  Skeleton,
  SkeletonList,
  SkeletonProgressList,
  SkeletonPillarsGrid,
  SkeletonWalletCards,
  EmptyState,
  IconBadge,
  BottomSheetPicker,
  PickerItem,
} from '../../src/components/ui';
import { useMetricas } from '../../src/hooks/useMetricas';
import { clearShortApiCache } from '../../src/services/api';
import { useCuentas } from '../../src/hooks/useCuentas';
import { useMovimientos } from '../../src/hooks/useMovimientos';
import { usePresupuestos } from '../../src/hooks/usePresupuestos';
import { usePrestamos } from '../../src/hooks/usePrestamos';
import { useCotizacion } from '../../src/hooks/useCotizacion';
import { useDashboardV2 } from '../../src/hooks/useEfinanceV2';
import { useCardPins } from '../../src/hooks/useCardPins';
import { FlipCard } from '../../src/components/FlipCard';
import { Platform } from 'react-native';
import { useTheme } from '../../src/context/ThemeContext';
import { useResponsive } from '../../src/hooks/useResponsive';
import { getAccountIcon, getCategoryIcon } from '../../src/utils/icons';
import { getActivePayrollSuggestion } from '../../src/utils/payroll';
import { formatMoney, formatThousands } from '../../src/utils/formatters';
import { getTodayISODate, formatDateDMY } from '../../src/utils/dates';
import { isTarjetaCredito, isPrestamo, isLiquidez } from '../../src/utils/accounts';
import { PrestamoCuota } from '../../src/types/domain';
import {
  ArrowLeftRight,
  PlusCircle,
  TrendingUp,
  PieChart,
  CreditCard,
  HandCoins,
  Banknote,
  Check,
  ShieldCheck,
  Wallet,
  RotateCcw,
  SlidersHorizontal,
  Fuel,
  Users,
  Zap,
  Sparkles,
  DollarSign,
  Gauge,
  Building2,
  Calculator,
  Calendar,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
} from 'lucide-react-native';

function getQuincenaISO(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  return `${yyyy}-${mm}-15`;
}

function getCierreMesAnteriorISO(): string {
  const now = new Date();
  const prev = new Date(now.getFullYear(), now.getMonth(), 0);
  const yyyy = prev.getFullYear();
  const mm = String(prev.getMonth() + 1).padStart(2, '0');
  const dd = String(prev.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export default function InicioScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const { pillarCardWidth } = useResponsive();
  const hoyISO = getTodayISODate();
  const [fechaCorte, setFechaCorte] = useState<string>(hoyISO);
  const esCorteHistorico = fechaCorte !== hoyISO;

  const { metricas, isLoading: loadingMetricas, refetch: refetchMetricas, isRefetching } = useMetricas();
  const { data: dashboardV2, refetch: refetchDashboardV2 } = useDashboardV2(fechaCorte);
  const { cuentas, isLoading: loadingCuentas, refetch: refetchCuentas } = useCuentas();
  const [walletTab, setWalletTab] = useState<'cuentas' | 'tarjetas' | 'bancos'>('cuentas');
  const [expandedEntidadId, setExpandedEntidadId] = useState<string | null>(null);
  const { movimientos: todosMovimientos, isLoading: loadingMovimientos, registrarMovimiento, refetch: refetchMovimientos } = useMovimientos(100);
  const movimientos = useMemo(() => todosMovimientos.slice(0, 8), [todosMovimientos]);
  const { presupuestos, isLoading: loadingPresupuestos, refetch: refetchPresupuestos } = usePresupuestos();
  const { cuotasPendientes, pagarCuota, isPayingCuota, refetch: refetchPrestamos } = usePrestamos();
  const { cotizacion } = useCotizacion();
  const { getCardPin } = useCardPins();

  const [payrollCredited, setPayrollCredited] = useState(false);
  const [cuotaToPay, setCuotaToPay] = useState<PrestamoCuota | null>(null);

  const handleRefresh = useCallback(() => {
    clearShortApiCache();
    refetchMetricas();
    refetchDashboardV2();
    refetchCuentas();
    refetchMovimientos();
    refetchPresupuestos();
    refetchPrestamos();
  }, [
    refetchMetricas,
    refetchDashboardV2,
    refetchCuentas,
    refetchMovimientos,
    refetchPresupuestos,
    refetchPrestamos,
  ]);

  const liquidezMostrada = esCorteHistorico && dashboardV2
    ? dashboardV2.kpis.liquidezTotalPyg
    : (metricas?.liquidezPYG || 0);
  const deudaTcMostrada = esCorteHistorico && dashboardV2
    ? dashboardV2.kpis.deudaTotalTarjetasPyg
    : (metricas?.deudaTarjetasPYG || 0);
  const creditoDispMostrado = esCorteHistorico && dashboardV2
    ? (dashboardV2.kpis.limiteGlobalTarjetasPyg - dashboardV2.kpis.deudaTotalTarjetasPyg)
    : (metricas?.creditoDisponiblePYG || 0);
  const usoTcPct = dashboardV2?.kpis?.usoGlobalTcPct;

  // ===========================================================================
  // REGLA 9: AUTOMATIZACIÓN DE ADELANTO (Gs. 1.000.000) Y SALARIO (DÍAS 1 AL 5)
  // ===========================================================================
  const payrollSuggestion = getActivePayrollSuggestion();

  // Verificar si ya se acreditó este mes en todos los movimientos del mes actual
  const alreadyRegisteredThisMonth = todosMovimientos.some(
    (m) =>
      String(m.fecha || '').startsWith(hoyISO.substring(0, 7)) &&
      m.tipo === 'Ingreso' &&
      (m.subcategoria?.toLowerCase() === payrollSuggestion?.subcategoria.toLowerCase() ||
        (payrollSuggestion?.id === 'adelanto' &&
          (m.subcategoria?.toLowerCase().includes('adelanto') ||
            m.descripcion?.toLowerCase().includes('adelanto'))))
  );
  const isPayrollDone = payrollCredited || alreadyRegisteredThisMonth;

  const handleOneClickPayroll = async () => {
    if (!payrollSuggestion) return;
    // Elegir la primera cuenta bancaria en PYG (ej. Ueno Bank)
    const defaultBank =
      cuentas.find((c) => c.tipo === 'Banco' && c.moneda === 'PYG') || cuentas[0];

    if (!defaultBank) return;

    try {
      await registrarMovimiento({
        fecha: getTodayISODate(),
        tipo: 'Ingreso',
        idCuenta: defaultBank.id,
        categoriaMacro: payrollSuggestion.categoriaMacro,
        subcategoria: payrollSuggestion.subcategoria,
        moneda: 'PYG',
        monto: payrollSuggestion.defaultAmountPYG,
        montoPYG: payrollSuggestion.defaultAmountPYG,
        tasaCambio: 1,
        descripcion: payrollSuggestion.descripcion,
      });
      setPayrollCredited(true);
    } catch (err: any) {
      alert(`Error al acreditar: ${err.message}`);
    }
  };

  // ===========================================================================
  // REGLA 8: WIDGET DE PRÓXIMOS VENCIMIENTOS CRUZADO CON MOVIMIENTOS DEL MES
  // ===========================================================================
  const cuentasLiquidezList = useMemo(
    () => cuentas.filter((c) => isLiquidez(c.tipo)),
    [cuentas]
  );
  const cuentasTarjetasList = useMemo(
    () => cuentas.filter((c) => isTarjetaCredito(c.tipo)),
    [cuentas]
  );
  const cuentasPrestamosList = useMemo(
    () => cuentas.filter((c) => isPrestamo(c.tipo)),
    [cuentas]
  );

  const mesActualPrefix = hoyISO.substring(0, 7); // ej. "2026-11"
  const movimientosMesActual = useMemo(
    () => todosMovimientos.filter((m) => String(m.fecha || '').startsWith(mesActualPrefix)),
    [todosMovimientos, mesActualPrefix]
  );

  const obtenerPagoTarjetaMes = useCallback(
    (tc: typeof cuentasTarjetasList[0]) => {
      const nombreLower = (tc.nombre || '').toLowerCase();
      return movimientosMesActual.find((m) => {
        if (m.idCuenta === tc.id && m.tipo === 'Ingreso') {
          return true;
        }
        if (m.tipo === 'Gasto' && nombreLower) {
          const macro = (m.categoriaMacro || '').trim();
          const sub = (m.subcategoria || '').toLowerCase();
          const desc = (m.descripcion || '').toLowerCase();
          if (
            (macro === 'Transferencia Interna' && sub.includes(nombreLower)) ||
            (desc.includes('pago tc') && desc.includes(nombreLower))
          ) {
            return true;
          }
        }
        return false;
      });
    },
    [movimientosMesActual]
  );

  const tarjetasPendientes = useMemo(
    () =>
      cuentasTarjetasList.filter((c) => {
        const deuda = Math.abs(Math.min(0, c.saldo));
        if (deuda <= 0) return false;
        const pagoMes = obtenerPagoTarjetaMes(c);
        if (pagoMes) return false;
        return true;
      }),
    [cuentasTarjetasList, obtenerPagoTarjetaMes]
  );

  const pagosRealizadosEsteMes = useMemo(() => {
    const list: Array<{
      id: string;
      titulo: string;
      subtitulo: string;
      fecha: string;
      route: string;
    }> = [];

    cuentasTarjetasList.forEach((tc) => {
      const pagoMov = obtenerPagoTarjetaMes(tc);
      if (pagoMov) {
        list.push({
          id: `tc-paid-${tc.id}`,
          titulo: tc.nombre,
          subtitulo: `Abonado ${formatMoney(pagoMov.monto, pagoMov.moneda)} el ${formatDateDMY(pagoMov.fecha)}`,
          fecha: pagoMov.fecha,
          route: `/cuenta/${tc.id}`,
        });
      }
    });

    movimientosMesActual.forEach((m) => {
      if (m.tipo !== 'Gasto') return;
      const macroLower = (m.categoriaMacro || '').toLowerCase();
      const subLower = (m.subcategoria || '').toLowerCase();

      const esPagoCuota =
        ((macroLower.includes('préstamo') || macroLower.includes('prestamo')) &&
          (subLower.includes('cuota') || subLower.includes('pago'))) ||
        (macroLower.includes('fiat pulse') && subLower.includes('cuota'));

      if (esPagoCuota) {
        list.push({
          id: `loan-paid-${m.id}`,
          titulo: `${m.categoriaMacro} (${m.descripcion || m.subcategoria})`,
          subtitulo: `Abonado ${formatMoney(m.monto, m.moneda)} el ${formatDateDMY(m.fecha)}`,
          fecha: m.fecha,
          route: '/(tabs)/historial',
        });
      }
    });

    return list;
  }, [cuentasTarjetasList, obtenerPagoTarjetaMes, movimientosMesActual]);

  const proximasCuotasPrestamo = useMemo(
    () =>
      cuotasPendientes
        .filter((q) => {
          const entidadLower = (q.entidad || '').toLowerCase();
          const yaPagadoEnMovs = pagosRealizadosEsteMes.some((p) =>
            p.titulo.toLowerCase().includes(entidadLower)
          );
          if (yaPagadoEnMovs) return false;
          if (entidadLower.includes('juan hermano')) return false;
          return String(q.fechaVencimiento || '').startsWith(mesActualPrefix);
        })
        .slice(0, 2),
    [cuotasPendientes, pagosRealizadosEsteMes, mesActualPrefix]
  );

  const quickActions: ActionItem[] = useMemo(
    () => [
      {
        id: 'transferir',
        label: 'Transferir',
        lucideIcon: ArrowLeftRight,
        onPress: () => router.push('/(modals)/transferir'),
      },
      {
        id: 'simulador',
        label: 'Simulador',
        lucideIcon: Calculator,
        onPress: () => router.push('/v2/simulador'),
      },
      {
        id: 'cotizacion',
        label: `USD ${formatThousands(cotizacion)}`,
        lucideIcon: DollarSign,
        onPress: () => router.push('/(modals)/cotizacion'),
      },
      {
        id: 'presupuesto_v2',
        label: 'Presupuesto',
        lucideIcon: PieChart,
        onPress: () => router.push('/v2/presupuesto'),
      },
    ],
    [router, cotizacion]
  );

  // ===========================================================================
  // CARRUSEL DE ACCIONES RÁPIDAS (ATAJOS DE 1 O 2 CLICS)
  // ===========================================================================
  const smartShortcuts = [
    {
      id: 'simulador',
      title: 'Simulador Cuotas',
      subtitle: 'Compra o crédito',
      actionLabel: 'Simular',
      icon: Calculator,
      tone: 'cobalt' as const,
      onPress: () => router.push('/v2/simulador'),
    },
    {
      id: 'reintegro',
      title: 'Reintegro / Promo',
      subtitle: '10% a 30% cashback',
      actionLabel: 'Acreditar',
      icon: RotateCcw,
      tone: 'emerald' as const,
      onPress: () =>
        router.push({
          pathname: '/(modals)/accion-rapida',
          params: { modo: 'reintegro' },
        }),
    },
    {
      id: 'compartido',
      title: 'Gasto Compartido',
      subtitle: 'Cena amigos / Favor',
      actionLabel: 'Dividir',
      icon: Users,
      tone: 'emerald' as const,
      onPress: () =>
        router.push({
          pathname: '/(modals)/accion-rapida',
          params: { modo: 'compartido' },
        }),
    },
    ...(payrollSuggestion
      ? [
          {
            id: 'adelanto',
            title:
              payrollSuggestion.id === 'adelanto'
                ? 'Adelanto Quincenal'
                : 'Sueldo Mensual',
            subtitle: isPayrollDone
              ? 'Ya acreditado este mes'
              : formatMoney(payrollSuggestion.defaultAmountPYG, 'PYG'),
            actionLabel: isPayrollDone ? 'Acreditado' : '1-Clic Acreditar',
            icon: Banknote,
            tone: 'emerald' as const,
            onPress: isPayrollDone
              ? () => router.push('/(tabs)/historial')
              : handleOneClickPayroll,
          },
        ]
      : []),
    {
      id: 'pagar-tc',
      title: 'Pagar Tarjeta',
      subtitle:
        tarjetasPendientes.length > 0
          ? `Deuda: ${formatMoney(Math.abs(tarjetasPendientes[0].saldo), tarjetasPendientes[0].moneda)}`
          : 'Ciclo del mes al día',
      actionLabel: tarjetasPendientes.length > 0 ? 'Abonar TC' : 'Al día',
      icon: CreditCard,
      tone: tarjetasPendientes.length > 0 ? ('warning' as const) : ('emerald' as const),
      onPress: () =>
        router.push({
          pathname: '/(modals)/pagar-tarjeta',
          params: tarjetasPendientes[0] ? { tarjetaId: tarjetasPendientes[0].id } : {},
        }),
    },
    {
      id: 'cajero',
      title: 'Cajero ATM',
      subtitle: 'Banco → Efectivo',
      actionLabel: 'Extraer',
      icon: Wallet,
      tone: 'cobalt' as const,
      onPress: () =>
        router.push({
          pathname: '/(modals)/accion-rapida',
          params: { modo: 'cajero' },
        }),
    },
    {
      id: 'servicio',
      title: 'Servicios Fijos',
      subtitle: 'ANDE, Fibra, Celular',
      actionLabel: 'Pagar',
      icon: Zap,
      tone: 'cobalt' as const,
      onPress: () =>
        router.push({
          pathname: '/(modals)/accion-rapida',
          params: { modo: 'servicio' },
        }),
    },
  ];

  // Cuentas de liquidez para debitar pago de cuota de préstamo
  const cuentasLiquidezItems: PickerItem[] = useMemo(
    () =>
      cuentasLiquidezList.map((c) => ({
        id: c.id,
        title: c.nombre,
        subtitle: `${c.tipo} • Saldo: ${formatMoney(c.saldo, c.moneda)}`,
        lucideIcon: getAccountIcon(c.tipo),
      })),
    [cuentasLiquidezList]
  );

  const handleConfirmPayLoanInstallment = async (cuentaOrigenId: string) => {
    if (!cuotaToPay) return;
    const origen = cuentas.find((c) => c.id === cuentaOrigenId);
    const esUSD = origen?.moneda === 'USD' && cotizacion > 0;
    const montoCuota = esUSD
      ? Math.round((cuotaToPay.cuotaTotalPYG / cotizacion) * 100) / 100
      : cuotaToPay.cuotaTotalPYG;
    try {
      await pagarCuota({
        rowIndex: cuotaToPay.rowIndex,
        idCuentaOrigen: cuentaOrigenId,
        nombreCuentaOrigen: origen?.nombre,
        entidad: cuotaToPay.entidad,
        nroCuota: cuotaToPay.nroCuota,
        cuotaTotalPYG: montoCuota,
        moneda: origen?.moneda || 'PYG',
      });
      setCuotaToPay(null);
    } catch (err: any) {
      alert(`Error pagando cuota: ${err.message}`);
    }
  };

  return (
    <BaseContainerTemplate
      title="Efinance"
      balanceSubtitle={
        esCorteHistorico
          ? `LIQUIDEZ AL CORTE (${formatDateDMY(fechaCorte)})`
          : 'LIQUIDEZ GLOBAL (TOTAL CASH)'
      }
      balanceAmount={liquidezMostrada}
      balanceCurrency="PYG"
      onPressHeroPrimary={() => router.push('/desglose/liquidez')}
      heroSecondaryLeftLabel="Crédito Disponible"
      heroSecondaryLeftValue={creditoDispMostrado}
      onPressHeroSecondaryLeft={() => router.push('/desglose/creditoDisponible')}
      heroSecondaryRightLabel={
        usoTcPct !== undefined ? `Deuda TC (${usoTcPct.toFixed(1)}%)` : 'Deuda Tarjetas'
      }
      heroSecondaryRightValue={deudaTcMostrada}
      onPressHeroSecondaryRight={() => router.push('/desglose/deudaTarjetas')}
      showPrivacyToggle
      actions={quickActions}
      isLoadingHero={loadingMetricas || isRefetching || (esCorteHistorico && !dashboardV2)}
      isRefreshing={isRefetching}
      onRefresh={handleRefresh}
    >
      {/* SECCIÓN DEDICADA: CARRUSEL DE ACCIONES RÁPIDAS (1 O 2 CLICS) — BIEN ARRIBA */}
      <View style={{ marginBottom: 16 }}>
        <SectionHeader
          title="ACCIONES RÁPIDAS (1-2 CLICS)"
          actionText="Deslizá →"
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.shortcutsCarousel}
        >
          {smartShortcuts.map((item) => (
            <TouchableOpacity
              key={item.id}
              activeOpacity={0.8}
              onPress={item.onPress}
              style={[
                styles.shortcutCard,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor:
                    item.tone === 'emerald'
                      ? theme.colors.emerald
                      : item.tone === 'warning'
                      ? theme.colors.warning
                      : theme.colors.line,
                },
              ]}
            >
              <View style={styles.shortcutTopRow}>
                <IconBadge icon={item.icon} tone={item.tone} boxSize={34} size={17} />
                <View
                  style={[
                    styles.shortcutPill,
                    {
                      backgroundColor:
                        item.tone === 'emerald'
                          ? theme.colors.emeraldSoft
                          : item.tone === 'warning'
                          ? theme.colors.warningSoft
                          : theme.colors.surfaceSubtle,
                    },
                  ]}
                >
                  <BankingText
                    variant="captionMedium"
                    tone={
                      item.tone === 'emerald'
                        ? 'emerald'
                        : item.tone === 'warning'
                        ? 'warning'
                        : 'cobalt'
                    }
                  >
                    {item.actionLabel}
                  </BankingText>
                </View>
              </View>

              <BankingText
                variant="bodySemibold"
                tone="ink"
                numberOfLines={1}
                style={{ marginTop: 10 }}
              >
                {item.title}
              </BankingText>
              <BankingText
                variant="caption"
                tone="soft"
                numberOfLines={1}
                style={{ marginTop: 2 }}
              >
                {item.subtitle}
              </BankingText>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Selector de Corte Histórico ("Disponible a la Fecha") con estilo oficial */}
      <Card variant="surface" style={{ padding: 12, marginBottom: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <IconBadge icon={Calendar} tone="cobalt" boxSize={26} size={13} style={{ marginRight: 7 }} />
            <BankingText variant="label" tone="muted">
              DISPONIBLE A LA FECHA (CORTE)
            </BankingText>
          </View>
          {Platform.OS === 'web' && (
            <input
              type="date"
              value={fechaCorte}
              onChange={(e: any) => {
                if (e.target.value) setFechaCorte(e.target.value);
              }}
              style={{
                backgroundColor: theme.colors.surfaceSubtle,
                color: theme.colors.navy,
                border: `1px solid ${theme.colors.line}`,
                borderRadius: 8,
                padding: '3px 8px',
                fontSize: 12,
                fontWeight: '700',
              }}
            />
          )}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexDirection: 'row', gap: 8 }}>
          {[
            { label: 'Hoy', date: hoyISO },
            { label: 'Quincena (15)', date: getQuincenaISO() },
            { label: 'Cierre Mes Ant.', date: getCierreMesAnteriorISO() },
          ].map((chip) => {
            const active = fechaCorte === chip.date;
            return (
              <TouchableOpacity
                key={chip.label}
                activeOpacity={0.8}
                onPress={() => setFechaCorte(chip.date)}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                  borderRadius: 999,
                  backgroundColor: active ? theme.colors.navy : theme.colors.surfaceSubtle,
                  borderWidth: 1,
                  borderColor: active ? theme.colors.navy : theme.colors.line,
                }}
              >
                <BankingText
                  variant="captionMedium"
                  style={{ color: active ? '#FFFFFF' : theme.colors.ink, fontWeight: active ? '700' : '600' }}
                >
                  {chip.label}
                </BankingText>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </Card>

      {/* Los 4 Pilares Patrimoniales de Google Sheets (Clickeables para desglosar) */}
      {loadingMetricas || isRefetching ? (
        <SkeletonPillarsGrid />
      ) : (
      <View style={styles.pillarsGrid}>
        <TouchableOpacity
          activeOpacity={0.8}
          style={[styles.pillarCard, { width: pillarCardWidth, backgroundColor: theme.colors.surface, borderColor: theme.colors.line }]}
          onPress={() => router.push('/desglose/liquidez')}
        >
          <View style={styles.pillarTop}>
            <IconBadge icon={Wallet} tone="emerald" boxSize={28} size={14} />
            <BankingText variant="label" tone="muted" style={{ marginLeft: 6 }}>
              TOTAL CASH
            </BankingText>
          </View>
          <Money
            value={liquidezMostrada}
            currency="PYG"
            variant="amountKPI"
            tone="emerald"
            style={{ marginTop: 8 }}
          />
          <BankingText variant="caption" tone="muted" style={{ marginTop: 2 }}>
            Bancos + Efectivo
          </BankingText>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          style={[styles.pillarCard, { width: pillarCardWidth, backgroundColor: theme.colors.surface, borderColor: theme.colors.line }]}
          onPress={() => router.push('/desglose/deudaTarjetas')}
        >
          <View style={styles.pillarTop}>
            <IconBadge icon={CreditCard} tone="danger" boxSize={28} size={14} />
            <BankingText variant="label" tone="muted" style={{ marginLeft: 6 }}>
              TARJETAS
            </BankingText>
          </View>
          <Money
            value={deudaTcMostrada}
            currency="PYG"
            variant="amountKPI"
            tone="danger"
            style={{ marginTop: 8 }}
          />
          <BankingText variant="caption" tone="muted" style={{ marginTop: 2 }}>
            {usoTcPct !== undefined ? `Deuda (${usoTcPct.toFixed(1)}% uso)` : 'Deuda actual'}
          </BankingText>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          style={[styles.pillarCard, { width: pillarCardWidth, backgroundColor: theme.colors.surface, borderColor: theme.colors.line }]}
          onPress={() => router.push('/desglose/creditoDisponible')}
        >
          <View style={styles.pillarTop}>
            <IconBadge icon={ShieldCheck} tone="cobalt" boxSize={28} size={14} />
            <BankingText variant="label" tone="muted" style={{ marginLeft: 6 }}>
              DISPONIBLE
            </BankingText>
          </View>
          <Money
            value={creditoDispMostrado}
            currency="PYG"
            variant="amountKPI"
            tone="ink"
            style={{ marginTop: 8 }}
          />
          <BankingText variant="caption" tone="muted" style={{ marginTop: 2 }}>
            Línea libre TC
          </BankingText>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          style={[styles.pillarCard, { width: pillarCardWidth, backgroundColor: theme.colors.surface, borderColor: theme.colors.line }]}
          onPress={() => router.push('/desglose/deudaPrestamos')}
        >
          <View style={styles.pillarTop}>
            <IconBadge icon={HandCoins} tone="warning" boxSize={28} size={14} />
            <BankingText variant="label" tone="muted" style={{ marginLeft: 6 }}>
              PRÉSTAMOS
            </BankingText>
          </View>
          <Money
            value={metricas?.deudaPrestamosPYG || 0}
            currency="PYG"
            variant="amountKPI"
            tone="ink"
            style={{ marginTop: 8 }}
          />
          <BankingText variant="caption" tone="muted" style={{ marginTop: 2 }}>
            Total pasivos
          </BankingText>
        </TouchableOpacity>
      </View>
      )}

      {/* BILLETERA: CUENTAS, TARJETAS Y ENTIDADES CON [ÍCONO + TEXTO + CONTADOR] */}
      <View style={{ marginBottom: 18 }}>
        <SectionHeader
          title="MI BILLETERA & ENTIDADES"
          actionText={walletTab === 'bancos' ? 'Tocá para expandir' : 'Tocá para girar tarjeta'}
        />
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
          {(
            [
              { key: 'cuentas' as const, label: `Cuentas (${cuentasLiquidezList.length})`, icon: Wallet },
              { key: 'tarjetas' as const, label: `Tarjetas (${cuentasTarjetasList.length})`, icon: CreditCard },
              {
                key: 'bancos' as const,
                label: `Entidades (${dashboardV2?.entidades?.length || Object.keys(cuentas.reduce((a: any, c) => ({ ...a, [c.banco || c.tipo]: 1 }), {})).length})`,
                icon: Building2,
              },
            ]
          ).map((tab) => {
            const active = walletTab === tab.key;
            const TabIcon = tab.icon;
            return (
              <TouchableOpacity
                key={tab.key}
                activeOpacity={0.8}
                onPress={() => setWalletTab(tab.key)}
                style={{
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingHorizontal: 10,
                  paddingVertical: 8,
                  borderRadius: 999,
                  backgroundColor: active ? theme.colors.navy : theme.colors.surface,
                  borderWidth: 1,
                  borderColor: active ? theme.colors.navy : theme.colors.line,
                }}
              >
                <TabIcon
                  size={14}
                  color={active ? '#FFFFFF' : theme.colors.navy}
                  strokeWidth={2.2}
                  style={{ marginRight: 6 }}
                />
                <BankingText
                  variant="captionMedium"
                  numberOfLines={1}
                  style={{ color: active ? '#FFFFFF' : theme.colors.ink, fontWeight: '700' }}
                >
                  {tab.label}
                </BankingText>
              </TouchableOpacity>
            );
          })}
        </View>

        {walletTab === 'cuentas' && (
          loadingCuentas || isRefetching ? (
            <SkeletonWalletCards count={2} />
          ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {cuentasLiquidezList.map((c) => (
              <FlipCard
                key={c.id}
                tipo="Cuenta"
                nombre={c.nombre}
                banco={c.banco || c.tipo}
                moneda={c.moneda}
                saldoText={formatMoney(c.saldo, c.moneda)}
                subtitulo={c.banco ? `${c.tipo} • ${c.banco}` : c.tipo}
                extraDorso={
                  c.saldoMinimo && c.saldoMinimo > 0
                    ? `Saldo mínimo: ${formatMoney(c.saldoMinimo, c.moneda)}`
                    : `Entidad: ${c.banco || c.tipo}\nTocá para girar`
                }
                cardPin={getCardPin(c.id)}
                onPressDetail={() => router.push(`/cuenta/${c.id}` as any)}
              />
            ))}
          </ScrollView>
          )
        )}

        {walletTab === 'tarjetas' && (
          loadingCuentas || isRefetching ? (
            <SkeletonWalletCards count={2} />
          ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {cuentasTarjetasList.map((c) => {
              const deuda = Math.abs(Math.min(0, c.saldo));
              const lim = c.limiteCredito || 0;
              const disp = c.creditoDisponible !== undefined ? c.creditoDisponible : Math.max(0, lim - deuda);
              const pctUso = lim > 0 ? Math.round((deuda / lim) * 100) : null;
              return (
                <FlipCard
                  key={c.id}
                  tipo="Tarjeta"
                  nombre={c.nombre}
                  banco={c.banco || 'TARJETA CRÉDITO'}
                  moneda={c.moneda}
                  saldoText={formatMoney(lim > 0 ? disp : deuda, c.moneda)}
                  usoPct={pctUso}
                  subtitulo={
                    lim > 0
                      ? `Límite: ${formatMoney(lim, c.moneda)}`
                      : c.estado || 'Tarjeta de Crédito'
                  }
                  deudaDorsoText={`Deuda: ${formatMoney(deuda, c.moneda)}`}
                  extraDorso={
                    c.diaVencimiento
                      ? `Cierra día ${c.diaCierre || '-'} • Vence día ${c.diaVencimiento}`
                      : c.fechaVencimiento
                      ? `Vence: ${c.fechaVencimiento}`
                      : 'Tocá Detalle para ver extracto'
                  }
                  cardPin={getCardPin(c.id)}
                  onPressDetail={() => router.push(`/cuenta/${c.id}` as any)}
                />
              );
            })}
          </ScrollView>
          )
        )}

        {walletTab === 'bancos' && (
          loadingCuentas || isRefetching ? (
            <Card variant="surface">
              <SkeletonList rows={3} />
            </Card>
          ) : (
          <View style={{ gap: 10 }}>
            {(dashboardV2?.entidades && dashboardV2.entidades.length > 0) ? (
              dashboardV2.entidades.map((ent) => {
                const isExpanded = expandedEntidadId === ent.idEntidad;
                const totalLiquidezEnt = ent.productos
                  .filter((p) => p.tipoProducto !== 'Tarjeta Crédito')
                  .reduce((acc, p) => acc + (p.saldoPyg ?? p.saldoOriginal ?? 0), 0);
                const totalDeudaTcEnt = ent.productos
                  .filter((p) => p.tipoProducto === 'Tarjeta Crédito')
                  .reduce((acc, p) => acc + (p.deudaActualPyg || 0), 0);

                return (
                  <Card
                    key={ent.idEntidad}
                    variant="surface"
                    style={{
                      padding: 14,
                      borderWidth: isExpanded ? 1.5 : 1,
                      borderColor: isExpanded ? theme.colors.navy : theme.colors.line,
                    }}
                  >
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() =>
                        setExpandedEntidadId(isExpanded ? null : ent.idEntidad)
                      }
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 }}>
                        <IconBadge
                          icon={Building2}
                          tone={isExpanded ? 'cobalt' : 'emerald'}
                          boxSize={38}
                          size={18}
                          style={{ marginRight: 10 }}
                        />
                        <View style={{ flex: 1 }}>
                          <BankingText variant="bodySemibold" tone="ink" numberOfLines={1}>
                            {ent.nombre}
                          </BankingText>
                          <BankingText variant="caption" tone="soft">
                            {ent.tipo} • {ent.productos.length}{' '}
                            {ent.productos.length === 1 ? 'producto' : 'productos'}
                          </BankingText>
                        </View>
                      </View>

                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        <View style={{ alignItems: 'flex-end' }}>
                          {totalLiquidezEnt > 0 || totalDeudaTcEnt === 0 ? (
                            <Money
                              value={totalLiquidezEnt}
                              currency="PYG"
                              variant="bodySemibold"
                              tone="emerald"
                            />
                          ) : null}
                          {totalDeudaTcEnt > 0 && (
                            <BankingText variant="captionMedium" tone="danger">
                              TC: {formatMoney(totalDeudaTcEnt, 'PYG')}
                            </BankingText>
                          )}
                        </View>
                        {isExpanded ? (
                          <ChevronUp size={18} color={theme.colors.navy} />
                        ) : (
                          <ChevronDown size={18} color={theme.colors.inkMuted} />
                        )}
                      </View>
                    </TouchableOpacity>

                    {isExpanded && (
                      <View
                        style={{
                          marginTop: 12,
                          paddingTop: 10,
                          borderTopWidth: 1,
                          borderTopColor: theme.colors.line,
                        }}
                      >
                        {ent.productos.length === 0 ? (
                          <BankingText variant="caption" tone="muted" style={{ paddingVertical: 4 }}>
                            Sin productos activos en esta entidad
                          </BankingText>
                        ) : (
                          ent.productos.map((prod, idx) => {
                            const isTC = prod.tipoProducto === 'Tarjeta Crédito';
                            const limite = prod.limiteCreditoPyg || 0;
                            const deuda = prod.deudaActualPyg || 0;
                            const disp = prod.disponiblePyg ?? Math.max(0, limite - deuda);
                            const pct =
                              prod.porcentajeUso ??
                              (limite > 0 ? Math.min(100, Math.max(0, (deuda / limite) * 100)) : 0);
                            const barColor =
                              pct > 70
                                ? theme.colors.danger
                                : pct >= 40
                                ? theme.colors.warning
                                : theme.colors.emerald;

                            return (
                              <TouchableOpacity
                                key={prod.idCuenta}
                                activeOpacity={0.75}
                                onPress={() => router.push(`/cuenta/${prod.idCuenta}` as any)}
                                style={{
                                  paddingVertical: 9,
                                  borderBottomWidth: idx < ent.productos.length - 1 ? 1 : 0,
                                  borderBottomColor: theme.colors.line,
                                }}
                              >
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                  <BankingText variant="captionMedium" tone="ink" style={{ flex: 1 }}>
                                    {prod.nombreProducto} ({prod.moneda})
                                  </BankingText>
                                  {isTC ? (
                                    <Money
                                      value={deuda}
                                      currency="PYG"
                                      variant="captionMedium"
                                      tone={deuda > 0 ? 'danger' : 'emerald'}
                                    />
                                  ) : prod.moneda === 'USD' ? (
                                    <View style={{ alignItems: 'flex-end' }}>
                                      <Money value={prod.saldoOriginal || 0} currency="USD" variant="captionMedium" tone="emerald" />
                                      <BankingText variant="caption" tone="soft" style={{ fontSize: 10 }}>
                                        ≈ {formatMoney(prod.saldoPyg || 0, 'PYG')}
                                      </BankingText>
                                    </View>
                                  ) : (
                                    <Money
                                      value={prod.saldoPyg ?? prod.saldoOriginal ?? 0}
                                      currency="PYG"
                                      variant="captionMedium"
                                      tone="emerald"
                                    />
                                  )}
                                </View>

                                {isTC && (
                                  <>
                                    <View
                                      style={[
                                        styles.progressBarBg,
                                        { backgroundColor: theme.colors.surfaceSubtle, marginVertical: 5 },
                                      ]}
                                    >
                                      <View
                                        style={[
                                          styles.progressBarFill,
                                          { width: `${Math.min(100, Math.max(0, pct))}%`, backgroundColor: barColor },
                                        ]}
                                      />
                                    </View>
                                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                                      <BankingText variant="caption" tone="soft">
                                        Disp: {formatMoney(disp, 'PYG')}
                                      </BankingText>
                                      <BankingText variant="captionMedium" style={{ color: barColor, fontSize: 11 }}>
                                        {pct.toFixed(1)}% uso
                                      </BankingText>
                                    </View>
                                  </>
                                )}
                              </TouchableOpacity>
                            );
                          })
                        )}
                      </View>
                    )}
                  </Card>
                );
              })
            ) : (
              Object.entries(
                cuentas.reduce((acc: Record<string, typeof cuentas>, c) => {
                  const b = c.banco || c.tipo || 'Otros';
                  if (!acc[b]) acc[b] = [];
                  acc[b].push(c);
                  return acc;
                }, {})
              ).map(([bancoName, items]) => {
                const isExpanded = expandedEntidadId === bancoName;
                return (
                  <Card key={bancoName} variant="surface" style={{ padding: 14 }}>
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => setExpandedEntidadId(isExpanded ? null : bancoName)}
                      style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
                    >
                      <BankingText variant="bodySemibold" tone="ink">
                        {bancoName} ({items.length})
                      </BankingText>
                      {isExpanded ? (
                        <ChevronUp size={18} color={theme.colors.navy} />
                      ) : (
                        <ChevronDown size={18} color={theme.colors.inkMuted} />
                      )}
                    </TouchableOpacity>
                    {isExpanded &&
                      items.map((item) => (
                        <TouchableOpacity
                          key={item.id}
                          onPress={() => router.push(`/cuenta/${item.id}` as any)}
                          style={{
                            flexDirection: 'row',
                            justifyContent: 'space-between',
                            paddingVertical: 8,
                            marginTop: 6,
                            borderTopWidth: 1,
                            borderTopColor: theme.colors.line,
                          }}
                        >
                          <BankingText variant="caption" tone="soft" style={{ flex: 1 }}>
                            {item.nombre} ({item.tipo})
                          </BankingText>
                          <Money value={item.saldo} currency={item.moneda} variant="captionMedium" />
                        </TouchableOpacity>
                      ))}
                  </Card>
                );
              })
            )}
          </View>
          )
        )}
      </View>

      {/* SECCIÓN DEDICADA: TARJETAS DE CONTROL */}
      {/* Widget: Próximos Vencimientos y Cuotas (Sincronizado con Movimientos del Mes) */}
      {(tarjetasPendientes.length > 0 ||
        proximasCuotasPrestamo.length > 0 ||
        pagosRealizadosEsteMes.length > 0) && (
        <View style={{ marginBottom: 16 }}>
          <SectionHeader
            title="PRÓXIMOS VENCIMIENTOS & CUOTAS"
            actionText={
              tarjetasPendientes.length + proximasCuotasPrestamo.length > 0
                ? `${tarjetasPendientes.length + proximasCuotasPrestamo.length} pendientes`
                : '¡Todo al día este mes!'
            }
          />
          <Card variant="surface">
            {/* 1. Tarjetas con pago pendiente este mes */}
            {tarjetasPendientes.map((tc, idx) => {
              const hoy = new Date().getDate();
              const vto = tc.diaVencimiento || 25;
              const diasFaltantes = vto - hoy;
              return (
                <View
                  key={tc.id}
                  style={[
                    styles.vencimientoRow,
                    (idx < tarjetasPendientes.length - 1 ||
                      proximasCuotasPrestamo.length > 0 ||
                      pagosRealizadosEsteMes.length > 0) && {
                      borderBottomWidth: 1,
                      borderBottomColor: theme.colors.line,
                    },
                  ]}
                >
                  <TouchableOpacity
                    style={styles.vencimientoLeft}
                    onPress={() => router.push(`/cuenta/${tc.id}`)}
                  >
                    <IconBadge
                      icon={CreditCard}
                      tone={diasFaltantes <= 3 ? 'warning' : 'cobalt'}
                      style={{ marginRight: 12 }}
                    />
                    <View style={{ flex: 1 }}>
                      <BankingText variant="bodySemibold" tone="ink">
                        {tc.nombre}{' '}
                        {diasFaltantes >= 0 && diasFaltantes <= 7
                          ? `(Vence en ${diasFaltantes} días)`
                          : `(Vto: Día ${vto})`}
                      </BankingText>
                      <BankingText variant="caption" tone="soft">
                        Deuda: {formatMoney(Math.abs(tc.saldo), tc.moneda)} • Mínimo:{' '}
                        {formatMoney(tc.pagoMinimo || 0, tc.moneda)}
                      </BankingText>
                    </View>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() =>
                      router.push({
                        pathname: '/(modals)/pagar-tarjeta',
                        params: { tarjetaId: tc.id },
                      })
                    }
                    style={[styles.payMiniBtn, { backgroundColor: theme.colors.navy }]}
                  >
                    <BankingText variant="captionMedium" style={{ color: '#FFFFFF' }}>
                      Pagar
                    </BankingText>
                  </TouchableOpacity>
                </View>
              );
            })}

            {/* 2. Cuotas de Préstamos Pendientes de este mes */}
            {proximasCuotasPrestamo.map((cuota, idx) => (
              <View
                key={`${cuota.idPrestamo}_${cuota.nroCuota}`}
                style={[
                  styles.vencimientoRow,
                  (idx < proximasCuotasPrestamo.length - 1 ||
                    pagosRealizadosEsteMes.length > 0) && {
                    borderBottomWidth: 1,
                    borderBottomColor: theme.colors.line,
                  },
                ]}
              >
                <TouchableOpacity
                  style={styles.vencimientoLeft}
                  onPress={() => router.push(`/prestamo/${cuota.idPrestamo || cuota.entidad}`)}
                >
                  <IconBadge icon={HandCoins} tone="cobalt" style={{ marginRight: 12 }} />
                  <View style={{ flex: 1 }}>
                    <BankingText variant="bodySemibold" tone="ink">
                      {cuota.entidad} (Cuota {cuota.nroCuota})
                    </BankingText>
                    <BankingText variant="caption" tone="soft">
                      {formatMoney(cuota.cuotaTotalPYG, 'PYG')} • Vence: {formatDateDMY(cuota.fechaVencimiento)}
                    </BankingText>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  disabled={isPayingCuota}
                  onPress={() => setCuotaToPay(cuota)}
                  style={[styles.payMiniBtn, { backgroundColor: theme.colors.navy }]}
                >
                  <BankingText variant="captionMedium" style={{ color: '#FFFFFF' }}>
                    Pagar
                  </BankingText>
                </TouchableOpacity>
              </View>
            ))}

            {/* 3. Tarjetas y Cuotas YA PAGADAS este mes según Movimientos */}
            {pagosRealizadosEsteMes.map((item, idx) => (
              <View
                key={item.id}
                style={[
                  styles.vencimientoRow,
                  idx < pagosRealizadosEsteMes.length - 1 && {
                    borderBottomWidth: 1,
                    borderBottomColor: theme.colors.line,
                  },
                ]}
              >
                <TouchableOpacity
                  style={styles.vencimientoLeft}
                  onPress={() => router.push(item.route as any)}
                >
                  <IconBadge icon={CheckCircle2} tone="emerald" style={{ marginRight: 12 }} />
                  <View style={{ flex: 1 }}>
                    <BankingText variant="bodySemibold" tone="ink" numberOfLines={1}>
                      {item.titulo}
                    </BankingText>
                    <BankingText variant="caption" tone="soft" numberOfLines={1}>
                      {item.subtitulo}
                    </BankingText>
                  </View>
                </TouchableOpacity>

                <View
                  style={[
                    styles.payMiniBtn,
                    {
                      backgroundColor: theme.colors.emeraldSoft,
                      borderWidth: 1,
                      borderColor: theme.colors.emerald,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 4,
                    },
                  ]}
                >
                  <Check size={13} color={theme.colors.emerald} />
                  <BankingText variant="captionMedium" tone="emerald" style={{ fontWeight: '700' }}>
                    Pagado
                  </BankingText>
                </View>
              </View>
            ))}
          </Card>
        </View>
      )}

      {/* Flujo del Mes con Retornos separados de Ingresos Laborales */}
      <Card variant="surface" style={styles.flowCard}>
        <SectionHeader title="FLUJO DEL MES (CALENDARIO)" />
        {loadingMetricas || isRefetching ? (
          <View style={{ paddingTop: 10 }}>
            <View style={styles.flowRow}>
              <View style={styles.flowCol}>
                <Skeleton width={52} height={11} borderRadius={5} />
                <Skeleton width={84} height={16} borderRadius={6} style={{ marginTop: 6 }} />
              </View>
              <View style={[styles.flowDivider, { backgroundColor: theme.colors.line }]} />
              <View style={styles.flowCol}>
                <Skeleton width={52} height={11} borderRadius={5} />
                <Skeleton width={84} height={16} borderRadius={6} style={{ marginTop: 6 }} />
              </View>
              <View style={[styles.flowDivider, { backgroundColor: theme.colors.line }]} />
              <View style={styles.flowCol}>
                <Skeleton width={52} height={11} borderRadius={5} />
                <Skeleton width={84} height={16} borderRadius={6} style={{ marginTop: 6 }} />
              </View>
            </View>
            <View style={[styles.flowBalanceFooter, { borderTopColor: theme.colors.line }]}>
              <Skeleton width={170} height={12} borderRadius={5} />
              <Skeleton width={95} height={16} borderRadius={6} />
            </View>
          </View>
        ) : (
          <>
            <View style={styles.flowRow}>
              <TouchableOpacity
                style={styles.flowCol}
                activeOpacity={0.75}
                onPress={() => router.push('/desglose/ingresos')}
              >
                <BankingText variant="caption" tone="soft">
                  Ingresos
                </BankingText>
                <Money
                  value={metricas?.ingresosMesPYG || 0}
                  currency="PYG"
                  variant="bodySemibold"
                  tone="emerald"
                />
              </TouchableOpacity>
              <View style={[styles.flowDivider, { backgroundColor: theme.colors.line }]} />
              <TouchableOpacity
                style={styles.flowCol}
                activeOpacity={0.75}
                onPress={() => router.push('/desglose/gastos')}
              >
                <BankingText variant="caption" tone="soft">
                  Gastos
                </BankingText>
                <Money
                  value={metricas?.gastosMesPYG || 0}
                  currency="PYG"
                  variant="bodySemibold"
                  tone="danger"
                />
              </TouchableOpacity>
              <View style={[styles.flowDivider, { backgroundColor: theme.colors.line }]} />
              <TouchableOpacity
                style={styles.flowCol}
                activeOpacity={0.75}
                onPress={() => router.push('/desglose/retornos')}
              >
                <BankingText variant="caption" tone="soft">
                  Retornos
                </BankingText>
                <Money
                  value={metricas?.retornosMesPYG || 0}
                  currency="PYG"
                  variant="bodySemibold"
                  tone="emerald"
                />
              </TouchableOpacity>
            </View>
            <View style={[styles.flowBalanceFooter, { borderTopColor: theme.colors.line }]}>
              <BankingText variant="captionMedium" tone="soft" style={{ flex: 1, marginRight: 8 }}>
                Balance Neto del Mes:
              </BankingText>
              <Money
                value={metricas?.balanceMesPYG || 0}
                currency="PYG"
                variant="bodySemibold"
                tone={(metricas?.balanceMesPYG || 0) >= 0 ? 'emerald' : 'danger'}
              />
            </View>
          </>
        )}
      </Card>

      {/* SECCIÓN: PRÉSTAMOS Y DEUDAS A PLAZO */}
      {cuentasPrestamosList.length > 0 && (
        <View style={{ marginTop: 22 }}>
          <SectionHeader
            title="PRÉSTAMOS & DEUDAS"
            actionText={`${cuotasPendientes.length} cuotas pend.`}
            onActionPress={() => router.push('/desglose/deudaPrestamos')}
          />
          <Card variant="surface">
            {cuentasPrestamosList.map((pr, idx) => {
              const deudaTotalPrestamo = Math.abs(pr.saldo);
              const proxCuota = cuotasPendientes.find(
                (q) => q.idPrestamo === pr.id || q.entidad === pr.nombre
              );
              return (
                <ListRow
                  key={pr.id}
                  lucideIcon={HandCoins}
                  iconTone="warning"
                  title={pr.nombre}
                  subtitle={
                    proxCuota
                      ? `Próx. Cuota ${proxCuota.nroCuota}: ${formatMoney(proxCuota.cuotaTotalPYG, 'PYG')} (Vto: ${formatDateDMY(proxCuota.fechaVencimiento)})`
                      : 'Pasivo a plazo • Tocá para ver plan de cuotas'
                  }
                  rightAmount={deudaTotalPrestamo}
                  currency={pr.moneda}
                  rightSubtext="Saldo deudor"
                  showChevron
                  showDivider={idx < cuentasPrestamosList.length - 1}
                  onPress={() => router.push(`/prestamo/${pr.id}`)}
                />
              );
            })}
          </Card>
        </View>
      )}

      {/* Presupuestos Mensuales Ordenados con Macro, Subcategoría y Montos Reales */}
      {(loadingPresupuestos || presupuestos.length > 0) && (
        <View style={{ marginTop: 22 }}>
          <SectionHeader
            title="PRESUPUESTOS DEL MES"
            actionText="Ver todos"
            onActionPress={() => router.push('/(tabs)/resumen')}
          />
          <Card variant="surface">
            {loadingPresupuestos || isRefetching ? (
              <SkeletonProgressList rows={3} />
            ) : (
            presupuestos.slice(0, 4).map((p, idx) => {
              const macroName = p.categoriaMacro || p.macro || 'Categoría';
              const subName =
                p.subcategoria && p.subcategoria !== 'TODAS' && p.subcategoria.toLowerCase() !== macroName.toLowerCase()
                  ? p.subcategoria
                  : null;
              const primaryLabel = subName || macroName;
              const CatIcon = getCategoryIcon(macroName, p.subcategoria);
              const restante = (p.limite || 0) - (p.gastado || 0);
              const isExcedido = restante < 0;

              return (
                <TouchableOpacity
                  key={idx}
                  activeOpacity={0.75}
                  onPress={() =>
                    router.push({
                      pathname: `/presupuesto/${encodeURIComponent(macroName)}`,
                      params: subName ? { sub: subName } : {},
                    })
                  }
                  style={[
                    styles.presupuestoItem,
                    idx < Math.min(presupuestos.length, 4) - 1 && {
                      borderBottomWidth: 1,
                      borderBottomColor: theme.colors.line,
                    },
                  ]}
                >
                  <View style={styles.presupuestoHeader}>
                    <View style={[styles.presupuestoLeft, { flex: 1, marginRight: 8 }]}>
                      <IconBadge
                        icon={CatIcon}
                        tone={isExcedido ? 'danger' : p.estado === 'alerta' ? 'warning' : 'cobalt'}
                        boxSize={34}
                        size={16}
                        style={{ marginRight: 10 }}
                      />
                      <View style={{ flex: 1 }}>
                        <BankingText variant="bodySemibold" tone="ink" numberOfLines={1}>
                          {primaryLabel}
                        </BankingText>
                        <BankingText variant="caption" tone="muted" numberOfLines={1}>
                          {subName ? macroName : 'Presupuesto'} ({Math.round(p.porcentaje || 0)}%)
                        </BankingText>
                      </View>
                    </View>

                    <View style={{ alignItems: 'flex-end', flexShrink: 0 }}>
                      <Money
                        value={p.gastado}
                        currency="PYG"
                        variant="amountList"
                        tone={isExcedido ? 'danger' : 'ink'}
                      />
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <BankingText
                          variant="caption"
                          tone={isExcedido ? 'danger' : p.estado === 'alerta' ? 'warning' : 'emerald'}
                        >
                          {isExcedido ? 'Te pasaste ' : 'Quedan '}
                        </BankingText>
                        <Money
                          value={Math.abs(restante)}
                          currency="PYG"
                          variant="caption"
                          tone={isExcedido ? 'danger' : p.estado === 'alerta' ? 'warning' : 'emerald'}
                        />
                      </View>
                    </View>
                  </View>

                  <View style={[styles.progressBarBg, { backgroundColor: theme.colors.surfaceSubtle }]}>
                    <View
                      style={[
                        styles.progressBarFill,
                        {
                          width: `${Math.min(p.porcentaje || 0, 100)}%`,
                          backgroundColor: isExcedido
                            ? theme.colors.danger
                            : p.estado === 'alerta'
                            ? theme.colors.warning
                            : theme.colors.navy,
                        },
                      ]}
                    />
                  </View>
                </TouchableOpacity>
              );
            })
            )}
          </Card>
        </View>
      )}

      {/* Movimientos Recientes con Ícono Lucide + Título y Fecha DD-MM-AAAA */}
      <View style={{ marginTop: 22, marginBottom: 20 }}>
        <SectionHeader
          title="ÚLTIMOS MOVIMIENTOS"
          actionText="Ver historial"
          onActionPress={() => router.push('/(tabs)/historial')}
        />
        <Card variant="surface">
          {loadingMovimientos || isRefetching ? (
            <SkeletonList rows={5} />
          ) : movimientos.length === 0 ? (
            <EmptyState title="No hay movimientos recientes" />
          ) : (
            movimientos.map((m, idx) => (
              <ListRow
                key={m.id || idx}
                lucideIcon={getCategoryIcon(m.categoriaMacro, m.subcategoria)}
                title={m.descripcion || m.subcategoria || m.categoriaMacro}
                subtitle={`${m.categoriaMacro}${m.subcategoria ? ` → ${m.subcategoria}` : ''} • ${formatDateDMY(m.fecha)}`}
                rightAmount={m.monto}
                currency={m.moneda}
                type={m.tipo}
                showDivider={idx < movimientos.length - 1}
                onPress={() => router.push({ pathname: '/(modals)/editar-movimiento', params: { ...m } })}
              />
            ))
          )}
        </Card>
      </View>

      {/* Selector de cuenta bancaria para debitar la cuota del préstamo */}
      <BottomSheetPicker
        visible={!!cuotaToPay}
        onClose={() => setCuotaToPay(null)}
        title={
          cuotaToPay
            ? `Pagar Cuota ${cuotaToPay.nroCuota} (${formatMoney(cuotaToPay.cuotaTotalPYG, 'PYG')})`
            : 'Elegir Cuenta de Débito'
        }
        items={cuentasLiquidezItems}
        onSelect={(item) => handleConfirmPayLoanInstallment(item.id)}
      />
    </BaseContainerTemplate>
  );
}

const styles = StyleSheet.create({
  pillarsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 14,
    gap: 10,
  },
  pillarCard: {
    width: '48%',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  pillarTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  shortcutsCarousel: {
    flexDirection: 'row',
    gap: 10,
    paddingRight: 8,
  },
  shortcutCard: {
    width: 184,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  shortcutTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  shortcutPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  payrollBanner: {
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
  },
  payrollRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  oneClickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  vencimientoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  vencimientoLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    paddingRight: 10,
  },
  payMiniBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  flowCard: {
    marginTop: 4,
    padding: 16,
  },
  flowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
  },
  flowCol: {
    flex: 1,
    alignItems: 'center',
  },
  flowDivider: {
    width: 1,
    height: 32,
  },
  flowBalanceFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  controlCard: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  controlHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  controlLeftCol: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  controlTag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    marginLeft: 6,
  },
  presupuestoItem: {
    paddingVertical: 12,
  },
  presupuestoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  presupuestoLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 6,
  },
  progressBarBg: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
});
