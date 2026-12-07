import React, { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  StyleSheet,
  Switch,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { BaseContainerTemplate, ActionItem } from '../../src/templates/BaseContainerTemplate';
import {
  BankingText,
  Money,
  Card,
  SectionHeader,
  IconBadge,
  SecureButton,
  SkeletonList,
  EmptyState,
} from '../../src/components/ui';
import { useTheme } from '../../src/context/ThemeContext';
import { usePrivacy } from '../../src/context/PrivacyContext';
import { useCategorias } from '../../src/hooks/useCategorias';
import { PlanRubroDraft, usePlanPresupuesto } from '../../src/hooks/usePlanPresupuesto';
import { TipoPresupuesto } from '../../src/types/domain';
import { formatAmountInputLive, formatMoney, parseAmountInput } from '../../src/utils/formatters';
import { getCategoryIcon } from '../../src/utils/icons';
import {
  ArrowLeft,
  PlusCircle,
  RotateCcw,
  CalendarClock,
  Users,
  Pencil,
  Sparkles,
  CheckCircle2,
  X,
  UploadCloud,
} from 'lucide-react-native';

type PlanFilter = 'todos' | 'fijos' | 'variables' | 'modificados';

export default function PlanificarPresupuestoScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const { hidden } = usePrivacy();
  const { macrosGasto } = useCategorias();

  const {
    monthLabel,
    monthName,
    ingresoEsperado,
    defaultIngreso,
    rubros,
    totalPlanificado,
    totalFijos,
    totalVariables,
    resultadoProyectado,
    ratioFijosPct,
    cambiosCount,
    isLoading,
    isApplying,
    applyProgress,
    setIngresoEsperado,
    updateRubroLimite,
    toggleRubroActivo,
    addRubroDraft,
    resetFromCurrentMonth,
    applyPlanToSheets,
  } = usePlanPresupuesto();

  const [filter, setFilter] = useState<PlanFilter>('todos');

  // Modal editar ingreso esperado
  const [ingresoModalVisible, setIngresoModalVisible] = useState(false);
  const [ingresoInputStr, setIngresoInputStr] = useState('');

  // Modal editar monto de un rubro
  const [editingRubro, setEditingRubro] = useState<PlanRubroDraft | null>(null);
  const [editLimiteStr, setEditLimiteStr] = useState('');

  // Modal agregar rubro especial
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [newTipo, setNewTipo] = useState<TipoPresupuesto>('Variable');
  const [newMacro, setNewMacro] = useState(macrosGasto[0] || 'Regalo');
  const [newSub, setNewSub] = useState('');
  const [newLimiteStr, setNewLimiteStr] = useState('');
  const [newDiaStr, setNewDiaStr] = useState('5');

  // Modal confirmación aplicar a Google Sheets
  const [confirmApplyVisible, setConfirmApplyVisible] = useState(false);

  const esSuperavit = resultadoProyectado >= 0;
  const ratioTone: 'emerald' | 'warning' | 'danger' =
    ratioFijosPct <= 50 ? 'emerald' : ratioFijosPct <= 60 ? 'warning' : 'danger';
  const ratioLabel =
    ratioFijosPct <= 50 ? 'Saludable' : ratioFijosPct <= 60 ? 'Precaución' : 'Riesgo';

  const filteredRubros = useMemo(() => {
    return rubros.filter((r) => {
      if (filter === 'fijos') return r.tipoPresupuesto === 'Fijo';
      if (filter === 'variables') return r.tipoPresupuesto === 'Variable';
      if (filter === 'modificados') {
        return r.esNuevo || !r.activo || r.limite !== r.limiteOriginal;
      }
      return true;
    });
  }, [rubros, filter]);

  const openIngresoModal = () => {
    setIngresoInputStr(formatAmountInputLive(String(ingresoEsperado || ''), 'PYG'));
    setIngresoModalVisible(true);
  };

  const openEditRubro = (item: PlanRubroDraft) => {
    setEditingRubro(item);
    setEditLimiteStr(formatAmountInputLive(String(item.limite || ''), 'PYG'));
  };

  const saveEditRubro = () => {
    if (!editingRubro) return;
    const val = parseAmountInput(editLimiteStr, 'PYG');
    updateRubroLimite(editingRubro.draftId, val);
    setEditingRubro(null);
  };

  const handleSaveNewRubro = () => {
    const val = parseAmountInput(newLimiteStr, 'PYG');
    if (val <= 0 || !newMacro.trim()) return;
    addRubroDraft({
      categoriaMacro: newMacro.trim(),
      subcategoria: newSub.trim() || 'TODAS',
      tipoPresupuesto: newTipo,
      limite: val,
      diaVencimiento: Number(newDiaStr) || 5,
    });
    setNewSub('');
    setNewLimiteStr('');
    setAddModalVisible(false);
  };

  const [statusFeedback, setStatusFeedback] = useState<{
    tone: 'emerald' | 'danger';
    title: string;
    message: string;
  } | null>(null);

  const handleConfirmApply = async () => {
    try {
      const res = await applyPlanToSheets();
      setConfirmApplyVisible(false);
      const title = `¡Plan de ${monthName} Aplicado!`;
      const message = `Se sincronizaron ${res.applied} rubros con tu presupuesto en Google Sheets.`;
      if (Platform.OS !== 'web') {
        Alert.alert(title, message);
      } else {
        setStatusFeedback({ tone: 'emerald', title, message });
      }
    } catch (err: any) {
      const message = err?.message || 'No se pudo sincronizar con Google Sheets.';
      if (Platform.OS !== 'web') {
        Alert.alert('Error al aplicar', message);
      } else {
        setStatusFeedback({ tone: 'danger', title: 'Error al aplicar', message });
      }
    }
  };

  const actions: ActionItem[] = [
    {
      id: 'volver',
      label: 'Volver',
      lucideIcon: ArrowLeft,
      onPress: () => router.back(),
    },
    {
      id: 'nuevo_rubro',
      label: '+ Rubro',
      lucideIcon: PlusCircle,
      onPress: () => setAddModalVisible(true),
    },
    {
      id: 'reiniciar',
      label: 'Reiniciar',
      lucideIcon: RotateCcw,
      onPress: () => {
        resetFromCurrentMonth();
      },
    },
  ];

  const toApplyCount = rubros.filter(
    (r) => r.activo && (r.esNuevo || r.limite !== r.limiteOriginal)
  ).length;

  return (
    <BaseContainerTemplate
      title={`Plan ${monthLabel}`}
      balanceSubtitle={
        esSuperavit
          ? `SUPERÁVIT PROYECTADO (${monthName.toUpperCase()})`
          : `DÉFICIT PLANIFICADO (${monthName.toUpperCase()})`
      }
      balanceAmount={Math.abs(resultadoProyectado)}
      balanceCurrency="PYG"
      heroSecondaryLeftLabel="Ingreso Esperado"
      heroSecondaryLeftValue={ingresoEsperado}
      heroSecondaryRightLabel="Total Planificado"
      heroSecondaryRightValue={totalPlanificado}
      showPrivacyToggle
      actions={actions}
      isLoadingHero={isLoading}
    >
      {/* Banner informativo de Borrador Aislado */}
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
      <Card
        variant="subtle"
        style={{
          padding: 12,
          marginBottom: 12,
          flexDirection: 'row',
          alignItems: 'center',
        }}
      >
        <IconBadge icon={CalendarClock} tone="cobalt" boxSize={32} size={16} style={{ marginRight: 10 }} />
        <View style={{ flex: 1 }}>
          <BankingText variant="captionMedium" tone="ink" style={{ fontWeight: '700' }}>
            Modo Borrador — Tu mes actual sigue intacto
          </BankingText>
          <BankingText variant="caption" tone="soft" style={{ fontSize: 11.5 }}>
            Editá tranquilo tus límites de {monthName}. Solo impactan en Google Sheets al tocar Aplicar.
          </BankingText>
        </View>
      </Card>

      {/* Tarjeta de Ingreso Esperado + Ratio 50/30/20 en una fila limpia */}
      <View style={styles.kpiGrid}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={openIngresoModal}
          style={[
            styles.kpiCard,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.line,
              borderWidth: 1,
            },
          ]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
            <BankingText variant="label" tone="muted" numberOfLines={1}>
              INGRESO BASE
            </BankingText>
            <Pencil size={12} color={theme.colors.navy} />
          </View>
          <Money
            value={ingresoEsperado}
            currency="PYG"
            variant="amountKPI"
            tone="emerald"
          />
          <BankingText variant="caption" tone="muted" numberOfLines={1} style={{ marginTop: 2 }}>
            Tocá para ajustar
          </BankingText>
        </TouchableOpacity>

        <View
          style={[
            styles.kpiCard,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.line,
              borderWidth: 1,
            },
          ]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
              <IconBadge icon={Users} tone={ratioTone} boxSize={22} size={11} style={{ marginRight: 5 }} />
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
          <BankingText variant="amountKPI" tone={ratioTone}>
            {ratioFijosPct.toFixed(1)}%
          </BankingText>
          <BankingText variant="caption" tone="muted" numberOfLines={1} style={{ marginTop: 2 }}>
            Fijos: {hidden ? '••••••' : formatMoney(totalFijos, 'PYG')}
          </BankingText>
        </View>
      </View>

      {/* Distribución rápida Fijos vs Variables */}
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
        <Card variant="surface" style={{ flex: 1, paddingVertical: 8, paddingHorizontal: 12 }}>
          <BankingText variant="caption" tone="muted" style={{ fontSize: 11 }}>
            Fijos Planificados
          </BankingText>
          <Money value={totalFijos} currency="PYG" variant="bodySemibold" tone="ink" />
        </Card>
        <Card variant="surface" style={{ flex: 1, paddingVertical: 8, paddingHorizontal: 12 }}>
          <BankingText variant="caption" tone="muted" style={{ fontSize: 11 }}>
            Variables Planificados
          </BankingText>
          <Money value={totalVariables} currency="PYG" variant="bodySemibold" tone="ink" />
        </Card>
      </View>

      {/* Filtros rápidos de la lista editable */}
      <SectionHeader
        title={`RUBROS DE ${monthName.toUpperCase()} (${filteredRubros.length})`}
        actionText="Tocá un monto para editar"
      />

      <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
        {(
          [
            { key: 'todos' as const, label: `Todos (${rubros.length})` },
            { key: 'fijos' as const, label: `Fijos (${rubros.filter((r) => r.tipoPresupuesto === 'Fijo').length})` },
            { key: 'variables' as const, label: `Var. (${rubros.filter((r) => r.tipoPresupuesto === 'Variable').length})` },
            { key: 'modificados' as const, label: `Cambios (${cambiosCount})` },
          ]
        ).map((f) => {
          const active = filter === f.key;
          return (
            <TouchableOpacity
              key={f.key}
              activeOpacity={0.8}
              onPress={() => setFilter(f.key)}
              style={{
                flex: 1,
                paddingVertical: 6,
                paddingHorizontal: 4,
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
                  fontSize: 11,
                }}
              >
                {f.label}
              </BankingText>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Lista Compacta Editable (2 líneas) */}
      {isLoading ? (
        <Card variant="surface" style={{ marginBottom: 18 }}>
          <SkeletonList rows={6} />
        </Card>
      ) : filteredRubros.length === 0 ? (
        <Card variant="surface" style={{ marginBottom: 18 }}>
          <EmptyState
            title="Sin rubros en este filtro"
            description="Cambiá el filtro o agregá un rubro nuevo con '+ Rubro'."
          />
        </Card>
      ) : (
        <Card variant="surface" style={{ marginBottom: 18, paddingVertical: 4, paddingHorizontal: 14 }}>
          {filteredRubros.map((item, idx) => {
            const hasSub =
              item.subcategoria &&
              item.subcategoria !== 'TODAS' &&
              item.subcategoria.toLowerCase() !== item.categoriaMacro.toLowerCase();
            const title = hasSub ? item.subcategoria : item.categoriaMacro;
            const CatIcon = getCategoryIcon(item.categoriaMacro, item.subcategoria);
            const diff = item.limite - item.limiteOriginal;
            const isModified = !item.esNuevo && diff !== 0;

            return (
              <View
                key={item.draftId}
                style={[
                  styles.rubroRow,
                  idx < filteredRubros.length - 1 && {
                    borderBottomWidth: 1,
                    borderBottomColor: theme.colors.line,
                  },
                  !item.activo && { opacity: 0.48 },
                ]}
              >
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => openEditRubro(item)}
                  style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 }}
                >
                  <IconBadge
                    icon={CatIcon}
                    tone={item.esNuevo ? 'emerald' : isModified ? 'warning' : 'cobalt'}
                    boxSize={34}
                    size={16}
                    style={{ marginRight: 10 }}
                  />
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                      <BankingText variant="bodySemibold" tone="ink" numberOfLines={1} style={{ flexShrink: 1 }}>
                        {title}
                      </BankingText>
                      {item.esNuevo && (
                        <View style={[styles.tagPill, { backgroundColor: theme.colors.emeraldSoft }]}>
                          <BankingText variant="captionMedium" tone="emerald" style={{ fontSize: 9.5, fontWeight: '700' }}>
                            Nuevo
                          </BankingText>
                        </View>
                      )}
                      {isModified && (
                        <View style={[styles.tagPill, { backgroundColor: theme.colors.warningSoft }]}>
                          <BankingText variant="captionMedium" tone="warning" style={{ fontSize: 9.5, fontWeight: '700' }}>
                            {diff > 0 ? `+${formatMoney(diff, 'PYG')}` : formatMoney(diff, 'PYG')}
                          </BankingText>
                        </View>
                      )}
                    </View>
                    <BankingText variant="caption" tone="muted" numberOfLines={1} style={{ fontSize: 11.5 }}>
                      {item.tipoPresupuesto === 'Fijo'
                        ? `Fijo (Día ${item.diaVencimiento}) • ${item.categoriaMacro}`
                        : hasSub
                        ? `Variable • ${item.categoriaMacro}`
                        : 'Presupuesto Variable'}
                    </BankingText>
                  </View>
                </TouchableOpacity>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={() => openEditRubro(item)}
                    style={[
                      styles.amountPill,
                      {
                        backgroundColor: theme.colors.surfaceSubtle,
                        borderColor: isModified ? theme.colors.warning : theme.colors.line,
                      },
                    ]}
                  >
                    <Money
                      value={item.limite}
                      currency="PYG"
                      variant="captionMedium"
                      tone="ink"
                      style={{ fontWeight: '700' }}
                    />
                    <Pencil size={11} color={theme.colors.navy} style={{ marginLeft: 5 }} />
                  </TouchableOpacity>

                  <Switch
                    value={item.activo}
                    onValueChange={() => toggleRubroActivo(item.draftId)}
                    trackColor={{ false: theme.colors.line, true: theme.colors.emerald }}
                    thumbColor="#FFFFFF"
                  />
                </View>
              </View>
            );
          })}
        </Card>
      )}

      {/* Botón para aplicar cambios del borrador a Google Sheets */}
      <Card variant="surface" style={{ padding: 14, marginBottom: 32 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
          <IconBadge icon={CheckCircle2} tone={toApplyCount > 0 ? 'cobalt' : 'emerald'} boxSize={32} size={16} style={{ marginRight: 10 }} />
          <View style={{ flex: 1 }}>
            <BankingText variant="bodySemibold" tone="ink">
              {toApplyCount > 0
                ? `${toApplyCount} cambios listos para aplicar`
                : 'Plan sincronizado con tus valores actuales'}
            </BankingText>
            <BankingText variant="caption" tone="soft" style={{ fontSize: 11.5 }}>
              {applyProgress
                ? `Sincronizando ${applyProgress.done} de ${applyProgress.total} rubros...`
                : 'Aplicá este plan a Google Sheets cuando empiece el nuevo mes.'}
            </BankingText>
          </View>
        </View>

        <SecureButton
          title={
            isApplying
              ? `Aplicando (${applyProgress?.done || 0}/${applyProgress?.total || 0})...`
              : toApplyCount > 0
              ? `Aplicar ${toApplyCount} Cambios a Google Sheets`
              : 'Sin cambios pendientes por aplicar'
          }
          disabled={toApplyCount === 0 || isApplying}
          loading={isApplying}
          icon={<UploadCloud size={17} color={toApplyCount > 0 ? '#FFFFFF' : theme.colors.inkMuted} />}
          onPress={() => setConfirmApplyVisible(true)}
        />
      </Card>

      {/* MODAL 1: EDITAR INGRESO ESPERADO DEL PRÓXIMO MES */}
      <Modal visible={ingresoModalVisible} transparent animationType="fade" onRequestClose={() => setIngresoModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <Card variant="surface" style={[styles.modalCard, { borderColor: theme.colors.line }]}>
            <View style={styles.modalHeader}>
              <BankingText variant="title" tone="ink">
                Ingreso Esperado ({monthName})
              </BankingText>
              <TouchableOpacity onPress={() => setIngresoModalVisible(false)}>
                <X size={20} color={theme.colors.inkMuted} />
              </TouchableOpacity>
            </View>
            <TextInput
              value={ingresoInputStr}
              onChangeText={(t) => setIngresoInputStr(formatAmountInputLive(t, 'PYG'))}
              keyboardType="numeric"
              placeholder="Ej. 7.000.000"
              placeholderTextColor={theme.colors.inkMuted}
              style={[
                styles.modalInput,
                { backgroundColor: theme.colors.surfaceSubtle, borderColor: theme.colors.line, color: theme.colors.ink },
              ]}
            />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
              {[
                { label: 'Sueldo Actual', val: defaultIngreso },
                { label: '+ 500 mil', val: parseAmountInput(ingresoInputStr, 'PYG') + 500000 },
                { label: '+ 1 millón', val: parseAmountInput(ingresoInputStr, 'PYG') + 1000000 },
                { label: 'x2 (Aguinaldo)', val: defaultIngreso * 2 },
              ].map((chip) => (
                <TouchableOpacity
                  key={chip.label}
                  onPress={() => setIngresoInputStr(formatAmountInputLive(String(chip.val), 'PYG'))}
                  style={[styles.quickPill, { backgroundColor: theme.colors.surfaceSubtle, borderColor: theme.colors.line }]}
                >
                  <BankingText variant="captionMedium" tone="cobalt" style={{ fontSize: 11.5 }}>
                    {chip.label}
                  </BankingText>
                </TouchableOpacity>
              ))}
            </View>
            <SecureButton
              title="Guardar Ingreso Proyectado"
              onPress={() => {
                setIngresoEsperado(parseAmountInput(ingresoInputStr, 'PYG'));
                setIngresoModalVisible(false);
              }}
            />
          </Card>
        </View>
      </Modal>

      {/* MODAL 2: EDITAR MONTO DE UN RUBRO */}
      <Modal visible={!!editingRubro} transparent animationType="fade" onRequestClose={() => setEditingRubro(null)}>
        <View style={styles.modalOverlay}>
          <Card variant="surface" style={[styles.modalCard, { borderColor: theme.colors.line }]}>
            <View style={styles.modalHeader}>
              <BankingText variant="title" tone="ink" numberOfLines={1} style={{ flex: 1 }}>
                {editingRubro?.subcategoria !== 'TODAS' ? editingRubro?.subcategoria : editingRubro?.categoriaMacro}
              </BankingText>
              <TouchableOpacity onPress={() => setEditingRubro(null)}>
                <X size={20} color={theme.colors.inkMuted} />
              </TouchableOpacity>
            </View>
            <BankingText variant="caption" tone="soft" style={{ marginBottom: 10 }}>
              Mes actual: {formatMoney(editingRubro?.limiteOriginal || 0, 'PYG')}
            </BankingText>
            <TextInput
              value={editLimiteStr}
              onChangeText={(t) => setEditLimiteStr(formatAmountInputLive(t, 'PYG'))}
              keyboardType="numeric"
              style={[
                styles.modalInput,
                { backgroundColor: theme.colors.surfaceSubtle, borderColor: theme.colors.line, color: theme.colors.ink },
              ]}
            />
            <View style={{ flexDirection: 'row', gap: 6, marginBottom: 14 }}>
              {[
                { label: '-10%', fn: (v: number) => Math.round(v * 0.9) },
                { label: '-50k', fn: (v: number) => Math.max(0, v - 50000) },
                { label: '+50k', fn: (v: number) => v + 50000 },
                { label: '+10%', fn: (v: number) => Math.round(v * 1.1) },
              ].map((adj) => (
                <TouchableOpacity
                  key={adj.label}
                  onPress={() => {
                    const curr = parseAmountInput(editLimiteStr, 'PYG');
                    setEditLimiteStr(formatAmountInputLive(String(adj.fn(curr)), 'PYG'));
                  }}
                  style={[styles.quickPill, { flex: 1, alignItems: 'center', backgroundColor: theme.colors.surfaceSubtle, borderColor: theme.colors.line }]}
                >
                  <BankingText variant="captionMedium" tone="cobalt" style={{ fontWeight: '700' }}>
                    {adj.label}
                  </BankingText>
                </TouchableOpacity>
              ))}
            </View>
            <SecureButton title="Actualizar en Borrador" onPress={saveEditRubro} />
          </Card>
        </View>
      </Modal>

      {/* MODAL 3: AGREGAR RUBRO ESPECIAL AL BORRADOR */}
      <Modal visible={addModalVisible} transparent animationType="fade" onRequestClose={() => setAddModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <Card variant="surface" style={[styles.modalCard, { borderColor: theme.colors.line }]}>
            <View style={styles.modalHeader}>
              <BankingText variant="title" tone="ink">
                Agregar Rubro ({monthName})
              </BankingText>
              <TouchableOpacity onPress={() => setAddModalVisible(false)}>
                <X size={20} color={theme.colors.inkMuted} />
              </TouchableOpacity>
            </View>

            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
              {(['Variable', 'Fijo'] as TipoPresupuesto[]).map((tp) => {
                const active = newTipo === tp;
                return (
                  <TouchableOpacity
                    key={tp}
                    onPress={() => setNewTipo(tp)}
                    style={[
                      styles.quickPill,
                      {
                        flex: 1,
                        alignItems: 'center',
                        backgroundColor: active ? theme.colors.navy : theme.colors.surfaceSubtle,
                        borderColor: active ? theme.colors.navy : theme.colors.line,
                      },
                    ]}
                  >
                    <BankingText variant="captionMedium" style={{ color: active ? '#FFFFFF' : theme.colors.ink, fontWeight: '700' }}>
                      {tp}
                    </BankingText>
                  </TouchableOpacity>
                );
              })}
            </View>

            <BankingText variant="label" tone="muted" style={{ marginBottom: 4 }}>
              CATEGORÍA MACRO
            </BankingText>
            <TextInput
              value={newMacro}
              onChangeText={setNewMacro}
              placeholder="Ej. Regalo / Viaje / Salidas"
              placeholderTextColor={theme.colors.inkMuted}
              style={[
                styles.smallField,
                { backgroundColor: theme.colors.surfaceSubtle, borderColor: theme.colors.line, color: theme.colors.ink, marginBottom: 10 },
              ]}
            />

            <BankingText variant="label" tone="muted" style={{ marginBottom: 4 }}>
              SUBCATEGORÍA / NOMBRE
            </BankingText>
            <TextInput
              value={newSub}
              onChangeText={setNewSub}
              placeholder="Ej. Regalos Navidad / Cena Año Nuevo"
              placeholderTextColor={theme.colors.inkMuted}
              style={[
                styles.smallField,
                { backgroundColor: theme.colors.surfaceSubtle, borderColor: theme.colors.line, color: theme.colors.ink, marginBottom: 10 },
              ]}
            />

            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
              <View style={{ flex: 2 }}>
                <BankingText variant="label" tone="muted" style={{ marginBottom: 4 }}>
                  TOPE (PYG)
                </BankingText>
                <TextInput
                  value={newLimiteStr}
                  onChangeText={(t) => setNewLimiteStr(formatAmountInputLive(t, 'PYG'))}
                  keyboardType="numeric"
                  placeholder="Ej. 300.000"
                  placeholderTextColor={theme.colors.inkMuted}
                  style={[
                    styles.smallField,
                    { backgroundColor: theme.colors.surfaceSubtle, borderColor: theme.colors.line, color: theme.colors.ink, fontWeight: '700' },
                  ]}
                />
              </View>
              {newTipo === 'Fijo' && (
                <View style={{ flex: 1 }}>
                  <BankingText variant="label" tone="muted" style={{ marginBottom: 4 }}>
                    DÍA VTO.
                  </BankingText>
                  <TextInput
                    value={newDiaStr}
                    onChangeText={setNewDiaStr}
                    keyboardType="number-pad"
                    maxLength={2}
                    placeholder="5"
                    placeholderTextColor={theme.colors.inkMuted}
                    style={[
                      styles.smallField,
                      { backgroundColor: theme.colors.surfaceSubtle, borderColor: theme.colors.line, color: theme.colors.ink, textAlign: 'center' },
                    ]}
                  />
                </View>
              )}
            </View>

            <SecureButton
              title="Agregar al Borrador"
              icon={<Sparkles size={16} color="#FFFFFF" />}
              disabled={!newMacro.trim() || parseAmountInput(newLimiteStr, 'PYG') <= 0}
              onPress={handleSaveNewRubro}
            />
          </Card>
        </View>
      </Modal>

      {/* MODAL 4: CONFIRMAR APLICAR A GOOGLE SHEETS */}
      <Modal visible={confirmApplyVisible} transparent animationType="fade" onRequestClose={() => setConfirmApplyVisible(false)}>
        <View style={styles.modalOverlay}>
          <Card variant="surface" style={[styles.modalCard, { borderColor: theme.colors.line }]}>
            <BankingText variant="title" tone="ink" style={{ marginBottom: 8 }}>
              Aplicar Plan a Google Sheets
            </BankingText>
            <BankingText variant="body" tone="soft" style={{ lineHeight: 20, marginBottom: 16 }}>
              Se actualizarán {toApplyCount} rubros en tu hoja de Presupuestos para comenzar {monthName} con tus nuevos límites.
            </BankingText>
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
              <TouchableOpacity
                onPress={() => setConfirmApplyVisible(false)}
                disabled={isApplying}
                style={[styles.quickPill, { paddingHorizontal: 16, paddingVertical: 10, backgroundColor: theme.colors.surfaceSubtle, borderColor: theme.colors.line }]}
              >
                <BankingText variant="captionMedium" tone="ink">
                  Cancelar
                </BankingText>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleConfirmApply}
                disabled={isApplying}
                style={[styles.quickPill, { paddingHorizontal: 16, paddingVertical: 10, backgroundColor: theme.colors.navy, borderColor: theme.colors.navy }]}
              >
                <BankingText variant="captionMedium" style={{ color: '#FFFFFF', fontWeight: '700' }}>
                  {isApplying ? 'Aplicando...' : 'Sí, Aplicar'}
                </BankingText>
              </TouchableOpacity>
            </View>
          </Card>
        </View>
      </Modal>
    </BaseContainerTemplate>
  );
}

const styles = StyleSheet.create({
  kpiGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  kpiCard: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
  },
  rubroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  tagPill: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
  },
  amountPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    padding: 18,
    borderWidth: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalInput: {
    height: 48,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 12,
  },
  smallField: {
    height: 42,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  quickPill: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
});
