import React, { useState, useMemo } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
  Alert,
  Modal,
  TextInput,
} from 'react-native';
import { useRouter } from 'expo-router';
import { BaseContainerTemplate, ActionItem } from '../../src/templates/BaseContainerTemplate';
import {
  BankingText,
  Money,
  Card,
  SectionHeader,
  ListRow,
  EmptyState,
  IconBadge,
  Skeleton,
  SkeletonList,
  SkeletonProgressList,
  SecureButton,
} from '../../src/components/ui';
import {
  ModalEjecutarPresupuesto,
  ModalConfigurarPresupuesto,
  ProgressBarDirecta,
} from '../../src/components/presupuesto';
import { useMetricas } from '../../src/hooks/useMetricas';
import { usePresupuestos } from '../../src/hooks/usePresupuestos';
import { clearShortApiCache } from '../../src/services/api';
import { usePresupuestoV2 } from '../../src/hooks/useEfinanceV2';
import { TipoGastoV2 } from '../../src/types/efinanceV2';
import { useTheme } from '../../src/context/ThemeContext';
import { useResponsive } from '../../src/hooks/useResponsive';
import { getCategoryIcon } from '../../src/utils/icons';
import { formatMoney, formatAmountInputLive, parseAmountInput } from '../../src/utils/formatters';
import { Presupuesto } from '../../src/types/domain';
import {
  PlayCircle,
  CheckCircle2,
  Settings,
  PlusCircle,
  Calendar,
  AlertTriangle,
  ArrowUpRight,
  TrendingUp,
  Layers,
  Clock,
  Sparkles,
  Calculator,
  Landmark,
  ShoppingBag,
  PiggyBank,
  PieChart,
  Users,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react-native';

function cleanEstadoRubro(raw?: string): string {
  if (!raw) return 'EN RANGO';
  return raw
    .replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '')
    .trim() || 'EN RANGO';
}

type TabKey = 'por_ejecutar' | 'pilares' | 'ejecutados' | 'configurar';

export default function PresupuestosScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const { modalMaxWidth } = useResponsive();

  const {
    metricas,
    isLoading: loadingMetricas,
    refetch: refetchMetricas,
    isRefetching: isRefetchingMetricas,
  } = useMetricas();

  const {
    presupuestos,
    fijos,
    variables,
    totalPresupuestado,
    totalGastado,
    totalIngresosMes: gasIngresos,
    pendienteFijo,
    isLoading: loadingPresupuestos,
    refetch: refetchPresupuestos,
    isRefetching: isRefetchingPresupuestos,
  } = usePresupuestos();

  const {
    data: presV2,
    refetch: refetchPresV2,
    isRefetching: isRefetchingV2,
    guardarConfig: guardarConfigV2,
    isSavingConfig: isSavingConfigV2,
  } = usePresupuestoV2();

  // Tab activo: 'Por Ejecutar' (default), 'Pilares 50/30/20', 'Ejecutados', 'Configurar'
  const [activeTab, setActiveTab] = useState<TabKey>('por_ejecutar');
  const [pilarActivo, setPilarActivo] = useState<TipoGastoV2>('FIJO');
  const [varFilter, setVarFilter] = useState<'todos' | 'disponibles' | 'alertas'>('todos');
  const [showAllVariables, setShowAllVariables] = useState(false);

  // Modales
  const [modalEjecutarVisible, setModalEjecutarVisible] = useState(false);
  const [presupuestoParaEjecutar, setPresupuestoParaEjecutar] = useState<Presupuesto | null>(null);

  const [modalConfigurarVisible, setModalConfigurarVisible] = useState(false);
  const [presupuestoParaEditar, setPresupuestoParaEditar] = useState<Presupuesto | null>(null);

  // Modal Editar Ingreso Base (Salario Propio + Fondeo Terceros)
  const [modalSalarioVisible, setModalSalarioVisible] = useState(false);
  const [salarioPropioInput, setSalarioPropioInput] = useState('');
  const [fondeoTercerosInput, setFondeoTercerosInput] = useState('');

  const handleOpenModalSalario = () => {
    const sal = presV2?.resumen?.salarioNetoPropio || 0;
    const fon = presV2?.resumen?.fondeoTerceros || 0;
    setSalarioPropioInput(sal > 0 ? formatAmountInputLive(String(sal), 'PYG') : '');
    setFondeoTercerosInput(fon > 0 ? formatAmountInputLive(String(fon), 'PYG') : '0');
    setModalSalarioVisible(true);
  };

  const handleGuardarSalarioV2 = async () => {
    const sal = parseAmountInput(salarioPropioInput, 'PYG');
    const fon = parseAmountInput(fondeoTercerosInput, 'PYG');
    try {
      await guardarConfigV2({ salarioNetoPropio: sal, fondeoTerceros: fon });
      clearShortApiCache();
      setModalSalarioVisible(false);
    } catch (err: any) {
      const msg = err?.message || 'No se pudo guardar el ingreso base.';
      if (Platform.OS === 'web') {
        window.alert(msg);
      } else {
        Alert.alert('Error', msg);
      }
    }
  };

  const isRefetching = isRefetchingMetricas || isRefetchingPresupuestos || isRefetchingV2;
  const isLoading = loadingMetricas || loadingPresupuestos;
  const isSyncing = isLoading || isRefetching;

  const handleRefresh = () => {
    clearShortApiCache();
    refetchMetricas();
    refetchPresupuestos();
    refetchPresV2();
  };

  // Filtros y ordenamiento para las vistas (excluir Transferencias Internas / Pago TC para no duplicar gastos)
  const isTransferenciaInterna = (p: Presupuesto) =>
    (p.categoriaMacro || p.macro || '').toLowerCase().includes('transferencia interna');

  const totalTransferenciasInternas = useMemo(
    () =>
      presupuestos
        .filter(isTransferenciaInterna)
        .reduce((acc, p) => acc + (p.limite || 0), 0),
    [presupuestos]
  );
  const totalPresupuestadoDisplay = Math.max(
    0,
    totalPresupuestado - totalTransferenciasInternas
  );

  const pendienteTransferFijo = useMemo(
    () =>
      fijos
        .filter((p) => isTransferenciaInterna(p) && p.estadoMes !== 'Ejecutado')
        .reduce((acc, p) => acc + Math.max(0, (p.limite || 0) - (p.gastado || 0)), 0),
    [fijos]
  );
  const pendienteFijoDisplay = Math.max(0, pendienteFijo - pendienteTransferFijo);

  // 1. Resumen Superior del Mes (Ingresos vs Presupuesto)
  const ingresosMes = gasIngresos !== undefined ? gasIngresos : (metricas?.ingresosMesPYG || 0);
  const gastadoMes = totalGastado > 0 ? totalGastado : (metricas?.gastosMesPYG || 0);

  // Resultado Proyectado: Ingresos - Total Presupuestado
  const resultadoProyectado = ingresosMes - totalPresupuestadoDisplay;
  const esSuperavit = resultadoProyectado >= 0;

  // Pagos Fijos Pendientes: ordenados por día de vencimiento ascendente
  const fijosPendientes = useMemo(() => {
    return fijos
      .filter((p) => !isTransferenciaInterna(p) && p.estadoMes !== 'Ejecutado')
      .sort((a, b) => (a.diaVencimiento || 1) - (b.diaVencimiento || 1));
  }, [fijos]);

  // Pagos Fijos Ejecutados
  const fijosEjecutados = useMemo(() => {
    return fijos
      .filter((p) => !isTransferenciaInterna(p) && p.estadoMes === 'Ejecutado')
      .sort((a, b) => (a.diaVencimiento || 1) - (b.diaVencimiento || 1));
  }, [fijos]);

  // Topes Variables: ordenados por mayor porcentaje gastado
  const variablesOrdenados = useMemo(() => {
    return [...variables].sort((a, b) => (b.porcentaje || 0) - (a.porcentaje || 0));
  }, [variables]);

  // Acción para ejecutar pago fijo
  const handleOpenEjecutar = (item: Presupuesto) => {
    setPresupuestoParaEjecutar(item);
    setModalEjecutarVisible(true);
  };

  // Acción para crear o editar
  const handleOpenNuevo = () => {
    setPresupuestoParaEditar(null);
    setModalConfigurarVisible(true);
  };

  const handleOpenEditar = (item: Presupuesto) => {
    setPresupuestoParaEditar(item);
    setModalConfigurarVisible(true);
  };

  // Actions de cabecera en BaseContainerTemplate
  const actions: ActionItem[] = [
    {
      id: 'base_cero',
      label: 'Base Cero',
      lucideIcon: PieChart,
      onPress: () => router.push('/v2/presupuesto'),
    },
    {
      id: 'nuevo_presupuesto',
      label: 'Nuevo',
      lucideIcon: PlusCircle,
      onPress: handleOpenNuevo,
    },
    {
      id: 'simular_cuota',
      label: 'Simular Cuota',
      lucideIcon: Calculator,
      onPress: () => router.push('/v2/simulador'),
    },
    {
      id: 'plan_proximo_mes',
      label: 'Próx. Mes',
      lucideIcon: Calendar,
      onPress: () => router.push('/presupuesto/planificar' as any),
    },
  ];

  const resumenV2 = presV2?.resumen;
  const ratioFijosPct = resumenV2?.ratioFijosPropiosPct ?? 0;
  const ratioTone: 'emerald' | 'warning' | 'danger' =
    ratioFijosPct <= 50 ? 'emerald' : ratioFijosPct <= 60 ? 'warning' : 'danger';
  const ratioLabel =
    ratioFijosPct <= 50 ? 'Saludable' : ratioFijosPct <= 60 ? 'Precaución' : 'Riesgo';

  return (
    <BaseContainerTemplate
      title="Presupuestos"
      balanceSubtitle={
        esSuperavit
          ? 'SUPERÁVIT / COLCHÓN PROYECTADO'
          : 'DÉFICIT PLANIFICADO DEL MES'
      }
      balanceAmount={Math.abs(resultadoProyectado)}
      balanceCurrency="PYG"
      heroSecondaryLeftLabel="Ingresos Mes"
      heroSecondaryLeftValue={ingresosMes}
      heroSecondaryRightLabel="Total Presupuestado"
      heroSecondaryRightValue={totalPresupuestadoDisplay}
      showPrivacyToggle
      actions={actions}
      isLoadingHero={isSyncing}
      isRefreshing={isRefetching}
      onRefresh={handleRefresh}
    >
      {/* 1. Resumen Compacto de Ejecución real y Salud de Fijos (Todo en una sola fila de 2 tarjetas limpias) */}
      <View style={styles.kpiGrid}>
        <Card variant="surface" style={styles.kpiCard}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
            <IconBadge icon={TrendingUp} tone="warning" boxSize={26} size={13} style={{ marginRight: 6 }} />
            <BankingText variant="label" tone="muted" numberOfLines={1}>
              EJECUTADO / GASTADO
            </BankingText>
          </View>
          {isSyncing ? (
            <>
              <Skeleton width={110} height={22} borderRadius={6} style={{ marginTop: 4 }} />
              <Skeleton width={90} height={11} borderRadius={5} style={{ marginTop: 6 }} />
            </>
          ) : (
            <>
              <Money
                value={gastadoMes}
                currency="PYG"
                variant="amountKPI"
                tone="warning"
                style={{ marginTop: 2 }}
              />
              <BankingText variant="caption" tone="muted" numberOfLines={1} style={{ marginTop: 2 }}>
                {totalPresupuestadoDisplay > 0
                  ? `${Math.round((gastadoMes / totalPresupuestadoDisplay) * 100)}% del presupuesto`
                  : 'Consumo acumulado'}
              </BankingText>
            </>
          )}
        </Card>

        {isSyncing ? (
          <Card variant="surface" style={styles.kpiCard}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
              <Skeleton width={26} height={26} borderRadius={8} style={{ marginRight: 6 }} />
              <Skeleton width={76} height={11} borderRadius={5} />
            </View>
            <Skeleton width={78} height={22} borderRadius={6} style={{ marginTop: 4 }} />
            <Skeleton width={104} height={11} borderRadius={5} style={{ marginTop: 6 }} />
          </Card>
        ) : resumenV2 ? (
          <Card variant="surface" style={styles.kpiCard}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                <IconBadge icon={Users} tone={ratioTone} boxSize={26} size={13} style={{ marginRight: 6 }} />
                <BankingText variant="label" tone="muted" numberOfLines={1}>
                  RATIO FIJOS
                </BankingText>
              </View>
              <View
                style={{
                  paddingHorizontal: 6,
                  paddingVertical: 2,
                  borderRadius: 6,
                  backgroundColor:
                    ratioTone === 'emerald'
                      ? theme.colors.emeraldSoft
                      : ratioTone === 'warning'
                      ? theme.colors.warningSoft
                      : theme.colors.dangerSoft,
                }}
              >
                <BankingText variant="captionMedium" tone={ratioTone} style={{ fontSize: 10, fontWeight: '700' }}>
                  {ratioLabel}
                </BankingText>
              </View>
            </View>
            <BankingText variant="amountKPI" tone={ratioTone} style={{ marginTop: 2 }}>
              {ratioFijosPct.toFixed(1)}%
            </BankingText>
            <BankingText variant="caption" tone="muted" numberOfLines={1} style={{ marginTop: 2 }}>
              {pendienteFijoDisplay > 0
                ? `${fijosPendientes.length} fijos por pagar`
                : 'Meta saludable: ≤ 50%'}
            </BankingText>
          </Card>
        ) : (
          <Card variant="surface" style={styles.kpiCard}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
              <IconBadge
                icon={pendienteFijoDisplay > 0 ? Clock : CheckCircle2}
                tone={pendienteFijoDisplay > 0 ? 'danger' : 'emerald'}
                boxSize={26}
                size={13}
                style={{ marginRight: 6 }}
              />
              <BankingText variant="label" tone="muted" numberOfLines={1}>
                PENDIENTE FIJO
              </BankingText>
            </View>
            <Money
              value={pendienteFijoDisplay}
              currency="PYG"
              variant="amountKPI"
              tone={pendienteFijoDisplay > 0 ? 'danger' : 'emerald'}
              style={{ marginTop: 2 }}
            />
            <BankingText variant="caption" tone="muted" numberOfLines={1} style={{ marginTop: 2 }}>
              {pendienteFijoDisplay > 0
                ? `${fijosPendientes.length} compromisos por pagar`
                : '¡100% pagos fijos al día!'}
            </BankingText>
          </Card>
        )}
      </View>

      {/* 3. Segmented Control / Tabs con [Ícono + Texto] */}
      <View style={[styles.segmentedControl, { backgroundColor: theme.colors.surfaceSubtle }]}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setActiveTab('por_ejecutar')}
          style={[
            styles.segmentBtn,
            activeTab === 'por_ejecutar' && [
              styles.segmentBtnActive,
              { backgroundColor: theme.colors.surface, ...theme.shadows.card },
            ],
          ]}
        >
          <PlayCircle
            size={13}
            color={activeTab === 'por_ejecutar' ? theme.colors.navy : theme.colors.inkMuted}
            style={{ marginRight: 4 }}
          />
          <BankingText
            variant="captionMedium"
            tone={activeTab === 'por_ejecutar' ? 'cobalt' : 'muted'}
            style={{ fontWeight: activeTab === 'por_ejecutar' ? '700' : '500' }}
            numberOfLines={1}
          >
            Ejecutar {fijosPendientes.length > 0 ? `(${fijosPendientes.length})` : ''}
          </BankingText>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setActiveTab('pilares')}
          style={[
            styles.segmentBtn,
            activeTab === 'pilares' && [
              styles.segmentBtnActive,
              { backgroundColor: theme.colors.surface, ...theme.shadows.card },
            ],
          ]}
        >
          <Layers
            size={13}
            color={activeTab === 'pilares' ? theme.colors.navy : theme.colors.inkMuted}
            style={{ marginRight: 4 }}
          />
          <BankingText
            variant="captionMedium"
            tone={activeTab === 'pilares' ? 'cobalt' : 'muted'}
            style={{ fontWeight: activeTab === 'pilares' ? '700' : '500' }}
            numberOfLines={1}
          >
            50/30/20
          </BankingText>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setActiveTab('ejecutados')}
          style={[
            styles.segmentBtn,
            activeTab === 'ejecutados' && [
              styles.segmentBtnActive,
              { backgroundColor: theme.colors.surface, ...theme.shadows.card },
            ],
          ]}
        >
          <CheckCircle2
            size={13}
            color={activeTab === 'ejecutados' ? theme.colors.navy : theme.colors.inkMuted}
            style={{ marginRight: 4 }}
          />
          <BankingText
            variant="captionMedium"
            tone={activeTab === 'ejecutados' ? 'cobalt' : 'muted'}
            style={{ fontWeight: activeTab === 'ejecutados' ? '700' : '500' }}
            numberOfLines={1}
          >
            Pagados ({fijosEjecutados.length})
          </BankingText>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setActiveTab('configurar')}
          style={[
            styles.segmentBtn,
            activeTab === 'configurar' && [
              styles.segmentBtnActive,
              { backgroundColor: theme.colors.surface, ...theme.shadows.card },
            ],
          ]}
        >
          <Settings
            size={13}
            color={activeTab === 'configurar' ? theme.colors.navy : theme.colors.inkMuted}
            style={{ marginRight: 4 }}
          />
          <BankingText
            variant="captionMedium"
            tone={activeTab === 'configurar' ? 'cobalt' : 'muted'}
            style={{ fontWeight: activeTab === 'configurar' ? '700' : '500' }}
            numberOfLines={1}
          >
            Ajustar ({presupuestos.length})
          </BankingText>
        </TouchableOpacity>
      </View>

      {/* VISTA 1: "Por Ejecutar" */}
      {activeTab === 'por_ejecutar' && (
        <View style={{ marginTop: 14 }}>
          {/* Bloque: Pagos Fijos Pendientes */}
          <SectionHeader
            title="PAGOS FIJOS PENDIENTES DEL MES"
            actionText={fijosPendientes.length > 0 ? `${fijosPendientes.length} por pagar` : 'Al día'}
          />

          {isSyncing ? (
            <Card variant="surface" style={{ marginBottom: 14 }}>
              <SkeletonList rows={3} />
            </Card>
          ) : fijosPendientes.length === 0 ? (
            <Card variant="surface" style={{ marginBottom: 14, paddingVertical: 12, paddingHorizontal: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                  <IconBadge icon={CheckCircle2} tone="emerald" boxSize={32} size={16} style={{ marginRight: 10 }} />
                  <View style={{ flex: 1 }}>
                    <BankingText variant="bodySemibold" tone="ink">
                      ¡Pagos fijos del mes al día!
                    </BankingText>
                    <BankingText variant="caption" tone="muted">
                      {fijosEjecutados.length > 0
                        ? `Tenés ${fijosEjecutados.length} compromisos fijos cubiertos este mes.`
                        : 'No tenés pagos fijos pendientes.'}
                    </BankingText>
                  </View>
                </View>
                {fijosEjecutados.length > 0 && (
                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={() => setActiveTab('ejecutados')}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      borderRadius: 999,
                      backgroundColor: theme.colors.emeraldSoft,
                    }}
                  >
                    <BankingText variant="captionMedium" tone="emerald" style={{ fontWeight: '700' }}>
                      Ver {fijosEjecutados.length} →
                    </BankingText>
                  </TouchableOpacity>
                )}
              </View>
            </Card>
          ) : (
            <Card variant="surface" style={{ marginBottom: 16 }}>
              {fijosPendientes.map((fijo, idx) => {
                const macroName = fijo.categoriaMacro || fijo.macro || 'Fijo';
                const subName = fijo.subcategoria || 'General';
                const CatIcon = getCategoryIcon(macroName, subName);

                return (
                  <View
                    key={fijo.rowIndex || idx}
                    style={[
                      styles.fijoRow,
                      idx < fijosPendientes.length - 1 && {
                        borderBottomWidth: 1,
                        borderBottomColor: theme.colors.line,
                      },
                    ]}
                  >
                    <View style={styles.fijoLeft}>
                      <IconBadge
                        icon={CatIcon}
                        tone="cobalt"
                        boxSize={34}
                        size={16}
                        style={{ marginRight: 10 }}
                      />
                      <View style={{ flex: 1, marginRight: 8 }}>
                        <BankingText variant="bodySemibold" tone="ink" numberOfLines={1}>
                          {subName !== 'TODAS' ? subName : macroName}
                        </BankingText>
                        <BankingText variant="caption" tone="muted" numberOfLines={1} style={{ fontSize: 11.5, marginTop: 1 }}>
                          Día {fijo.diaVencimiento || 1} • {macroName}
                        </BankingText>
                      </View>
                    </View>

                    <View style={styles.fijoRight}>
                      <Money
                        value={fijo.limite}
                        currency="PYG"
                        variant="bodySemibold"
                        tone="ink"
                        style={{ marginRight: 8 }}
                      />
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => handleOpenEjecutar(fijo)}
                        style={[
                          styles.ejecutarBtn,
                          {
                            backgroundColor: theme.colors.navy,
                          },
                        ]}
                      >
                        <PlayCircle size={13} color="#FFFFFF" style={{ marginRight: 3 }} />
                        <BankingText variant="captionMedium" tone="primaryText" style={{ fontWeight: '700', fontSize: 11.5 }}>
                          Pagar
                        </BankingText>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </Card>
          )}

          {/* Bloque: Topes Variables — Vista Compacta, Liviana y Filtrable para Celular */}
          <SectionHeader
            title={`TOPES VARIABLES (${variablesOrdenados.length})`}
            actionText="Tocá para desglosar →"
          />

          {/* Chips de Filtro Rápido para no ver una lista eterna */}
          <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
            {(
              [
                {
                  key: 'todos' as const,
                  label: `Todos (${variablesOrdenados.length})`,
                  tone: 'cobalt' as const,
                },
                {
                  key: 'disponibles' as const,
                  label: `Con Saldo (${variablesOrdenados.filter((v) => v.gastado < v.limite).length})`,
                  tone: 'emerald' as const,
                },
                {
                  key: 'alertas' as const,
                  label: `Excedidos (${variablesOrdenados.filter((v) => v.gastado >= v.limite).length})`,
                  tone: 'danger' as const,
                },
              ]
            ).map((f) => {
              const active = varFilter === f.key;
              return (
                <TouchableOpacity
                  key={f.key}
                  activeOpacity={0.8}
                  onPress={() => {
                    setVarFilter(f.key);
                    setShowAllVariables(false);
                  }}
                  style={{
                    flex: 1,
                    paddingVertical: 6,
                    paddingHorizontal: 8,
                    borderRadius: 999,
                    alignItems: 'center',
                    backgroundColor: active ? theme.colors.navy : theme.colors.surface,
                    borderWidth: 1,
                    borderColor: active ? theme.colors.navy : theme.colors.line,
                  }}
                >
                  <BankingText
                    variant="captionMedium"
                    numberOfLines={1}
                    style={{
                      color: active ? '#FFFFFF' : theme.colors.inkSoft,
                      fontWeight: active ? '700' : '600',
                      fontSize: 11.5,
                    }}
                  >
                    {f.label}
                  </BankingText>
                </TouchableOpacity>
              );
            })}
          </View>

          {isSyncing ? (
            <Card variant="surface" style={{ marginBottom: 14 }}>
              <SkeletonProgressList rows={4} />
            </Card>
          ) : variablesOrdenados.length === 0 ? (
            <Card variant="surface" style={{ marginBottom: 16 }}>
              <EmptyState
                title="Sin topes variables configurados"
                description="Creá topes para categorías como Supermercado o Combustible."
              />
            </Card>
          ) : (
            (() => {
              const filteredVars = variablesOrdenados.filter((v) => {
                if (varFilter === 'disponibles') return v.gastado < v.limite;
                if (varFilter === 'alertas') return v.gastado >= v.limite;
                return true;
              });
              const visibleVars = showAllVariables ? filteredVars : filteredVars.slice(0, 6);
              const hiddenCount = Math.max(0, filteredVars.length - visibleVars.length);

              return (
                <Card variant="surface" style={{ marginBottom: 16, paddingVertical: 4, paddingHorizontal: 14 }}>
                  {visibleVars.map((variable, idx) => {
                    const macroName = variable.categoriaMacro || variable.macro || 'Variable';
                    const subName = variable.subcategoria || 'TODAS';
                    const hasSub =
                      subName && subName !== 'TODAS' && subName.toLowerCase() !== macroName.toLowerCase();
                    const primaryLabel = hasSub ? subName : macroName;
                    const CatIcon = getCategoryIcon(macroName, subName);
                    const restante = variable.limite - variable.gastado;
                    const isExcedido = restante < 0;

                    return (
                      <TouchableOpacity
                        key={variable.rowIndex || macroName + subName + idx}
                        activeOpacity={0.75}
                        onPress={() =>
                          router.push(
                            hasSub
                              ? `/presupuesto/${encodeURIComponent(macroName)}?sub=${encodeURIComponent(subName)}`
                              : `/presupuesto/${encodeURIComponent(macroName)}`
                          )
                        }
                        style={{
                          paddingVertical: 10,
                          borderBottomWidth: idx < visibleVars.length - 1 || hiddenCount > 0 || showAllVariables ? 1 : 0,
                          borderBottomColor: theme.colors.line,
                        }}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                          <IconBadge
                            icon={CatIcon}
                            tone={
                              isExcedido
                                ? 'danger'
                                : variable.porcentaje >= 85
                                ? 'warning'
                                : 'cobalt'
                            }
                            boxSize={34}
                            size={16}
                            style={{ marginRight: 10 }}
                          />

                          <View style={{ flex: 1 }}>
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
                              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 }}>
                                <BankingText variant="bodySemibold" tone="ink" numberOfLines={1} style={{ flexShrink: 1 }}>
                                  {primaryLabel}
                                </BankingText>
                                {hasSub && (
                                  <BankingText variant="caption" tone="muted" numberOfLines={1} style={{ fontSize: 11, marginLeft: 5 }}>
                                    • {macroName}
                                  </BankingText>
                                )}
                              </View>

                              {/* DATO PROTAGONISTA: Lo que te queda libre (o por cuánto te pasaste) */}
                              <View style={{ flexDirection: 'row', alignItems: 'center', flexShrink: 0 }}>
                                <BankingText
                                  variant="captionMedium"
                                  tone={isExcedido ? 'danger' : 'emerald'}
                                  style={{ fontSize: 11, marginRight: 3, fontWeight: '700' }}
                                >
                                  {isExcedido ? 'Excedido' : 'Libre'}
                                </BankingText>
                                <Money
                                  value={Math.abs(restante)}
                                  currency="PYG"
                                  variant="amountList"
                                  tone={isExcedido ? 'danger' : 'emerald'}
                                  prefix={isExcedido ? '-' : ''}
                                />
                              </View>
                            </View>

                            {/* Barra fina de 5px + Gastado / Tope secundario */}
                            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4, gap: 8 }}>
                              <View style={{ flex: 1 }}>
                                <ProgressBarDirecta
                                  limite={variable.limite}
                                  gastado={variable.gastado}
                                  porcentaje={variable.porcentaje}
                                  estado={variable.estado}
                                  compact
                                />
                              </View>
                              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
                                <Money
                                  value={variable.gastado}
                                  currency="PYG"
                                  variant="caption"
                                  tone="muted"
                                  style={{ fontSize: 11 }}
                                />
                                <BankingText variant="caption" tone="muted" style={{ fontSize: 11 }}>
                                  {' / '}
                                </BankingText>
                                <Money
                                  value={variable.limite}
                                  currency="PYG"
                                  variant="caption"
                                  tone="muted"
                                  style={{ fontSize: 11 }}
                                />
                              </View>
                            </View>
                          </View>
                        </View>
                      </TouchableOpacity>
                    );
                  })}

                  {filteredVars.length > 6 && (
                    <TouchableOpacity
                      activeOpacity={0.75}
                      onPress={() => setShowAllVariables(!showAllVariables)}
                      style={{
                        paddingVertical: 11,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <BankingText variant="captionMedium" tone="cobalt" style={{ fontWeight: '700' }}>
                        {showAllVariables
                          ? 'Mostrar menos ↑'
                          : `Ver ${hiddenCount} categorías más ↓`}
                      </BankingText>
                    </TouchableOpacity>
                  )}
                </Card>
              );
            })()
          )}
        </View>
      )}

      {/* VISTA PILARES 50/30/20 (Base Cero Integrado) */}
      {activeTab === 'pilares' && (isSyncing || !presV2) && (
        <View style={{ marginTop: 14 }}>
          <Card variant="surface" style={{ marginBottom: 14 }}>
            <SkeletonList rows={4} />
          </Card>
        </View>
      )}

      {activeTab === 'pilares' && !isSyncing && presV2 && (
        <View style={{ marginTop: 14 }}>
          {/* Tarjeta editable de Ingreso Base (Salario + Fondeo) directo desde la app */}
          <Card variant="surface" style={{ padding: 14, marginBottom: 14 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <BankingText variant="label" tone="muted">
                INGRESO BASE 50/30/20
              </BankingText>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={handleOpenModalSalario}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                  borderRadius: 8,
                  backgroundColor: theme.colors.surfaceSubtle,
                }}
              >
                <BankingText variant="captionMedium" tone="cobalt" style={{ fontWeight: '700' }}>
                  Editar Salario / Fondeo
                </BankingText>
              </TouchableOpacity>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <BankingText variant="caption" tone="muted">
                  Tu Salario Neto
                </BankingText>
                <Money
                  value={presV2.resumen?.salarioNetoPropio || 0}
                  currency="PYG"
                  variant="bodySemibold"
                  tone="emerald"
                />
              </View>
              <View style={{ flex: 1, alignItems: 'flex-end' }}>
                <BankingText variant="caption" tone="muted">
                  Fondeo Terceros (Mamá)
                </BankingText>
                <Money
                  value={presV2.resumen?.fondeoTerceros || 0}
                  currency="PYG"
                  variant="bodySemibold"
                  tone="ink"
                />
              </View>
            </View>
          </Card>

          <SectionHeader
            title="PILARES BASE CERO (50% FIJOS / 30% VARIABLES / 20% AHORRO)"
            actionText="Tocá un pilar"
          />
          <View style={{ gap: 10, marginBottom: 18 }}>
            {(
              [
                { key: 'FIJO' as TipoGastoV2, label: 'Gastos Fijos (50%)', icon: Landmark, tone: 'cobalt' as const },
                { key: 'VARIABLE' as TipoGastoV2, label: 'Gastos Variables (30%)', icon: ShoppingBag, tone: 'warning' as const },
                { key: 'AHORRO_PATRIMONIO' as TipoGastoV2, label: 'Ahorro y Patrimonio (20%)', icon: PiggyBank, tone: 'emerald' as const },
              ]
            ).map((pilar) => {
              const bloque = presV2.bloques[pilar.key];
              const active = pilarActivo === pilar.key;
              const pct = Math.min(100, Math.max(0, bloque.porcentajeUso || 0));
              const isOver = bloque.disponibleTotal < 0 || (bloque.porcentajeUso || 0) > 100;
              const isWarn = !isOver && (bloque.porcentajeUso || 0) >= 85;
              const barColor = isOver
                ? theme.colors.danger
                : isWarn
                ? theme.colors.warning
                : active
                ? theme.colors.navy
                : theme.colors.inkMuted;

              return (
                <TouchableOpacity
                  key={pilar.key}
                  activeOpacity={0.82}
                  onPress={() => setPilarActivo(pilar.key)}
                  style={{
                    backgroundColor: theme.colors.surface,
                    borderRadius: 14,
                    padding: 14,
                    borderWidth: active ? 2 : 1,
                    borderColor: isOver ? theme.colors.danger : active ? theme.colors.navy : theme.colors.line,
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <IconBadge icon={pilar.icon} tone={isOver ? 'danger' : pilar.tone} boxSize={32} size={16} style={{ marginRight: 10 }} />
                      <BankingText variant="bodySemibold" tone="ink">
                        {pilar.label}
                      </BankingText>
                    </View>
                    <BankingText variant="bodySemibold" tone={isOver ? 'danger' : active ? 'cobalt' : 'soft'}>
                      {bloque.porcentajeUso.toFixed(1)}%
                    </BankingText>
                  </View>

                  <View style={{ height: 6, borderRadius: 3, backgroundColor: theme.colors.surfaceSubtle, overflow: 'hidden', marginBottom: 8 }}>
                    <View
                      style={{
                        height: '100%',
                        borderRadius: 3,
                        width: `${pct}%`,
                        backgroundColor: barColor,
                      }}
                    />
                  </View>

                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <Money value={bloque.ejecutadoTotal} currency="PYG" variant="caption" tone="soft" />
                      <BankingText variant="caption" tone="soft"> de </BankingText>
                      <Money value={bloque.topeTotal} currency="PYG" variant="caption" tone="soft" />
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <BankingText variant="captionMedium" tone={isOver ? 'danger' : 'emerald'}>Disp: </BankingText>
                      <Money value={bloque.disponibleTotal} currency="PYG" variant="captionMedium" tone={isOver ? 'danger' : 'emerald'} />
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          <SectionHeader
            title={`RUBROS DEL PILAR: ${pilarActivo === 'FIJO' ? 'GASTOS FIJOS' : pilarActivo === 'VARIABLE' ? 'GASTOS VARIABLES' : 'AHORRO Y PATRIMONIO'}`}
            actionText={`${presV2.bloques[pilarActivo]?.rubros?.length || 0} rubros`}
          />
          <Card variant="surface">
            {(presV2.bloques[pilarActivo]?.rubros || []).map((rubro, idx, arr) => {
              const CatIcon = getCategoryIcon(rubro.categoriaMacro, rubro.subcategoria);
              const cleanEstado = cleanEstadoRubro(rubro.estado);
              const up = cleanEstado.toUpperCase();
              const tone: 'danger' | 'warning' | 'cobalt' | 'emerald' = up.includes('EXCEDIDO')
                ? 'danger'
                : up.includes('ALERTA')
                ? 'warning'
                : up.includes('CUBIERTO')
                ? 'cobalt'
                : 'emerald';

              const StatusIcon = up.includes('EXCEDIDO')
                ? AlertCircle
                : up.includes('ALERTA')
                ? AlertTriangle
                : up.includes('CUBIERTO')
                ? CheckCircle2
                : ShieldCheck;

              const statusColor =
                tone === 'danger'
                  ? theme.colors.danger
                  : tone === 'warning'
                  ? theme.colors.warning
                  : tone === 'cobalt'
                  ? theme.colors.navy
                  : theme.colors.emerald;

              return (
                <View
                  key={rubro.idRubro}
                  style={{
                    paddingVertical: 12,
                    paddingHorizontal: 14,
                    borderBottomWidth: idx < arr.length - 1 ? 1 : 0,
                    borderBottomColor: theme.colors.line,
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 }}>
                      <IconBadge icon={CatIcon} tone={tone} boxSize={36} size={18} style={{ marginRight: 10 }} />
                      <View style={{ flex: 1 }}>
                        <BankingText variant="bodySemibold" tone="ink">
                          {rubro.subcategoria}
                        </BankingText>
                        <BankingText variant="caption" tone="soft">
                          {rubro.categoriaMacro}
                          {rubro.observaciones ? ` • ${rubro.observaciones}` : ''}
                        </BankingText>
                      </View>
                    </View>

                    <View
                      style={{
                        backgroundColor: theme.colors.surfaceSubtle,
                        paddingHorizontal: 8,
                        paddingVertical: 4,
                        borderRadius: 6,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      <StatusIcon size={12} color={statusColor} />
                      <BankingText variant="captionMedium" tone={tone} style={{ fontSize: 10, fontWeight: '700' }}>
                        {cleanEstado}
                      </BankingText>
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingLeft: 46 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <BankingText variant="caption" tone="soft">Ejecutado: </BankingText>
                      <Money value={rubro.ejecutadoMesPyg} currency="PYG" variant="caption" tone="soft" />
                      <BankingText variant="caption" tone="soft"> / </BankingText>
                      <Money value={rubro.topeMensualPyg} currency="PYG" variant="caption" tone="soft" />
                    </View>
                    <Money
                      value={rubro.disponiblePyg}
                      currency="PYG"
                      variant="captionMedium"
                      tone={rubro.disponiblePyg < 0 ? 'danger' : 'emerald'}
                    />
                  </View>
                </View>
              );
            })}
          </Card>
        </View>
      )}

      {/* VISTA 2: "Ejecutados" */}
      {activeTab === 'ejecutados' && (
        <View style={{ marginTop: 14 }}>
          <SectionHeader
            title="COMPROMISOS FIJOS PAGADOS ESTE MES"
            actionText="Historial mensual"
          />

          {isSyncing ? (
            <Card variant="surface">
              <SkeletonList rows={4} />
            </Card>
          ) : fijosEjecutados.length === 0 ? (
            <Card variant="surface">
              <EmptyState
                title="Aún no hay compromisos ejecutados"
                description="Los pagos fijos que marques como ejecutados aparecerán aquí."
              />
            </Card>
          ) : (
            <Card variant="surface">
              {fijosEjecutados.map((fijo, idx) => {
                const macroName = fijo.categoriaMacro || fijo.macro || 'Fijo';
                const subName = fijo.subcategoria || 'General';
                const CatIcon = getCategoryIcon(macroName, subName);

                return (
                  <ListRow
                    key={fijo.rowIndex || idx}
                    lucideIcon={CatIcon}
                    title={subName !== 'TODAS' ? subName : macroName}
                    subtitle={`Ejecutado • Día vencimiento: ${fijo.diaVencimiento || 1} • ${macroName}`}
                    rightAmount={fijo.limite}
                    currency="PYG"
                    showDivider={idx < fijosEjecutados.length - 1}
                  />
                );
              })}
            </Card>
          )}
        </View>
      )}

      {/* VISTA 3: "Configurar" */}
      {activeTab === 'configurar' && (
        <View style={{ marginTop: 14 }}>
          <View style={styles.configHeaderRow}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <BankingText variant="label" tone="muted">
                DEFINIR Y EDITAR PRESUPUESTOS
              </BankingText>
            </View>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleOpenNuevo}
              style={[
                styles.nuevoBtn,
                { backgroundColor: theme.colors.navy },
              ]}
            >
              <PlusCircle size={14} color="#FFFFFF" style={{ marginRight: 5 }} />
              <BankingText variant="captionMedium" tone="primaryText" style={{ fontWeight: '700' }}>
                Nuevo
              </BankingText>
            </TouchableOpacity>
          </View>

          {isSyncing ? (
            <Card variant="surface">
              <SkeletonList rows={5} />
            </Card>
          ) : presupuestos.length === 0 ? (
            <Card variant="surface">
              <EmptyState
                title="No hay presupuestos registrados"
                description="Tocá en 'Nuevo' para comenzar a definir tus límites."
              />
            </Card>
          ) : (
            <Card variant="surface">
              {presupuestos.map((item, idx) => {
                const macroName = item.categoriaMacro || item.macro || 'Presupuesto';
                const subName = item.subcategoria || 'TODAS';
                const hasSub = subName && subName !== 'TODAS';
                const primaryTitle = hasSub ? subName : macroName;
                const esFijo = item.tipoPresupuesto === 'Fijo';
                const tipoLabel = esFijo
                  ? `Fijo (Día ${item.diaVencimiento || 1})`
                  : 'Variable';
                const CatIcon = getCategoryIcon(macroName, subName);

                return (
                  <ListRow
                    key={item.rowIndex || idx}
                    lucideIcon={CatIcon}
                    title={primaryTitle}
                    subtitle={hasSub ? `${macroName} • ${tipoLabel}` : tipoLabel}
                    rightAmount={item.limite}
                    currency="PYG"
                    showDivider={idx < presupuestos.length - 1}
                    onPress={() => handleOpenEditar(item)}
                  />
                );
              })}
            </Card>
          )}
        </View>
      )}

      <View style={{ height: 40 }} />

      {/* Modales */}
      <ModalEjecutarPresupuesto
        visible={modalEjecutarVisible}
        presupuesto={presupuestoParaEjecutar}
        onClose={() => {
          setModalEjecutarVisible(false);
          setPresupuestoParaEjecutar(null);
        }}
        onSuccess={handleRefresh}
      />

      <ModalConfigurarPresupuesto
        visible={modalConfigurarVisible}
        presupuestoParaEditar={presupuestoParaEditar}
        onClose={() => {
          setModalConfigurarVisible(false);
          setPresupuestoParaEditar(null);
        }}
        onSuccess={handleRefresh}
      />

      {/* Modal in-app para editar Salario Neto y Fondeo de Terceros */}
      <Modal
        visible={modalSalarioVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalSalarioVisible(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(15, 23, 42, 0.55)',
            justifyContent: 'center',
            alignItems: 'center',
            padding: 16,
          }}
        >
          <Card variant="surface" style={{ width: '100%', maxWidth: modalMaxWidth, padding: 18, borderRadius: 16 }}>
            <BankingText variant="title" tone="ink" style={{ marginBottom: 4 }}>
              Configurar Ingreso Base
            </BankingText>
            <BankingText variant="caption" tone="soft" style={{ marginBottom: 14 }}>
              Cargá tu salario propio por un lado y aparte lo que te transfieren por cuotas de terceros (ej. tu mamá) para no distorsionar tu 50/30/20.
            </BankingText>

            <BankingText variant="label" tone="muted" style={{ marginBottom: 4 }}>
              TU SALARIO NETO PROPIO (GS.)
            </BankingText>
            <TextInput
              style={{
                borderWidth: 1,
                borderColor: theme.colors.line,
                backgroundColor: theme.colors.surfaceSubtle,
                color: theme.colors.ink,
                borderRadius: 10,
                paddingHorizontal: 12,
                paddingVertical: 10,
                fontSize: 16,
                fontWeight: '700',
                marginBottom: 12,
              }}
              keyboardType="numeric"
              value={salarioPropioInput}
              onChangeText={(txt) => setSalarioPropioInput(formatAmountInputLive(txt, 'PYG'))}
              placeholder="Ej: 8.500.000"
              placeholderTextColor={theme.colors.inkMuted}
            />

            <BankingText variant="label" tone="muted" style={{ marginBottom: 4 }}>
              APORTE / FONDEO DE TERCEROS (OPCIONAL)
            </BankingText>
            <TextInput
              style={{
                borderWidth: 1,
                borderColor: theme.colors.line,
                backgroundColor: theme.colors.surfaceSubtle,
                color: theme.colors.ink,
                borderRadius: 10,
                paddingHorizontal: 12,
                paddingVertical: 10,
                fontSize: 16,
                fontWeight: '700',
                marginBottom: 16,
              }}
              keyboardType="numeric"
              value={fondeoTercerosInput}
              onChangeText={(txt) => setFondeoTercerosInput(formatAmountInputLive(txt, 'PYG'))}
              placeholder="0"
              placeholderTextColor={theme.colors.inkMuted}
            />

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                onPress={() => setModalSalarioVisible(false)}
                style={{
                  paddingHorizontal: 16,
                  paddingVertical: 12,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: theme.colors.line,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <BankingText variant="bodySemibold" tone="soft">
                  Cancelar
                </BankingText>
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <SecureButton
                  title="Guardar en la App"
                  loading={isSavingConfigV2}
                  onPress={handleGuardarSalarioV2}
                />
              </View>
            </View>
          </Card>
        </View>
      </Modal>
    </BaseContainerTemplate>
  );
}

const styles = StyleSheet.create({
  badgeContainer: {
    marginTop: 6,
    marginBottom: 12,
  },
  projectedBadge: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  kpiCard: {
    flexGrow: 1,
    flexBasis: '47%',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  configHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  segmentedControl: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 14,
    marginBottom: 4,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    paddingVertical: 9,
    paddingHorizontal: 4,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnActive: {
    borderRadius: 10,
  },
  fijoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
  },
  fijoLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  fijoRight: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 10,
  },
  ejecutarBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 11,
    borderRadius: 999,
  },
  variableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  nuevoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
});
