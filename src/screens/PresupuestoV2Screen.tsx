import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { BaseContainerTemplate, ActionItem } from '../templates/BaseContainerTemplate';
import {
  AmountInput,
  BankingText,
  BottomSheetPicker,
  Chip,
  Money,
  Card,
  PickerCard,
  PickerSection,
  SectionHeader,
  SecureButton,
  IconBadge,
  EmptyState,
  SkeletonList,
} from '../components/ui';
import { ModalDistribuirSalario } from '../components/presupuesto/ModalDistribuirSalario';
import { useTheme } from '../context/ThemeContext';
import { useResponsive } from '../hooks/useResponsive';
import { usePresupuestoV2 } from '../hooks/useEfinanceV2';
import {
  BloquePresupuestoV2,
  RubroPresupuestoV2,
  TipoGastoV2,
} from '../types/efinanceV2';
import { formatAmountInputLive, formatMoney, parseAmountInput } from '../utils/formatters';
import { getCategoryIcon } from '../utils/icons';
import {
  ArrowLeft,
  ArrowRightLeft,
  Calculator,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Landmark,
  ShoppingBag,
  PiggyBank,
  Users,
  PieChart,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Pencil,
  ShieldCheck,
  X,
  LucideIcon,
} from 'lucide-react-native';

const MESES_ES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

function getCurrentMonthYM(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function shiftMonthYM(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, (m || 1) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  const name = MESES_ES[(m || 1) - 1] || ym;
  return `${name} ${y}`;
}

function cleanEstadoText(raw?: string): string {
  if (!raw) return 'EN RANGO';
  return raw
    .replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '')
    .trim() || 'EN RANGO';
}

const PILARES: Array<{ key: TipoGastoV2; label: string; icon: LucideIcon; tone: 'cobalt' | 'warning' | 'emerald' }> = [
  { key: 'FIJO', label: 'Gastos Fijos (50%)', icon: Landmark, tone: 'cobalt' },
  { key: 'VARIABLE', label: 'Gastos Variables (30%)', icon: ShoppingBag, tone: 'warning' },
  { key: 'AHORRO_PATRIMONIO', label: 'Ahorro y Patrimonio (20%)', icon: PiggyBank, tone: 'emerald' },
];

const EMPTY_BLOQUE: BloquePresupuestoV2 = {
  topeTotal: 0,
  ejecutadoTotal: 0,
  disponibleTotal: 0,
  porcentajeUso: 0,
  rubros: [],
};

export default function PresupuestoV2Screen() {
  const router = useRouter();
  const { rubroId } = useLocalSearchParams<{ rubroId?: string }>();
  const { theme } = useTheme();
  const { isWide, sheetMaxWidth } = useResponsive();
  const [mesSeleccionado, setMesSeleccionado] = useState<string>(() => getCurrentMonthYM());
  const {
    data,
    isLoading,
    isRefetching,
    refetch,
    error,
    actualizarRubro,
    isUpdatingRubro,
    guardarPlanMes,
    isSavingPlanMes,
  } = usePresupuestoV2(mesSeleccionado);
  const [pilarActivo, setPilarActivo] = useState<TipoGastoV2>('FIJO');
  const [ingresoPlanStr, setIngresoPlanStr] = useState('');

  // Estado del modal de edición / reasignación
  const [editingRubro, setEditingRubro] = useState<RubroPresupuestoV2 | null>(null);
  const [editMode, setEditMode] = useState<'editar' | 'reasignar'>('editar');
  const [nuevoTopeStr, setNuevoTopeStr] = useState('');
  const [obsStr, setObsStr] = useState('');
  const [rubroOrigenId, setRubroOrigenId] = useState('');
  const [montoMoverStr, setMontoMoverStr] = useState('');
  const [showOrigenPicker, setShowOrigenPicker] = useState(false);
  const [editError, setEditError] = useState('');
  const [showDistribuir, setShowDistribuir] = useState(false);

  const resumen = data?.resumen || {
    ingresoTotalDisponible: data?.ingresoTotalDisponible || 0,
    fondeoTerceros: data?.fondeoTerceros || 0,
    salarioNetoPropio: data?.salarioNetoPropio || 0,
    gastosFijosPropios: data?.gastosFijosPropios || 0,
    ratioFijosPropiosPct: data?.ratioFijosPropiosPct || 0,
  };

  const ratioTone: 'emerald' | 'warning' | 'danger' =
    resumen.ratioFijosPropiosPct <= 50
      ? 'emerald'
      : resumen.ratioFijosPropiosPct <= 60
      ? 'warning'
      : 'danger';
  const ratioLabel =
    resumen.ratioFijosPropiosPct <= 50
      ? 'Saludable'
      : resumen.ratioFijosPropiosPct <= 60
      ? 'Precaución'
      : 'Riesgo';

  const bloqueSeleccionado: BloquePresupuestoV2 | undefined =
    data?.bloques?.[pilarActivo];

  const totalAsignadoTopes = useMemo(() => {
    if (!data?.bloques) return 0;
    return (
      (data.bloques.FIJO?.topeTotal || 0) +
      (data.bloques.VARIABLE?.topeTotal || 0) +
      (data.bloques.AHORRO_PATRIMONIO?.topeTotal || 0)
    );
  }, [data?.bloques]);

  const porAsignarPyg = (resumen.ingresoTotalDisponible || 0) - totalAsignadoTopes;

  const allRubrosFlat = useMemo(() => {
    if (!data?.bloques) return [];
    return [
      ...(data.bloques.FIJO?.rubros || []),
      ...(data.bloques.VARIABLE?.rubros || []),
      ...(data.bloques.AHORRO_PATRIMONIO?.rubros || []),
    ];
  }, [data?.bloques]);

  const origenRubroSections: PickerSection[] = useMemo(() => {
    if (!data?.bloques || !editingRubro) return [];
    return PILARES.map((p) => {
      const rubros = (data.bloques[p.key]?.rubros || []).filter(
        (r) => r.idRubro !== editingRubro.idRubro && r.topeMensualPyg > 0
      );
      return {
        id: `pilar-${p.key}`,
        title: p.label,
        subtitle: `${rubros.length} rubros`,
        items: rubros.map((r) => ({
          id: r.idRubro,
          title: r.subcategoria,
          subtitle: `${r.categoriaMacro} • Tope: ${formatMoney(r.topeMensualPyg, 'PYG')}`,
          lucideIcon: getCategoryIcon(r.categoriaMacro, r.subcategoria),
        })),
      };
    }).filter((s) => s.items.length > 0);
  }, [data?.bloques, editingRubro]);

  const rubroOrigenSeleccionado = allRubrosFlat.find((r) => r.idRubro === rubroOrigenId);

  const openEditModal = (rubro: RubroPresupuestoV2) => {
    setEditingRubro(rubro);
    setEditMode('editar');
    setNuevoTopeStr(formatAmountInputLive(String(rubro.topeMensualPyg), 'PYG'));
    setObsStr(rubro.observaciones || '');
    setRubroOrigenId('');
    setMontoMoverStr('');
    setEditError('');
  };

  useEffect(() => {
    if (data?.resumen?.ingresoTotalDisponible !== undefined) {
      setIngresoPlanStr(
        formatAmountInputLive(String(data.resumen.ingresoTotalDisponible), 'PYG')
      );
    }
  }, [data?.mesAnalisis, data?.resumen?.ingresoTotalDisponible]);

  useEffect(() => {
    if (!rubroId || allRubrosFlat.length === 0) return;
    const target = allRubrosFlat.find((r) => r.idRubro === rubroId);
    if (target) {
      setPilarActivo(target.tipoGasto);
      openEditModal(target);
    }
  }, [rubroId, allRubrosFlat.length]);

  const currentYM = getCurrentMonthYM();
  const estadoMesDisplay =
    mesSeleccionado < currentYM
      ? 'CERRADO'
      : mesSeleccionado > currentYM
      ? 'BORRADOR'
      : data?.estadoMes || 'ACTIVO';

  const isHojaPrincipalMes =
    !data?.mesHojaPrincipal ||
    mesSeleccionado === data.mesHojaPrincipal ||
    mesSeleccionado === currentYM;

  const handleSaveEdit = async () => {
    if (!editingRubro) return;
    setEditError('');
    try {
      if (isHojaPrincipalMes) {
        if (editMode === 'editar') {
          const nuevoTope = parseAmountInput(nuevoTopeStr, 'PYG');
          await actualizarRubro({
            idRubro: editingRubro.idRubro,
            nuevoTopePyg: nuevoTope,
            observaciones: obsStr.trim(),
          });
        } else {
          const mover = parseAmountInput(montoMoverStr, 'PYG');
          if (!rubroOrigenId || mover <= 0) {
            setEditError('Elegí un rubro origen y un monto mayor a 0.');
            return;
          }
          await actualizarRubro({
            idRubroOrigen: rubroOrigenId,
            idRubroDestino: editingRubro.idRubro,
            montoMoverPyg: mover,
          });
        }
      } else {
        // Mes distinto al principal -> guardar en Presupuestos_Mensuales_V2 sin pisar el mes activo
        let updatedRubros = [...allRubrosFlat];
        if (editMode === 'editar') {
          const nuevoTope = parseAmountInput(nuevoTopeStr, 'PYG');
          updatedRubros = updatedRubros.map((r) =>
            r.idRubro === editingRubro.idRubro
              ? { ...r, topeMensualPyg: nuevoTope, observaciones: obsStr.trim() }
              : r
          );
        } else {
          const mover = parseAmountInput(montoMoverStr, 'PYG');
          const orig = updatedRubros.find((r) => r.idRubro === rubroOrigenId);
          if (!orig || mover <= 0) {
            setEditError('Elegí un rubro origen y un monto mayor a 0.');
            return;
          }
          const movReal = Math.min(orig.topeMensualPyg, mover);
          updatedRubros = updatedRubros.map((r) => {
            if (r.idRubro === orig.idRubro) {
              return { ...r, topeMensualPyg: Math.max(0, r.topeMensualPyg - movReal) };
            }
            if (r.idRubro === editingRubro.idRubro) {
              return { ...r, topeMensualPyg: r.topeMensualPyg + movReal };
            }
            return r;
          });
        }
        const ingresoPlan =
          parseAmountInput(ingresoPlanStr, 'PYG') || resumen.ingresoTotalDisponible;
        await guardarPlanMes({
          mes: mesSeleccionado,
          estado: (data?.estadoMes as any) || 'BORRADOR',
          ingresoEsperadoPyg: ingresoPlan,
          rubros: updatedRubros.map((r) => ({
            idRubro: r.idRubro,
            tipoGasto: r.tipoGasto,
            categoriaMacro: r.categoriaMacro,
            subcategoria: r.subcategoria,
            topeMensualPyg: r.topeMensualPyg,
            observaciones: r.observaciones,
          })),
        });
      }
      setEditingRubro(null);
    } catch (err: any) {
      setEditError(err?.message || 'Error al actualizar el rubro.');
    }
  };

  const [statusFeedback, setStatusFeedback] = useState<{
    tone: 'emerald' | 'danger';
    title: string;
    message: string;
  } | null>(null);

  const handleSaveMonthPlan = async (activarEnHojaPrincipal: boolean) => {
    try {
      const ingresoPlan =
        parseAmountInput(ingresoPlanStr, 'PYG') || resumen.ingresoTotalDisponible;
      await guardarPlanMes({
        mes: mesSeleccionado,
        estado: activarEnHojaPrincipal ? 'ACTIVO' : ((data?.estadoMes as any) || 'BORRADOR'),
        ingresoEsperadoPyg: ingresoPlan,
        activarEnHojaPrincipal,
        rubros: allRubrosFlat.map((r) => ({
          idRubro: r.idRubro,
          tipoGasto: r.tipoGasto,
          categoriaMacro: r.categoriaMacro,
          subcategoria: r.subcategoria,
          topeMensualPyg: r.topeMensualPyg,
          observaciones: r.observaciones,
        })),
      });
      const title = activarEnHojaPrincipal ? '¡Mes Activado!' : '¡Plan Guardado!';
      const message = activarEnHojaPrincipal
        ? `${formatMonthLabel(mesSeleccionado)} pasó a ser tu presupuesto activo en la hoja principal.`
        : `Se guardó el borrador de ${formatMonthLabel(mesSeleccionado)} sin modificar tu mes actual.`;
      if (Platform.OS !== 'web') {
        Alert.alert(title, message);
      } else {
        setStatusFeedback({ tone: 'emerald', title, message });
      }
    } catch (err: any) {
      const message = err?.message || 'No se pudo guardar el plan del mes.';
      if (Platform.OS !== 'web') {
        Alert.alert('Error', message);
      } else {
        setStatusFeedback({ tone: 'danger', title: 'Error', message });
      }
    }
  };

  const actions: ActionItem[] = [
    {
      id: 'distribuir',
      label: 'Distribuir',
      lucideIcon: ArrowRightLeft,
      onPress: () => setShowDistribuir(true),
    },
    {
      id: 'simular',
      label: 'Simular Cuota',
      lucideIcon: Calculator,
      onPress: () => router.push('/v2/simulador'),
    },
    {
      id: 'entidades',
      label: 'Entidades',
      lucideIcon: PieChart,
      onPress: () => router.push('/v2/dashboard'),
    },
    {
      id: 'volver',
      label: 'Resumen',
      lucideIcon: ArrowLeft,
      onPress: () => router.push('/(tabs)/resumen'),
    },
  ];

  return (
    <BaseContainerTemplate
      title="Presupuesto Base Cero"
      balanceSubtitle="INGRESO TOTAL ADMINISTRADO"
      balanceAmount={resumen.ingresoTotalDisponible}
      balanceCurrency="PYG"
      heroSecondaryLeftLabel="Salario Neto Propio"
      heroSecondaryLeftValue={resumen.salarioNetoPropio}
      heroSecondaryRightLabel="Gastos Fijos Propios"
      heroSecondaryRightValue={resumen.gastosFijosPropios}
      heroFooterSlot={
        data?.bloques ? (
          <View style={styles.heroTriGrid}>
            {(
              [
                { key: 'FIJO' as TipoGastoV2, title: 'FIJOS (Basa)', sub: 'Disp' },
                { key: 'VARIABLE' as TipoGastoV2, title: 'VARIABLES (Conti)', sub: 'Queda' },
                { key: 'AHORRO_PATRIMONIO' as TipoGastoV2, title: 'AHORRO (Univ.)', sub: 'Meta' },
              ]
            ).map((col) => {
              const b = data?.bloques?.[col.key] || EMPTY_BLOQUE;
              const isOver = col.key !== 'AHORRO_PATRIMONIO' && (b.disponibleTotal < 0 || (b.porcentajeUso || 0) > 100);
              const subVal = col.key === 'AHORRO_PATRIMONIO' ? b.topeTotal : b.disponibleTotal;
              return (
                <TouchableOpacity
                  key={col.key}
                  activeOpacity={0.75}
                  onPress={() => setPilarActivo(col.key)}
                  style={[
                    styles.heroTriCol,
                    pilarActivo === col.key && styles.heroTriColActive,
                  ]}
                >
                  <BankingText variant="caption" style={{ color: '#BFDBFE', fontSize: 10 }} numberOfLines={1}>
                    {col.title}
                  </BankingText>
                  <Money
                    value={b.topeTotal}
                    currency="PYG"
                    variant="captionMedium"
                    style={{ color: '#FFFFFF', fontWeight: '800', marginTop: 2 }}
                  />
                  <BankingText
                    variant="caption"
                    style={{
                      color: isOver ? '#FCA5A5' : '#6EE7B7',
                      fontSize: 10,
                      fontWeight: '700',
                      marginTop: 2,
                    }}
                    numberOfLines={1}
                  >
                    {col.sub}: {formatMoney(subVal, 'PYG')}
                  </BankingText>
                </TouchableOpacity>
              );
            })}
          </View>
        ) : undefined
      }
      showPrivacyToggle
      actions={actions}
      isLoadingHero={isLoading}
      isRefreshing={isRefetching}
      onRefresh={refetch}
    >
      {/* Selector de Mes (Cerrado / Activo / Borrador) */}
      {statusFeedback && (
        <Card
          variant="subtle"
          style={{
            padding: 12,
            marginBottom: 12,
            borderWidth: 1,
            borderColor:
              statusFeedback.tone === 'emerald' ? theme.colors.emerald : theme.colors.danger,
          }}
        >
          <BankingText variant="captionMedium" tone={statusFeedback.tone} style={{ fontWeight: '700' }}>
            {statusFeedback.title}
          </BankingText>
          <BankingText variant="caption" tone="soft" style={{ marginTop: 2 }}>
            {statusFeedback.message}
          </BankingText>
        </Card>
      )}
      <Card variant="surface" style={styles.monthBar}>
        <TouchableOpacity
          onPress={() => setMesSeleccionado((prev) => shiftMonthYM(prev, -1))}
          style={styles.monthNavBtn}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <ChevronLeft size={20} color={theme.colors.ink} />
        </TouchableOpacity>

        <View style={{ alignItems: 'center', flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Calendar size={14} color={theme.colors.primary} />
            <BankingText variant="bodySemibold" tone="ink">
              {formatMonthLabel(mesSeleccionado)}
            </BankingText>
          </View>
          <BankingText
            variant="captionMedium"
            tone={
              estadoMesDisplay === 'ACTIVO'
                ? 'emerald'
                : estadoMesDisplay === 'BORRADOR'
                ? 'cobalt'
                : 'muted'
            }
            style={{ fontSize: 10, fontWeight: '700', marginTop: 2 }}
          >
            {estadoMesDisplay}
            {data?.tienePlanGuardado ? ' • PLAN GUARDADO' : ''}
          </BankingText>
        </View>

        <TouchableOpacity
          onPress={() => setMesSeleccionado((prev) => shiftMonthYM(prev, 1))}
          style={styles.monthNavBtn}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <ChevronRight size={20} color={theme.colors.ink} />
        </TouchableOpacity>
      </Card>

      {error && (
        <Card
          variant="surface"
          style={[
            styles.errorBanner,
            { backgroundColor: theme.colors.dangerSoft, borderColor: theme.colors.danger },
          ]}
        >
          <BankingText variant="captionMedium" tone="danger" style={{ flex: 1 }}>
            {(error as any)?.message || 'Error al cargar Presupuesto Base Cero'}
          </BankingText>
          <TouchableOpacity
            style={[styles.retryBtn, { backgroundColor: theme.colors.danger }]}
            onPress={() => refetch()}
          >
            <BankingText variant="captionMedium" style={{ color: '#FFFFFF', fontWeight: '700' }}>
              Reintentar
            </BankingText>
          </TouchableOpacity>
        </Card>
      )}

      {isLoading && !data ? (
        <Card variant="surface">
          <SkeletonList rows={6} />
        </Card>
      ) : data ? (
        <>
          {/* Planificador de Ingreso para mes distinto al principal */}
          {!isHojaPrincipalMes && (
            <Card variant="subtle" style={[styles.saludCard, { padding: 14 }]}>
              <BankingText variant="label" tone="muted" style={{ marginBottom: 6 }}>
                PLANIFICACIÓN DE {formatMonthLabel(mesSeleccionado).toUpperCase()}
              </BankingText>
              <TextInput
                value={ingresoPlanStr}
                onChangeText={(txt) => setIngresoPlanStr(formatAmountInputLive(txt, 'PYG'))}
                keyboardType="numeric"
                placeholder="Ingreso esperado total (PYG)"
                placeholderTextColor={theme.colors.inkMuted}
                style={[
                  styles.modalInput,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.line,
                    color: theme.colors.ink,
                    marginBottom: 10,
                  },
                ]}
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <SecureButton
                    title="Guardar Borrador"
                    variant="secondary"
                    onPress={() => handleSaveMonthPlan(false)}
                    loading={isSavingPlanMes}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <SecureButton
                    title="Activar Mes"
                    onPress={() => handleSaveMonthPlan(true)}
                    loading={isSavingPlanMes}
                  />
                </View>
              </View>
            </Card>
          )}

          {/* Tarjeta de Salud Salarial & Fondeo de Terceros */}
          <Card variant="surface" style={styles.saludCard}>
            <View style={styles.saludRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                <IconBadge icon={Users} tone={ratioTone} boxSize={38} size={18} style={{ marginRight: 10 }} />
                <View style={{ flex: 1 }}>
                  <BankingText variant="bodySemibold" tone="ink">
                    Ratio de Gastos Fijos Propios
                  </BankingText>
                  <BankingText variant="caption" tone="soft">
                    Incluye fondeo externo (Mamá): {formatMoney(resumen.fondeoTerceros, 'PYG')}
                  </BankingText>
                </View>
              </View>

              <View
                style={[
                  styles.ratioBadge,
                  {
                    backgroundColor:
                      ratioTone === 'emerald'
                        ? theme.colors.emeraldSoft
                        : ratioTone === 'warning'
                        ? theme.colors.warningSoft
                        : theme.colors.dangerSoft,
                    borderColor:
                      ratioTone === 'emerald'
                        ? theme.colors.emerald
                        : ratioTone === 'warning'
                        ? theme.colors.warning
                        : theme.colors.danger,
                  },
                ]}
              >
                <BankingText variant="bodySemibold" tone={ratioTone}>
                  {resumen.ratioFijosPropiosPct.toFixed(1)}%
                </BankingText>
                <BankingText variant="captionMedium" tone={ratioTone} style={{ fontSize: 10 }}>
                  {ratioLabel}
                </BankingText>
              </View>
            </View>
          </Card>

          {/* Banner Base Cero (Por Asignar) */}
          <Card
            variant="surface"
            style={[
              styles.saludCard,
              {
                borderColor:
                  porAsignarPyg === 0
                    ? theme.colors.emerald
                    : porAsignarPyg > 0
                    ? theme.colors.primary
                    : theme.colors.danger,
                borderWidth: 1,
                marginBottom: 18,
              },
            ]}
          >
            <View style={styles.saludRow}>
              <View style={{ flex: 1 }}>
                <BankingText variant="label" tone="muted">
                  BALANCE BASE CERO (POR ASIGNAR)
                </BankingText>
                <BankingText variant="caption" tone="soft" style={{ marginTop: 2 }}>
                  Asignado: {formatMoney(totalAsignadoTopes, 'PYG')} de{' '}
                  {formatMoney(resumen.ingresoTotalDisponible, 'PYG')}
                </BankingText>
              </View>
              <Money
                value={porAsignarPyg}
                currency="PYG"
                variant="bodySemibold"
                tone={porAsignarPyg < 0 ? 'danger' : 'emerald'}
              />
            </View>
          </Card>

          {/* Selector de los 3 Pilares (50 / 30 / 20) */}
          <SectionHeader title="PILARES DEL PRESUPUESTO (50 / 30 / 20)" />
          <View style={styles.pilaresList}>
            {PILARES.map((pilar) => {
              const bloque = data?.bloques?.[pilar.key] || EMPTY_BLOQUE;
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
                  activeOpacity={0.8}
                  onPress={() => setPilarActivo(pilar.key)}
                  style={[
                    styles.pilarCard,
                    {
                      backgroundColor: theme.colors.surface,
                      borderColor: isOver
                        ? theme.colors.danger
                        : active
                        ? theme.colors.navy
                        : theme.colors.line,
                      borderWidth: active ? 2 : 1,
                    },
                  ]}
                >
                  <View style={styles.pilarHeader}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <IconBadge
                        icon={pilar.icon}
                        tone={isOver ? 'danger' : pilar.tone}
                        boxSize={32}
                        size={16}
                        style={{ marginRight: 10 }}
                      />
                      <BankingText variant="bodySemibold" tone="ink">
                        {pilar.label}
                      </BankingText>
                    </View>
                    <BankingText variant="bodySemibold" tone={isOver ? 'danger' : active ? 'cobalt' : 'soft'}>
                      {bloque.porcentajeUso.toFixed(1)}%
                    </BankingText>
                  </View>

                  <View style={[styles.progressTrack, { backgroundColor: theme.colors.surfaceSubtle }]}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${pct}%`,
                          backgroundColor: barColor,
                        },
                      ]}
                    />
                  </View>

                  <View style={styles.pilarFooter}>
                    <BankingText variant="caption" tone="soft">
                      {formatMoney(bloque.ejecutadoTotal, 'PYG')} de {formatMoney(bloque.topeTotal, 'PYG')}
                    </BankingText>
                    <BankingText variant="captionMedium" tone={isOver ? 'danger' : 'emerald'}>
                      Disp: {formatMoney(bloque.disponibleTotal, 'PYG')}
                    </BankingText>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Detalle de Rubros del Pilar Seleccionado */}
          <SectionHeader
            title={`DETALLE: ${PILARES.find((p) => p.key === pilarActivo)?.label.toUpperCase()}`}
            actionText="Tocar rubro para editar"
          />
          {bloqueSeleccionado && bloqueSeleccionado.rubros.length > 0 ? (
            <Card variant="surface">
              {bloqueSeleccionado.rubros.map((rubro, idx) => (
                <RubroRow
                  key={rubro.idRubro}
                  rubro={rubro}
                  isLast={idx === bloqueSeleccionado.rubros.length - 1}
                  onPress={() => openEditModal(rubro)}
                />
              ))}
            </Card>
          ) : (
            <Card variant="surface">
              <EmptyState
                title="Sin rubros en este pilar"
                description="No hay rubros computables registrados bajo esta categoría."
              />
            </Card>
          )}
        </>
      ) : null}

      {/* Modal de Edición / Reasignación de Rubro */}
      <Modal
        visible={!!editingRubro}
        transparent
        animationType={isWide ? 'fade' : 'slide'}
        onRequestClose={() => setEditingRubro(null)}
      >
        <KeyboardAvoidingView
          style={[styles.modalOverlay, isWide && { justifyContent: 'center', alignItems: 'center', padding: 20 }]}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View
            style={[
              styles.modalCard,
              { backgroundColor: theme.colors.surface },
              isWide && { width: '100%', maxWidth: sheetMaxWidth, borderRadius: 20 },
            ]}
          >
            <View style={[styles.modalHeader, { borderBottomColor: theme.colors.line }]}>
              <View style={{ flex: 1 }}>
                <BankingText variant="title" tone="ink" numberOfLines={1}>
                  {editingRubro?.subcategoria}
                </BankingText>
                <BankingText variant="caption" tone="soft">
                  {editingRubro?.categoriaMacro} • Ejecutado:{' '}
                  {formatMoney(editingRubro?.ejecutadoMesPyg || 0, 'PYG')}
                </BankingText>
              </View>
              <TouchableOpacity onPress={() => setEditingRubro(null)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <X size={22} color={theme.colors.inkSoft} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={{ padding: 18 }} keyboardShouldPersistTaps="handled">
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
                <Chip
                  label="Editar Tope"
                  icon={Pencil}
                  selected={editMode === 'editar'}
                  onPress={() => setEditMode('editar')}
                  style={{ flex: 1 }}
                />
                <Chip
                  label="Mover de otro Rubro"
                  icon={ArrowRightLeft}
                  selected={editMode === 'reasignar'}
                  onPress={() => setEditMode('reasignar')}
                  style={{ flex: 1 }}
                />
              </View>

              {editMode === 'editar' ? (
                <>
                  <AmountInput
                    value={nuevoTopeStr}
                    onChangeValue={setNuevoTopeStr}
                    currency="PYG"
                    accountName="Nuevo Tope Mensual"
                  />

                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 12 }}>
                    {[50000, 100000, -50000].map((delta) => (
                      <Chip
                        key={delta}
                        label={`${delta > 0 ? '+' : ''}${(delta / 1000).toFixed(0)}k`}
                        onPress={() => {
                          const cur = parseAmountInput(nuevoTopeStr, 'PYG');
                          const next = Math.max(0, cur + delta);
                          setNuevoTopeStr(formatAmountInputLive(String(next), 'PYG'));
                        }}
                      />
                    ))}
                    {editingRubro && editingRubro.ejecutadoMesPyg > 0 && (
                      <Chip
                        label="Igualar a ejecutado"
                        onPress={() =>
                          setNuevoTopeStr(
                            formatAmountInputLive(String(editingRubro.ejecutadoMesPyg), 'PYG')
                          )
                        }
                      />
                    )}
                  </ScrollView>

                  <BankingText variant="label" tone="muted" style={{ marginBottom: 6 }}>
                    OBSERVACIONES
                  </BankingText>
                  <TextInput
                    value={obsStr}
                    onChangeText={setObsStr}
                    placeholder="Opcional..."
                    placeholderTextColor={theme.colors.inkMuted}
                    style={[
                      styles.modalInput,
                      {
                        backgroundColor: theme.colors.canvas,
                        borderColor: theme.colors.line,
                        color: theme.colors.ink,
                      },
                    ]}
                  />
                </>
              ) : (
                <>
                  <PickerCard
                    label="SACAR SALDO DEL RUBRO"
                    value={
                      rubroOrigenSeleccionado
                        ? `${rubroOrigenSeleccionado.subcategoria} (Tope: ${formatMoney(rubroOrigenSeleccionado.topeMensualPyg, 'PYG')})`
                        : ''
                    }
                    placeholder="Elegir rubro de origen..."
                    lucideIcon={ArrowRightLeft}
                    onPress={() => setShowOrigenPicker(true)}
                  />

                  <AmountInput
                    value={montoMoverStr}
                    onChangeValue={setMontoMoverStr}
                    currency="PYG"
                    accountName="Monto a Mover"
                  />

                  {rubroOrigenSeleccionado && parseAmountInput(montoMoverStr, 'PYG') > 0 && (
                    <Card variant="subtle" style={{ padding: 12, marginTop: 10 }}>
                      <BankingText variant="caption" tone="soft">
                        {rubroOrigenSeleccionado.subcategoria} pasará a{' '}
                        {formatMoney(
                          Math.max(
                            0,
                            rubroOrigenSeleccionado.topeMensualPyg -
                              parseAmountInput(montoMoverStr, 'PYG')
                          ),
                          'PYG'
                        )}{' '}
                        y {editingRubro?.subcategoria} a{' '}
                        {formatMoney(
                          (editingRubro?.topeMensualPyg || 0) +
                            Math.min(
                              rubroOrigenSeleccionado.topeMensualPyg,
                              parseAmountInput(montoMoverStr, 'PYG')
                            ),
                          'PYG'
                        )}
                        .
                      </BankingText>
                    </Card>
                  )}
                </>
              )}

              {editError ? (
                <BankingText variant="captionMedium" tone="danger" style={{ marginTop: 10 }}>
                  {editError}
                </BankingText>
              ) : null}

              <View style={{ marginTop: 16 }}>
                <SecureButton
                  title={editMode === 'editar' ? 'Guardar Tope' : 'Confirmar Movimiento'}
                  onPress={handleSaveEdit}
                  loading={isUpdatingRubro || isSavingPlanMes}
                />
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>

        <BottomSheetPicker
          visible={showOrigenPicker}
          onClose={() => setShowOrigenPicker(false)}
          title="Elegir Rubro Origen"
          sections={origenRubroSections}
          selectedId={rubroOrigenId}
          onSelect={(it) => setRubroOrigenId(it.id)}
        />
      </Modal>
      <ModalDistribuirSalario
        visible={showDistribuir}
        onClose={() => setShowDistribuir(false)}
        salarioSugerido={resumen.salarioNetoPropio}
        fijosPropiosV2={resumen.gastosFijosPropios}
        ahorroTopeV2={data?.bloques?.AHORRO_PATRIMONIO?.topeTotal || 0}
      />
    </BaseContainerTemplate>
  );
}

function RubroRow({
  rubro,
  isLast,
  onPress,
}: {
  rubro: RubroPresupuestoV2;
  isLast: boolean;
  onPress: () => void;
}) {
  const { theme } = useTheme();
  const CatIcon = getCategoryIcon(rubro.categoriaMacro, rubro.subcategoria);
  const cleanEstado = cleanEstadoText(rubro.estado);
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
    <TouchableOpacity
      activeOpacity={0.75}
      onPress={onPress}
      style={[
        styles.rubroRow,
        !isLast && { borderBottomWidth: 1, borderBottomColor: theme.colors.line },
      ]}
    >
      <View style={styles.rubroTop}>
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
          style={[
            styles.estadoBadge,
            {
              backgroundColor: theme.colors.surfaceSubtle,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
            },
          ]}
        >
          <StatusIcon size={12} color={statusColor} />
          <BankingText variant="captionMedium" tone={tone} style={{ fontSize: 10, fontWeight: '700' }}>
            {cleanEstado}
          </BankingText>
        </View>
      </View>

      <View style={styles.rubroBottom}>
        <BankingText variant="caption" tone="soft">
          Ejecutado: {formatMoney(rubro.ejecutadoMesPyg, 'PYG')} / {formatMoney(rubro.topeMensualPyg, 'PYG')}
        </BankingText>
        <Money
          value={rubro.disponiblePyg}
          currency="PYG"
          variant="captionMedium"
          tone={rubro.disponiblePyg < 0 ? 'danger' : 'emerald'}
        />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderWidth: 1,
    marginBottom: 14,
    gap: 10,
  },
  retryBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  saludCard: {
    padding: 14,
    marginBottom: 18,
  },
  saludRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ratioBadge: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: 'center',
    marginLeft: 10,
  },
  pilaresList: {
    gap: 10,
    marginBottom: 20,
  },
  pilarCard: {
    borderRadius: 14,
    padding: 14,
  },
  pilarHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  pilarFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rubroRow: {
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  rubroTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  estadoBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  rubroBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingLeft: 46,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '85%',
    paddingBottom: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  modalInput: {
    height: 48,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  monthBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 14,
  },
  monthNavBtn: {
    padding: 6,
    borderRadius: 8,
  },
  heroTriGrid: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.16)',
  },
  heroTriCol: {
    flex: 1,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  heroTriColActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.35)',
  },
});
