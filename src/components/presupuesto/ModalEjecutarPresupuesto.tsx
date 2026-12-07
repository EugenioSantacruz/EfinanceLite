import React, { useState } from 'react';
import {
  Modal,
  View,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
} from 'react-native';
import {
  BankingText,
  AmountInput,
  PickerCard,
  BottomSheetPicker,
  SecureButton,
  IconBadge,
} from '../ui';
import { useCuentas } from '../../hooks/useCuentas';
import { useDashboardV2 } from '../../hooks/useEfinanceV2';
import { usePresupuestos } from '../../hooks/usePresupuestos';
import { useTheme } from '../../context/ThemeContext';
import { useResponsive } from '../../hooks/useResponsive';
import { Presupuesto } from '../../types/domain';
import { getCategoryIcon, getAccountIcon } from '../../utils/icons';
import { formatMoney, parseAmountInput } from '../../utils/formatters';
import { groupAccountsByEntity } from '../../utils/grouping';
import { X, CheckCircle2, Calendar, CreditCard, AlertCircle } from 'lucide-react-native';

interface ModalEjecutarPresupuestoProps {
  visible: boolean;
  presupuesto: Presupuesto | null;
  onClose: () => void;
  onSuccess?: () => void;
}

export const ModalEjecutarPresupuesto: React.FC<ModalEjecutarPresupuestoProps> = ({
  visible,
  presupuesto,
  onClose,
  onSuccess,
}) => {
  const { theme } = useTheme();
  const { isWide, sheetMaxWidth } = useResponsive();
  const { cuentas } = useCuentas();
  const { data: dashboardV2 } = useDashboardV2();
  const { ejecutarPresupuestoFijo, isEjecutando } = usePresupuestos();

  // Cuentas disponibles para debitar (no préstamos)
  const cuentasDisponibles = cuentas.filter((c) => c.tipo !== 'Préstamo');

  const [idCuenta, setIdCuenta] = useState<string>(cuentasDisponibles[0]?.id || '');
  const [montoStr, setMontoStr] = useState<string>('');
  const [cuentaPickerVisible, setCuentaPickerVisible] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Inicializar el modal cuando se abra
  React.useEffect(() => {
    if (visible && presupuesto) {
      setMontoStr(String(presupuesto.limite || 0));
      setErrorMsg(null);
      if (!idCuenta && cuentasDisponibles.length > 0) {
        setIdCuenta(cuentasDisponibles[0].id);
      }
    }
  }, [visible, presupuesto]);

  if (!presupuesto) return null;

  const cuentaSeleccionada = cuentas.find((c) => c.id === idCuenta) || cuentasDisponibles[0];
  const macroName = presupuesto.categoriaMacro || presupuesto.macro || 'Gasto';
  const subName = presupuesto.subcategoria || 'General';
  const CatIcon = getCategoryIcon(macroName, subName);

  const handleConfirmar = async () => {
    const numericMonto = parseAmountInput(montoStr, cuentaSeleccionada?.moneda || 'PYG');
    if (numericMonto <= 0) {
      setErrorMsg('Ingresá un monto válido para ejecutar.');
      return;
    }
    if (!cuentaSeleccionada) {
      setErrorMsg('Seleccioná una cuenta de pago.');
      return;
    }

    setErrorMsg(null);

    try {
      await ejecutarPresupuestoFijo({
        rowIndex: presupuesto.rowIndex,
        macro: macroName,
        subcategoria: subName,
        monto: numericMonto,
        idCuenta: cuentaSeleccionada.id,
        moneda: cuentaSeleccionada.moneda,
        descripcion: `Ejecución Presupuesto: ${macroName} - ${subName}`,
      });

      onClose();
      if (onSuccess) onSuccess();
      if (Platform.OS !== 'web') {
        Alert.alert(
          '¡Pago Ejecutado!',
          `Se registró el pago de ${formatMoney(numericMonto, cuentaSeleccionada.moneda)} con ${cuentaSeleccionada.nombre}.`
        );
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error al procesar el pago.');
    }
  };

  const cuentaSections = groupAccountsByEntity(cuentasDisponibles, dashboardV2?.entidades);

  return (
    <Modal visible={visible} transparent animationType={isWide ? 'fade' : 'slide'} onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={[styles.overlay, isWide && { justifyContent: 'center', alignItems: 'center', padding: 20 }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View
          style={[
            styles.modalCard,
            { backgroundColor: theme.colors.surface },
            isWide && { width: '100%', maxWidth: sheetMaxWidth, borderRadius: 20 },
          ]}
        >
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: theme.colors.line }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
              <IconBadge icon={CatIcon} tone="cobalt" boxSize={36} size={18} style={{ marginRight: 10 }} />
              <View style={{ flex: 1 }}>
                <BankingText variant="title" tone="ink" numberOfLines={1}>
                  Ejecutar Pago Fijo
                </BankingText>
                <BankingText variant="caption" tone="muted" numberOfLines={1}>
                  {macroName} • {subName} (Día {presupuesto.diaVencimiento || 1})
                </BankingText>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <X size={22} color={theme.colors.inkMuted} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
            {/* Monto Input */}
            <View style={{ marginBottom: 16 }}>
              <BankingText variant="captionMedium" tone="muted" style={{ marginBottom: 6 }}>
                CONFIRMAR MONTO A EJECUTAR
              </BankingText>
              <AmountInput
                value={montoStr}
                onChangeValue={setMontoStr}
                currency={cuentaSeleccionada?.moneda || 'PYG'}
                accountName={cuentaSeleccionada?.nombre}
              />
            </View>

            {/* Selector de Cuenta */}
            <View style={{ marginBottom: 20 }}>
              <PickerCard
                label="CUENTA DE DÉBITO"
                value={cuentaSeleccionada ? `${cuentaSeleccionada.nombre} (${formatMoney(cuentaSeleccionada.saldo, cuentaSeleccionada.moneda)})` : undefined}
                placeholder="Seleccionar cuenta de pago"
                lucideIcon={cuentaSeleccionada ? getAccountIcon(cuentaSeleccionada.tipo) : CreditCard}
                onPress={() => setCuentaPickerVisible(true)}
              />
            </View>

            {errorMsg && (
              <View
                style={[
                  styles.errorBox,
                  { backgroundColor: theme.colors.dangerSoft, borderColor: theme.colors.danger },
                ]}
              >
                <AlertCircle size={16} color={theme.colors.danger} style={{ marginRight: 6 }} />
                <BankingText variant="captionMedium" tone="danger" style={{ flex: 1 }}>
                  {errorMsg}
                </BankingText>
              </View>
            )}

            <View style={[styles.infoBox, { backgroundColor: theme.colors.surfaceSubtle }]}>
              <CheckCircle2 size={16} color={theme.colors.emerald} style={{ marginRight: 6 }} />
              <BankingText variant="caption" tone="muted" style={{ flex: 1 }}>
                Al confirmar, se creará un movimiento en Historial y este compromiso quedará registrado como Ejecutado para el mes en curso.
              </BankingText>
            </View>
          </ScrollView>

          {/* Footer Actions */}
          <View style={[styles.footer, { borderTopColor: theme.colors.line }]}>
            <TouchableOpacity
              onPress={onClose}
              style={[styles.cancelBtn, { borderColor: theme.colors.line }]}
            >
              <BankingText variant="bodySemibold" tone="muted">
                Cancelar
              </BankingText>
            </TouchableOpacity>

            <View style={{ flex: 1, marginLeft: 10 }}>
              <SecureButton
                title={isEjecutando ? 'Registrando...' : 'Confirmar Pago'}
                onPress={handleConfirmar}
                disabled={isEjecutando}
              />
            </View>
          </View>
        </View>

        <BottomSheetPicker
          visible={cuentaPickerVisible}
          onClose={() => setCuentaPickerVisible(false)}
          title="Seleccionar Cuenta de Pago"
          sections={cuentaSections}
          selectedId={cuentaSeleccionada?.id}
          onSelect={(item) => {
            setIdCuenta(item.id);
            setCuentaPickerVisible(false);
          }}
        />
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '85%',
    paddingBottom: Platform.OS === 'ios' ? 30 : 20,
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
    paddingHorizontal: 18,
    paddingTop: 16,
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    marginBottom: 16,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 14,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  cancelBtn: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
