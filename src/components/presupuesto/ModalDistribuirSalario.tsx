import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  View,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQueryClient } from '@tanstack/react-query';
import {
  AmountInput,
  BankingText,
  BottomSheetPicker,
  Card,
  Chip,
  IconBadge,
  PickerCard,
  SecureButton,
} from '../ui';
import { useCuentas, CUENTAS_QUERY_KEY } from '../../hooks/useCuentas';
import { useDashboardV2, DASHBOARD_V2_QUERY_KEY, PRESUPUESTO_V2_QUERY_KEY } from '../../hooks/useEfinanceV2';
import { MOVIMIENTOS_QUERY_KEY } from '../../hooks/useMovimientos';
import { METRICAS_QUERY_KEY } from '../../hooks/useMetricas';
import { registrarTransferenciaV2 } from '../../services/apiV2';
import { useTheme } from '../../context/ThemeContext';
import { useResponsive } from '../../hooks/useResponsive';
import { formatAmountInputLive, formatMoney, parseAmountInput } from '../../utils/formatters';
import { getTodayISODate } from '../../utils/dates';
import { groupAccountsByEntity } from '../../utils/grouping';
import { isLiquidez, isTarjetaCredito } from '../../utils/accounts';
import {
  CheckCircle2,
  CreditCard,
  Landmark,
  PiggyBank,
  ShoppingBag,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react-native';

const ROLES_STORAGE_KEY = '@efinance_salary_dist_roles_v1';

interface RoleAccountIds {
  origenVariablesId: string;
  fijosId: string;
  ahorroId: string;
  tcDebitoId: string;
}

export interface ModalDistribuirSalarioProps {
  visible: boolean;
  onClose: () => void;
  salarioSugerido?: number;
  fijosPropiosV2?: number;
  ahorroTopeV2?: number;
}

export const ModalDistribuirSalario: React.FC<ModalDistribuirSalarioProps> = ({
  visible,
  onClose,
  salarioSugerido = 0,
  fijosPropiosV2 = 0,
  ahorroTopeV2 = 0,
}) => {
  const { theme } = useTheme();
  const { isWide, sheetMaxWidth } = useResponsive();
  const queryClient = useQueryClient();
  const { cuentas } = useCuentas();
  const { data: dashboardV2 } = useDashboardV2();

  const [roles, setRoles] = useState<RoleAccountIds>({
    origenVariablesId: '',
    fijosId: '',
    ahorroId: '',
    tcDebitoId: '',
  });
  const [pickerTarget, setPickerTarget] = useState<keyof RoleAccountIds | null>(null);

  const [sueldoStr, setSueldoStr] = useState('');
  const [usarDebitoTc, setUsarDebitoTc] = useState(true);
  const [registrarPagoTc, setRegistrarPagoTc] = useState(true);
  const [debitoTcStr, setDebitoTcStr] = useState('');
  const [calcMode, setCalcMode] = useState<'v2' | '50_30_20' | 'manual'>('v2');
  const [fijosStr, setFijosStr] = useState('');
  const [ahorroStr, setAhorroStr] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Cargar roles guardados o detectar cuentas por defecto (Continental, Basa Ahorro, Universitaria, Continental TC)
  useEffect(() => {
    if (cuentas.length === 0) return;

    const findBy = (pred: (n: string, t: string) => boolean) =>
      cuentas.find((c) => pred((c.nombre || '').toLowerCase(), (c.tipo || '').toLowerCase()))?.id || '';

    const defaults: RoleAccountIds = {
      origenVariablesId:
        cuentas.find((c) => c.id === 'CTA-001')?.id ||
        findBy((n) => n.includes('continental') && n.includes('corriente')) ||
        cuentas.find((c) => isLiquidez(c.tipo) && c.moneda === 'PYG')?.id ||
        '',
      fijosId:
        cuentas.find((c) => c.id === 'CTA-009')?.id ||
        findBy((n) => n.includes('basa') && n.includes('ahorro')) ||
        '',
      ahorroId:
        cuentas.find((c) => c.id === 'CTA-010')?.id ||
        findBy((n) => n.includes('universitaria') && n.includes('ahorro') && !n.includes('usd')) ||
        '',
      tcDebitoId:
        cuentas.find((c) => c.id === 'CTA-007')?.id ||
        findBy((n, t) => n.includes('continental') && isTarjetaCredito(t)) ||
        cuentas.find((c) => isTarjetaCredito(c.tipo))?.id ||
        '',
    };

    AsyncStorage.getItem(ROLES_STORAGE_KEY)
      .then((raw) => {
        if (raw) {
          const saved = JSON.parse(raw) as Partial<RoleAccountIds>;
          setRoles({
            origenVariablesId: saved.origenVariablesId || defaults.origenVariablesId,
            fijosId: saved.fijosId || defaults.fijosId,
            ahorroId: saved.ahorroId || defaults.ahorroId,
            tcDebitoId: saved.tcDebitoId || defaults.tcDebitoId,
          });
        } else {
          setRoles(defaults);
        }
      })
      .catch(() => setRoles(defaults));
  }, [cuentas]);

  const updateRole = (key: keyof RoleAccountIds, id: string) => {
    setRoles((prev) => {
      const next = { ...prev, [key]: id };
      AsyncStorage.setItem(ROLES_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  };

  const origenCuenta = cuentas.find((c) => c.id === roles.origenVariablesId);
  const fijosCuenta = cuentas.find((c) => c.id === roles.fijosId);
  const ahorroCuenta = cuentas.find((c) => c.id === roles.ahorroId);
  const tcCuenta = cuentas.find((c) => c.id === roles.tcDebitoId);

  // Inicializar montos al abrir
  useEffect(() => {
    if (!visible) return;
    setErrorMsg('');
    const baseSueldo =
      salarioSugerido > 0 ? salarioSugerido : Math.max(0, Math.round(origenCuenta?.saldo || 0));
    setSueldoStr(baseSueldo > 0 ? formatAmountInputLive(String(baseSueldo), 'PYG') : '');
    const pagoMin = tcCuenta?.pagoMinimo && tcCuenta.pagoMinimo > 0 ? tcCuenta.pagoMinimo : 185000;
    setDebitoTcStr(formatAmountInputLive(String(pagoMin), 'PYG'));
    setCalcMode('v2');
  }, [visible]);

  const sueldoNum = parseAmountInput(sueldoStr, 'PYG');
  const debitoTcNum = usarDebitoTc ? Math.min(sueldoNum, parseAmountInput(debitoTcStr, 'PYG')) : 0;
  const netoDistribuible = Math.max(0, sueldoNum - debitoTcNum);

  // Recalcular Fijos y Ahorro cuando cambia modo o netoDistribuible
  useEffect(() => {
    if (!visible || calcMode === 'manual') return;
    if (netoDistribuible <= 0) {
      setFijosStr('0');
      setAhorroStr('0');
      return;
    }

    if (calcMode === '50_30_20') {
      const f = Math.round(netoDistribuible * 0.5);
      const a = Math.round(netoDistribuible * 0.2);
      setFijosStr(formatAmountInputLive(String(f), 'PYG'));
      setAhorroStr(formatAmountInputLive(String(a), 'PYG'));
    } else {
      // Según topes V2 (si es pago parcial o quincena, prorratea respecto al salarioSugerido)
      const ratio =
        salarioSugerido > 0 && netoDistribuible < salarioSugerido
          ? netoDistribuible / salarioSugerido
          : 1;
      const f = Math.min(netoDistribuible, Math.round(fijosPropiosV2 * ratio));
      const restanteTrasFijos = Math.max(0, netoDistribuible - f);
      const a = Math.min(restanteTrasFijos, Math.round(ahorroTopeV2 * ratio));
      setFijosStr(formatAmountInputLive(String(f), 'PYG'));
      setAhorroStr(formatAmountInputLive(String(a), 'PYG'));
    }
  }, [visible, calcMode, netoDistribuible, fijosPropiosV2, ahorroTopeV2, salarioSugerido]);

  const fijosNum = parseAmountInput(fijosStr, 'PYG');
  const ahorroNum = parseAmountInput(ahorroStr, 'PYG');
  const variablesQuedan = netoDistribuible - fijosNum - ahorroNum;

  const liquidezSections = useMemo(
    () =>
      groupAccountsByEntity(
        cuentas.filter((c) => isLiquidez(c.tipo) && c.moneda === 'PYG'),
        dashboardV2?.entidades
      ),
    [cuentas, dashboardV2?.entidades]
  );

  const tcSections = useMemo(
    () =>
      groupAccountsByEntity(
        cuentas.filter((c) => isTarjetaCredito(c.tipo)),
        dashboardV2?.entidades
      ),
    [cuentas, dashboardV2?.entidades]
  );

  const canSubmit =
    netoDistribuible > 0 &&
    variablesQuedan >= 0 &&
    !!roles.origenVariablesId &&
    (fijosNum === 0 || (!!roles.fijosId && roles.fijosId !== roles.origenVariablesId)) &&
    (ahorroNum === 0 || (!!roles.ahorroId && roles.ahorroId !== roles.origenVariablesId)) &&
    (!usarDebitoTc || !registrarPagoTc || debitoTcNum === 0 || !!roles.tcDebitoId);

  const handleDistribute = async () => {
    if (!canSubmit) {
      setErrorMsg('Revisá que las cuentas sean distintas y que la suma no supere el neto.');
      return;
    }

    setErrorMsg('');
    setIsSubmitting(true);
    const fecha = getTodayISODate();
    const ejecutadas: string[] = [];

    try {
      if (usarDebitoTc && registrarPagoTc && debitoTcNum > 0 && roles.tcDebitoId) {
        await registrarTransferenciaV2({
          fecha,
          idCuentaOrigen: roles.origenVariablesId,
          idCuentaDestino: roles.tcDebitoId,
          monto: debitoTcNum,
          moneda: 'PYG',
          notas: `Débito automático pago mínimo ${tcCuenta?.nombre || 'TC'}`,
        });
        ejecutadas.push(`TC (${formatMoney(debitoTcNum, 'PYG')})`);
      }

      if (fijosNum > 0 && roles.fijosId) {
        await registrarTransferenciaV2({
          fecha,
          idCuentaOrigen: roles.origenVariablesId,
          idCuentaDestino: roles.fijosId,
          monto: fijosNum,
          moneda: 'PYG',
          notas: 'Distribución salario → Gastos Fijos',
        });
        ejecutadas.push(`Fijos (${formatMoney(fijosNum, 'PYG')})`);
      }

      if (ahorroNum > 0 && roles.ahorroId) {
        await registrarTransferenciaV2({
          fecha,
          idCuentaOrigen: roles.origenVariablesId,
          idCuentaDestino: roles.ahorroId,
          monto: ahorroNum,
          moneda: 'PYG',
          notas: 'Distribución salario → Ahorro / Patrimonio',
        });
        ejecutadas.push(`Ahorro (${formatMoney(ahorroNum, 'PYG')})`);
      }

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: DASHBOARD_V2_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: PRESUPUESTO_V2_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: CUENTAS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: MOVIMIENTOS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: METRICAS_QUERY_KEY }),
      ]);

      onClose();
      if (Platform.OS !== 'web') {
        Alert.alert(
          '¡Salario Distribuido!',
          `Se ejecutaron ${ejecutadas.length} transferencias (${ejecutadas.join(', ')}). En ${origenCuenta?.nombre || 'Continental'} quedan ${formatMoney(variablesQuedan, 'PYG')} para tus gastos diarios.`
        );
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error al ejecutar las transferencias.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType={isWide ? 'fade' : 'slide'}
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={[
          styles.overlay,
          isWide && { justifyContent: 'center', alignItems: 'center', padding: 20 },
        ]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View
          style={[
            styles.card,
            { backgroundColor: theme.colors.surface },
            isWide && { width: '100%', maxWidth: sheetMaxWidth, borderRadius: 20 },
          ]}
        >
          <View style={[styles.header, { borderBottomColor: theme.colors.line }]}>
            <View style={{ flex: 1 }}>
              <BankingText variant="title" tone="ink">
                Distribuir Salario
              </BankingText>
              <BankingText variant="caption" tone="soft">
                Págate primero y separa Fijos, Ahorro y Variables
              </BankingText>
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <X size={22} color={theme.colors.inkSoft} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            <AmountInput
              value={sueldoStr}
              onChangeValue={setSueldoStr}
              currency="PYG"
              accountName="Monto Cobrado (sin fondeo de terceros)"
            />

            {/* Débito automático TC en Continental */}
            <Card variant="subtle" style={{ padding: 12, marginTop: 12, marginBottom: 14 }}>
              <View style={styles.rowBetween}>
                <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                  <IconBadge icon={CreditCard} tone="warning" boxSize={32} size={16} style={{ marginRight: 8 }} />
                  <View style={{ flex: 1 }}>
                    <BankingText variant="bodySemibold" tone="ink">
                      Débito automático TC
                    </BankingText>
                    <BankingText variant="caption" tone="soft">
                      {tcCuenta?.nombre || 'Continental TC'}
                    </BankingText>
                  </View>
                </View>
                <Chip
                  label={usarDebitoTc ? 'Activo' : 'Omitir'}
                  selected={usarDebitoTc}
                  onPress={() => setUsarDebitoTc(!usarDebitoTc)}
                />
              </View>

              {usarDebitoTc && (
                <View style={{ marginTop: 10 }}>
                  <TextInput
                    value={debitoTcStr}
                    onChangeText={(txt) => setDebitoTcStr(formatAmountInputLive(txt, 'PYG'))}
                    keyboardType="numeric"
                    placeholder="Pago mínimo TC (ej: 185.000)"
                    placeholderTextColor={theme.colors.inkMuted}
                    style={[
                      styles.miniInput,
                      {
                        backgroundColor: theme.colors.surface,
                        borderColor: theme.colors.line,
                        color: theme.colors.ink,
                      },
                    ]}
                  />
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                    <Chip
                      label="Registrar transferencia de TC"
                      icon={CheckCircle2}
                      selected={registrarPagoTc}
                      onPress={() => setRegistrarPagoTc(!registrarPagoTc)}
                    />
                    <Chip
                      label="Cambiar TC"
                      onPress={() => setPickerTarget('tcDebitoId')}
                    />
                  </View>
                </View>
              )}

              <View style={[styles.rowBetween, { marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: theme.colors.line }]}>
                <BankingText variant="caption" tone="soft">
                  Neto real a distribuir:
                </BankingText>
                <BankingText variant="bodySemibold" tone="cobalt">
                  {formatMoney(netoDistribuible, 'PYG')}
                </BankingText>
              </View>
            </Card>

            {/* Modo de reparto */}
            <BankingText variant="label" tone="muted" style={{ marginBottom: 8 }}>
              MÉTODO DE REPARTO
            </BankingText>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
              <Chip
                label="Según Presupuesto V2"
                icon={Sparkles}
                selected={calcMode === 'v2'}
                onPress={() => setCalcMode('v2')}
              />
              <Chip
                label="Regla 50 / 30 / 20"
                selected={calcMode === '50_30_20'}
                onPress={() => setCalcMode('50_30_20')}
              />
              <Chip
                label="Manual"
                selected={calcMode === 'manual'}
                onPress={() => setCalcMode('manual')}
              />
            </ScrollView>

            {/* Sobre 1: Fijos -> Basa Ahorro */}
            <PickerCard
              label="CUENTA GASTOS FIJOS (TRANSFERIR)"
              value={fijosCuenta?.nombre || ''}
              placeholder="Elegir cuenta para fijos..."
              lucideIcon={Landmark}
              onPress={() => setPickerTarget('fijosId')}
            />
            <TextInput
              value={fijosStr}
              onChangeText={(txt) => {
                setCalcMode('manual');
                setFijosStr(formatAmountInputLive(txt, 'PYG'));
              }}
              keyboardType="numeric"
              placeholder="Monto a Fijos"
              placeholderTextColor={theme.colors.inkMuted}
              style={[
                styles.miniInput,
                {
                  backgroundColor: theme.colors.canvas,
                  borderColor: theme.colors.line,
                  color: theme.colors.ink,
                  marginBottom: 14,
                },
              ]}
            />

            {/* Sobre 2: Ahorro -> Coop. Universitaria */}
            <PickerCard
              label="CUENTA AHORRO / PATRIMONIO (TRANSFERIR)"
              value={ahorroCuenta?.nombre || ''}
              placeholder="Elegir cuenta de ahorro..."
              lucideIcon={PiggyBank}
              onPress={() => setPickerTarget('ahorroId')}
            />
            <TextInput
              value={ahorroStr}
              onChangeText={(txt) => {
                setCalcMode('manual');
                setAhorroStr(formatAmountInputLive(txt, 'PYG'));
              }}
              keyboardType="numeric"
              placeholder="Monto a Ahorro"
              placeholderTextColor={theme.colors.inkMuted}
              style={[
                styles.miniInput,
                {
                  backgroundColor: theme.colors.canvas,
                  borderColor: theme.colors.line,
                  color: theme.colors.ink,
                  marginBottom: 14,
                },
              ]}
            />

            {/* Sobre 3: Variables -> se queda en Continental */}
            <PickerCard
              label="CUENTA ORIGEN / GASTOS DIARIOS (SE QUEDA AQUÍ)"
              value={origenCuenta?.nombre || ''}
              placeholder="Elegir cuenta origen..."
              lucideIcon={Wallet}
              onPress={() => setPickerTarget('origenVariablesId')}
            />

            <Card
              variant="surface"
              style={{
                padding: 12,
                borderWidth: 1,
                borderColor: variablesQuedan < 0 ? theme.colors.danger : theme.colors.emerald,
                marginBottom: 12,
              }}
            >
              <View style={styles.rowBetween}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <ShoppingBag size={16} color={variablesQuedan < 0 ? theme.colors.danger : theme.colors.emerald} style={{ marginRight: 8 }} />
                  <BankingText variant="captionMedium" tone="ink">
                    Queda para Variables / Diarios:
                  </BankingText>
                </View>
                <BankingText variant="bodySemibold" tone={variablesQuedan < 0 ? 'danger' : 'emerald'}>
                  {formatMoney(variablesQuedan, 'PYG')}
                </BankingText>
              </View>
            </Card>

            {errorMsg ? (
              <BankingText variant="captionMedium" tone="danger" style={{ marginBottom: 10 }}>
                {errorMsg}
              </BankingText>
            ) : null}

            <SecureButton
              title="Ejecutar Distribución"
              onPress={handleDistribute}
              loading={isSubmitting}
              disabled={!canSubmit || isSubmitting}
            />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>

      <BottomSheetPicker
        visible={pickerTarget !== null}
        onClose={() => setPickerTarget(null)}
        title={
          pickerTarget === 'tcDebitoId'
            ? 'Elegir Tarjeta de Débito Automático'
            : 'Elegir Entidad y Cuenta'
        }
        sections={pickerTarget === 'tcDebitoId' ? tcSections : liquidezSections}
        selectedId={pickerTarget ? roles[pickerTarget] : undefined}
        onSelect={(item) => {
          if (pickerTarget) updateRole(pickerTarget, item.id);
        }}
      />
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  card: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '90%',
    paddingBottom: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  body: {
    padding: 18,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  miniInput: {
    height: 46,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 15,
    fontWeight: '600',
  },
});
