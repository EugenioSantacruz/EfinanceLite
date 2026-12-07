import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { BaseContainerTemplate, ActionItem } from '../templates/BaseContainerTemplate';
import {
  BankingText,
  Money,
  Card,
  SectionHeader,
  IconBadge,
  SecureButton,
  SkeletonList,
} from '../components/ui';
import { useTheme } from '../context/ThemeContext';
import { usePrivacy } from '../context/PrivacyContext';
import { useSimuladorV2 } from '../hooks/useEfinanceV2';
import { EntidadSimuladorV2 } from '../types/efinanceV2';
import { formatMoney, formatAmountInputLive, formatThousands } from '../utils/formatters';
import {
  ArrowLeft,
  Calculator,
  PieChart,
  RotateCcw,
  Building2,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  Sparkles,
  Users,
  ArrowRight,
} from 'lucide-react-native';

const PLAZOS = [3, 6, 12, 18, 24];
const MONTOS_RAPIDOS = [1500000, 2200000, 3000000, 5000000];

function formatPctFromSheet(val?: number): string {
  const num = Number(val) || 0;
  if (num > 0 && num <= 1) {
    return String(Math.round(num * 10000) / 100);
  }
  return String(num);
}

export default function SimuladorCuotasScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const { hidden } = usePrivacy();
  const {
    baseline,
    isLoading,
    isRefetching,
    refetch,
    error,
    confirmarNuevaCuota,
    isConfirming,
  } = useSimuladorV2();

  const [confirmVisible, setConfirmVisible] = useState<boolean>(false);

  // Formulario
  const [descripcion, setDescripcion] = useState<string>('');
  const [entidadSel, setEntidadSel] = useState<EntidadSimuladorV2 | null>(null);
  const [tasaAnualStr, setTasaAnualStr] = useState<string>('0');
  const [seguroAdminStr, setSeguroAdminStr] = useState<string>('0');
  const [montoStr, setMontoStr] = useState<string>('2.200.000');
  const [cuotas, setCuotas] = useState<number>(12);
  const [esFondeadoTercero, setEsFondeadoTercero] = useState<boolean>(false);
  const [incluirDiferidas, setIncluirDiferidas] = useState<boolean>(false);

  useEffect(() => {
    if (baseline?.entidades && baseline.entidades.length > 0 && !entidadSel) {
      const primera = baseline.entidades[0];
      setEntidadSel(primera);
      setTasaAnualStr(formatPctFromSheet(primera.tasaPrestamoAnual));
      setSeguroAdminStr(formatPctFromSheet(primera.seguroAdminPct));
    }
  }, [baseline, entidadSel]);

  const seleccionarEntidad = (ent: EntidadSimuladorV2) => {
    setEntidadSel(ent);
    setTasaAnualStr(formatPctFromSheet(ent.tasaPrestamoAnual));
    setSeguroAdminStr(formatPctFromSheet(ent.seguroAdminPct));
  };

  const handleReset = () => {
    setDescripcion('');
    setMontoStr('2.200.000');
    setCuotas(12);
    setEsFondeadoTercero(false);
    setIncluirDiferidas(false);
    if (baseline?.entidades?.[0]) {
      seleccionarEntidad(baseline.entidades[0]);
    }
  };

  const capacidad = useMemo(() => {
    return {
      salarioNetoPropio:
        baseline?.capacidad?.salarioNetoPropio ?? baseline?.salarioNetoPropio ?? 0,
      gastosFijosPropios:
        baseline?.capacidad?.gastosFijosPropios ?? baseline?.gastosFijosPropios ?? 0,
      margenAhorroDisponible:
        baseline?.capacidad?.margenAhorroDisponible ??
        baseline?.margenAhorroDisponible ??
        0,
    };
  }, [baseline]);

  const totalDiferidas = useMemo(() => {
    const lista =
      baseline?.obligaciones?.diferidas ?? baseline?.obligacionesDiferidas ?? [];
    return lista.reduce((acc, item) => acc + (item.montoCuotaOriginal || 0), 0);
  }, [baseline]);

  // Motor Financiero en Tiempo Real (Francés + Seguro/Admin)
  const sim = useMemo(() => {
    const monto = Math.max(0, Number(montoStr.replace(/\D/g, '')) || 0);
    const tasaAnual = Math.max(0, Number(tasaAnualStr.replace(',', '.')) || 0);
    const seguroAdminPct = Math.max(0, Number(seguroAdminStr.replace(',', '.')) || 0);

    let cuotaMensual = 0;
    if (monto > 0 && cuotas > 0) {
      if (tasaAnual > 0) {
        const r = tasaAnual / 100 / 12;
        const factor = Math.pow(1 + r, cuotas);
        const cuotaBase = (monto * (r * factor)) / (factor - 1);
        cuotaMensual = Math.round(cuotaBase * (1 + seguroAdminPct / 100));
      } else {
        const cuotaBase = monto / cuotas;
        cuotaMensual = Math.round(cuotaBase * (1 + seguroAdminPct / 100));
      }
    }

    const totalAPagar = cuotaMensual * cuotas;
    const costoFinanciero = Math.max(0, totalAPagar - monto);

    const salario = capacidad.salarioNetoPropio;
    const baseFijos =
      capacidad.gastosFijosPropios + (incluirDiferidas ? totalDiferidas : 0);
    const ratioActualPct = salario > 0 ? (baseFijos / salario) * 100 : 0;

    const impactoFijos = esFondeadoTercero ? 0 : cuotaMensual;
    const nuevoFijos = baseFijos + impactoFijos;
    const nuevoRatioFijosPct = salario > 0 ? (nuevoFijos / salario) * 100 : 0;

    const margenAhorroRestante = esFondeadoTercero
      ? capacidad.margenAhorroDisponible
      : capacidad.margenAhorroDisponible - cuotaMensual;

    const mostrarTipContado =
      costoFinanciero > 0 &&
      monto > 0 &&
      capacidad.margenAhorroDisponible > 0 &&
      monto <= capacidad.margenAhorroDisponible * 2;

    return {
      monto,
      cuotaMensual,
      totalAPagar,
      costoFinanciero,
      ratioActualPct,
      nuevoRatioFijosPct,
      margenAhorroRestante,
      mostrarTipContado,
    };
  }, [
    montoStr,
    tasaAnualStr,
    seguroAdminStr,
    cuotas,
    capacidad,
    incluirDiferidas,
    totalDiferidas,
    esFondeadoTercero,
  ]);

  const diagnostico = useMemo(() => {
    if (sim.nuevoRatioFijosPct < 50) {
      return {
        tone: 'emerald' as const,
        color: theme.colors.emerald,
        bgColor: theme.colors.emeraldSoft,
        icon: CheckCircle2,
        texto: 'Viable — Dentro del rango saludable (< 50%)',
      };
    }
    if (sim.nuevoRatioFijosPct <= 60) {
      return {
        tone: 'warning' as const,
        color: theme.colors.warning,
        bgColor: theme.colors.warningSoft,
        icon: AlertTriangle,
        texto: 'Precaución — Ajusta tu margen variable (50% - 60%)',
      };
    }
    return {
      tone: 'danger' as const,
      color: theme.colors.danger,
      bgColor: theme.colors.dangerSoft,
      icon: ShieldAlert,
      texto: 'Alerta — Riesgo de sobreendeudamiento (> 60%)',
    };
  }, [sim.nuevoRatioFijosPct, theme]);

  const ejecutarGuardado = async () => {
    if (!entidadSel) return;
    try {
      await confirmarNuevaCuota({
        idEntidad: entidadSel.idEntidad,
        idCuenta: '',
        descripcion: descripcion.trim() || `Cuota ${entidadSel.nombre}`,
        moneda: 'PYG',
        montoCuotaOriginal: sim.cuotaMensual,
        cuotasTotales: cuotas,
        esFondeadoTercero,
        categoriaMacro: 'Préstamos / Cuotas',
        subcategoria: descripcion.trim() || `Cuota ${entidadSel.nombre}`,
        montoCuotaPyg: sim.cuotaMensual,
      });
      setConfirmVisible(false);
      router.replace('/(tabs)/resumen');
      if (Platform.OS !== 'web') {
        Alert.alert('¡Obligación Registrada!', 'Se impactó la nueva cuota en tu Presupuesto y Obligaciones.');
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'No se pudo registrar la cuota.');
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
      id: 'presupuesto',
      label: 'Presupuestos',
      lucideIcon: PieChart,
      onPress: () => router.push('/(tabs)/resumen'),
    },
    {
      id: 'limpiar',
      label: 'Reiniciar',
      lucideIcon: RotateCcw,
      onPress: handleReset,
    },
  ];

  return (
    <BaseContainerTemplate
      title="Simulador Pre-Deuda"
      balanceSubtitle={`CUOTA MENSUAL ESTIMADA (${cuotas} MESES)`}
      balanceAmount={sim.cuotaMensual}
      balanceCurrency="PYG"
      heroSecondaryLeftLabel="Total a Pagar"
      heroSecondaryLeftValue={sim.totalAPagar}
      heroSecondaryLeftColor="#F8FAFC"
      heroSecondaryRightLabel="Costo Financiero"
      heroSecondaryRightValue={sim.costoFinanciero}
      actions={actions}
      isLoadingHero={isLoading}
      isRefreshing={isRefetching}
      onRefresh={refetch}
    >
      {error && (
        <Card
          variant="surface"
          style={[
            styles.alertBanner,
            { backgroundColor: theme.colors.dangerSoft, borderColor: theme.colors.danger },
          ]}
        >
          <BankingText variant="captionMedium" tone="danger" style={{ flex: 1 }}>
            {(error as any)?.message || 'Error al cargar datos base del simulador'}
          </BankingText>
          <TouchableOpacity
            onPress={() => refetch()}
            style={[styles.retryBtn, { backgroundColor: theme.colors.danger }]}
          >
            <BankingText variant="captionMedium" style={{ color: '#FFFFFF', fontWeight: '700' }}>
              Reintentar
            </BankingText>
          </TouchableOpacity>
        </Card>
      )}

      {/* 1. Diagnóstico en Tiempo Real de Impacto en el Sueldo */}
      <View style={{ marginBottom: 18 }}>
        <SectionHeader
          title="DIAGNÓSTICO DE IMPACTO EN TU SUELDO"
          actionText={
            esFondeadoTercero
              ? 'Fondeo Tercero (0% impacto)'
              : hidden
              ? 'Salario Neto: ••••••'
              : `Salario Neto: ${formatMoney(capacidad.salarioNetoPropio, 'PYG')}`
          }
        />
        {isLoading && !baseline ? (
          <Card variant="surface" style={{ padding: 14 }}>
            <SkeletonList rows={2} />
          </Card>
        ) : (
        <Card
          variant="surface"
          style={{
            padding: 16,
            borderWidth: 1.5,
            borderColor: diagnostico.color,
          }}
        >
          <View style={[styles.ratioBox, { backgroundColor: theme.colors.surfaceSubtle }]}>
            <View style={{ flex: 1 }}>
              <BankingText variant="caption" tone="muted">
                Ratio Fijos Actual
              </BankingText>
              <BankingText variant="title" tone="ink" style={{ marginTop: 2 }}>
                {sim.ratioActualPct.toFixed(1)}%
              </BankingText>
            </View>

            <ArrowRight size={20} color={theme.colors.inkMuted} style={{ marginHorizontal: 12 }} />

            <View style={{ flex: 1, alignItems: 'flex-end' }}>
              <BankingText variant="caption" tone="muted">
                Nuevo Ratio Fijos
              </BankingText>
              <BankingText
                variant="title"
                tone={diagnostico.tone}
                style={{ marginTop: 2 }}
              >
                {sim.nuevoRatioFijosPct.toFixed(1)}%
              </BankingText>
            </View>
          </View>

          <View
            style={[
              styles.semaforoRow,
              {
                backgroundColor: diagnostico.bgColor,
                borderColor: diagnostico.color,
              },
            ]}
          >
            <diagnostico.icon size={16} color={diagnostico.color} style={{ marginRight: 8 }} />
            <BankingText variant="captionMedium" tone={diagnostico.tone} style={{ fontWeight: '700', flex: 1 }}>
              {diagnostico.texto}
            </BankingText>
          </View>

          <View style={styles.margenFooter}>
            <BankingText variant="caption" tone="soft">
              Margen de Ahorro / Liquidez restante:
            </BankingText>
            <Money
              value={sim.margenAhorroRestante}
              currency="PYG"
              variant="bodySemibold"
              tone={sim.margenAhorroRestante >= 0 ? 'emerald' : 'danger'}
            />
          </View>

          {sim.mostrarTipContado && (
            <View
              style={[
                styles.tipBox,
                {
                  backgroundColor: theme.colors.surfaceSubtle,
                  borderColor: theme.colors.navy,
                },
              ]}
            >
              <Sparkles size={16} color={theme.colors.navy} style={{ marginRight: 8, marginTop: 2 }} />
              <BankingText variant="caption" tone="ink" style={{ flex: 1, lineHeight: 18 }}>
                Tip Financiero: Podés cubrir esta compra al contado juntando tu margen de ahorro de 1-2 meses y ahorrar{' '}
                {hidden ? 'Gs. ••••••' : formatMoney(sim.costoFinanciero, 'PYG')} en intereses.
              </BankingText>
            </View>
          )}
        </Card>
        )}
      </View>

      {/* 2. Configuración del Crédito o Compra en Cuotas */}
      <View style={{ marginBottom: 24 }}>
        <SectionHeader title="PARÁMETROS DE LA COMPRA / CRÉDITO" />
        {isLoading && !baseline ? (
          <Card variant="surface">
            <SkeletonList rows={5} />
          </Card>
        ) : (
          <Card variant="surface" style={{ padding: 16 }}>
            {/* Descripción */}
            <BankingText variant="label" tone="muted" style={styles.fieldLabel}>
              DESCRIPCIÓN DEL OBJETIVO
            </BankingText>
            <TextInput
              value={descripcion}
              onChangeText={setDescripcion}
              placeholder="Ej. Notebook / Aire Acondicionado / Préstamo"
              placeholderTextColor={theme.colors.inkMuted}
              style={[
                styles.input,
                {
                  backgroundColor: theme.colors.surfaceSubtle,
                  borderColor: theme.colors.line,
                  color: theme.colors.ink,
                },
              ]}
            />

            {/* Entidad Financiera */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, marginBottom: 6 }}>
              <BankingText variant="label" tone="muted">
                ENTIDAD FINANCIERA ({baseline?.entidades?.length || 0})
              </BankingText>
              <BankingText variant="caption" tone="muted" style={{ fontSize: 11 }}>
                Deslizá →
              </BankingText>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsScroll}
            >
              {(baseline?.entidades || []).map((ent) => {
                const active = entidadSel?.idEntidad === ent.idEntidad;
                return (
                  <TouchableOpacity
                    key={ent.idEntidad}
                    activeOpacity={0.8}
                    onPress={() => seleccionarEntidad(ent)}
                    style={[
                      styles.pillChip,
                      {
                        backgroundColor: active ? theme.colors.navy : theme.colors.surfaceSubtle,
                        borderColor: active ? theme.colors.navy : theme.colors.line,
                      },
                    ]}
                  >
                    <Building2
                      size={13}
                      color={active ? '#FFFFFF' : theme.colors.inkSoft}
                      style={{ marginRight: 6 }}
                    />
                    <BankingText
                      variant="captionMedium"
                      style={{
                        color: active ? '#FFFFFF' : theme.colors.ink,
                        fontWeight: active ? '700' : '600',
                      }}
                    >
                      {ent.nombre}
                    </BankingText>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Tasas */}
            <View style={[styles.twoCols, { marginTop: 12 }]}>
              <View style={{ flex: 1 }}>
                <BankingText variant="label" tone="muted" style={styles.fieldLabel}>
                  TASA ANUAL (%)
                </BankingText>
                <TextInput
                  value={tasaAnualStr}
                  onChangeText={setTasaAnualStr}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={theme.colors.inkMuted}
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.colors.surfaceSubtle,
                      borderColor: theme.colors.line,
                      color: theme.colors.ink,
                    },
                  ]}
                />
              </View>
              <View style={{ flex: 1 }}>
                <BankingText variant="label" tone="muted" style={styles.fieldLabel}>
                  SEGURO / ADMIN (%)
                </BankingText>
                <TextInput
                  value={seguroAdminStr}
                  onChangeText={setSeguroAdminStr}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={theme.colors.inkMuted}
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.colors.surfaceSubtle,
                      borderColor: theme.colors.line,
                      color: theme.colors.ink,
                    },
                  ]}
                />
              </View>
            </View>

            {/* Monto a Financiar */}
            <BankingText variant="label" tone="muted" style={[styles.fieldLabel, { marginTop: 14 }]}>
              MONTO TOTAL A FINANCIAR (PYG)
            </BankingText>
            <TextInput
              value={montoStr}
              onChangeText={(txt) => setMontoStr(formatAmountInputLive(txt, 'PYG'))}
              keyboardType="numeric"
              style={[
                styles.input,
                {
                  backgroundColor: theme.colors.surfaceSubtle,
                  borderColor: theme.colors.line,
                  color: theme.colors.ink,
                  fontSize: 17,
                  fontWeight: '700',
                },
              ]}
            />
            <View style={[styles.chipsWrap, { marginTop: 8 }]}>
              {MONTOS_RAPIDOS.map((m) => {
                const active = sim.monto === m;
                return (
                  <TouchableOpacity
                    key={m}
                    activeOpacity={0.8}
                    onPress={() => setMontoStr(formatThousands(m))}
                    style={[
                      styles.pillChip,
                      {
                        flexBasis: '48%',
                        flexGrow: 1,
                        justifyContent: 'center',
                        backgroundColor: active ? theme.colors.navy : theme.colors.surfaceSubtle,
                        borderColor: active ? theme.colors.navy : theme.colors.line,
                      },
                    ]}
                  >
                    <BankingText
                      variant="captionMedium"
                      style={{
                        color: active ? '#FFFFFF' : theme.colors.ink,
                        fontWeight: active ? '700' : '600',
                      }}
                    >
                      {formatMoney(m, 'PYG')}
                    </BankingText>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Plazo en Cuotas */}
            <BankingText variant="label" tone="muted" style={[styles.fieldLabel, { marginTop: 14 }]}>
              PLAZO EN CUOTAS MENSUALES
            </BankingText>
            <View style={styles.chipsWrap}>
              {PLAZOS.map((p) => {
                const active = cuotas === p;
                return (
                  <TouchableOpacity
                    key={p}
                    activeOpacity={0.8}
                    onPress={() => setCuotas(p)}
                    style={[
                      styles.pillChip,
                      {
                        flex: 1,
                        justifyContent: 'center',
                        backgroundColor: active ? theme.colors.navy : theme.colors.surfaceSubtle,
                        borderColor: active ? theme.colors.navy : theme.colors.line,
                      },
                    ]}
                  >
                    <BankingText
                      variant="captionMedium"
                      style={{
                        color: active ? '#FFFFFF' : theme.colors.ink,
                        fontWeight: active ? '700' : '600',
                      }}
                    >
                      {p}m
                    </BankingText>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Switches de Escenario */}
            <View style={[styles.switchRow, { borderTopColor: theme.colors.line }]}>
              <IconBadge icon={Users} tone="cobalt" boxSize={34} size={16} style={{ marginRight: 10 }} />
              <View style={{ flex: 1, paddingRight: 8 }}>
                <BankingText variant="bodySemibold" tone="ink">
                  Fondeado por Tercero
                </BankingText>
                <BankingText variant="caption" tone="soft">
                  Un familiar o tercero transfiere el monto de la cuota (0% impacto propio)
                </BankingText>
              </View>
              <Switch
                value={esFondeadoTercero}
                onValueChange={setEsFondeadoTercero}
                trackColor={{ false: theme.colors.line, true: theme.colors.navy }}
              />
            </View>

            <View style={[styles.switchRow, { borderTopColor: theme.colors.line }]}>
              <IconBadge icon={AlertTriangle} tone="warning" boxSize={34} size={16} style={{ marginRight: 10 }} />
              <View style={{ flex: 1, paddingRight: 8 }}>
                <BankingText variant="bodySemibold" tone="ink">
                  Stress-Test (Incluir Diferidas)
                </BankingText>
                <BankingText variant="caption" tone="soft">
                  Sumar compromisos diferidos (+{formatMoney(totalDiferidas, 'PYG')}/mes)
                </BankingText>
              </View>
              <Switch
                value={incluirDiferidas}
                onValueChange={setIncluirDiferidas}
                trackColor={{ false: theme.colors.line, true: theme.colors.warning }}
              />
            </View>

            <SecureButton
              title="Aprobar y Registrar en Presupuesto"
              icon={<Calculator size={18} color="#FFFFFF" />}
              disabled={sim.cuotaMensual <= 0 || isConfirming}
              loading={isConfirming}
              onPress={() => setConfirmVisible(true)}
              style={{ marginTop: 16 }}
            />
          </Card>
        )}
      </View>

      {/* Modal de Confirmación con el estilo de la app */}
      <Modal visible={confirmVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <Card variant="surface" style={[styles.modalCard, { borderColor: theme.colors.line }]}>
            <BankingText variant="subtitle" tone="ink" style={{ marginBottom: 8 }}>
              Confirmar Nueva Obligación
            </BankingText>
            <BankingText variant="body" tone="soft" style={{ lineHeight: 20, marginBottom: 16 }}>
              Se registrará en Obligaciones ({cuotas} cuotas de{' '}
              {formatMoney(sim.cuotaMensual, 'PYG')})
              {esFondeadoTercero
                ? ' como fondeada por tercero (no afecta tu presupuesto propio).'
                : ' y se agregará como compromiso Fijo descontando de tu Fondo de Reserva.'}
            </BankingText>

            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setConfirmVisible(false)}
                disabled={isConfirming}
                style={[styles.modalBtn, { backgroundColor: theme.colors.surfaceSubtle }]}
              >
                <BankingText variant="captionMedium" tone="ink">
                  Cancelar
                </BankingText>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={ejecutarGuardado}
                disabled={isConfirming}
                style={[styles.modalBtn, { backgroundColor: theme.colors.navy }]}
              >
                <BankingText variant="captionMedium" style={{ color: '#FFFFFF', fontWeight: '700' }}>
                  {isConfirming ? 'Guardando...' : 'Confirmar'}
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
  alertBanner: {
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
  ratioBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 12,
    marginBottom: 10,
  },
  semaforoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 10,
  },
  margenFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 6,
  },
  tipBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 10,
  },
  fieldLabel: {
    marginBottom: 6,
  },
  input: {
    height: 46,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  twoCols: {
    flexDirection: 'row',
    gap: 10,
  },
  chipsScroll: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pillChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 14,
    marginTop: 14,
    borderTopWidth: 1,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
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
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  modalBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
});
