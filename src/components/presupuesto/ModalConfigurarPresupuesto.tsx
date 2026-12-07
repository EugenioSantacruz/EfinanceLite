import React, { useState } from 'react';
import {
  Modal,
  View,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  TextInput,
  Alert,
} from 'react-native';
import {
  BankingText,
  AmountInput,
  PickerCard,
  BottomSheetPicker,
  SecureButton,
  Chip,
  IconBadge,
} from '../ui';
import { useCategorias } from '../../hooks/useCategorias';
import { usePresupuestos } from '../../hooks/usePresupuestos';
import { useTheme } from '../../context/ThemeContext';
import { useResponsive } from '../../hooks/useResponsive';
import { Presupuesto, TipoPresupuesto } from '../../types/domain';
import { getCategoryIcon } from '../../utils/icons';
import { formatMoney, parseAmountInput } from '../../utils/formatters';
import { X, Tag, Calendar, AlertCircle } from 'lucide-react-native';

interface ModalConfigurarPresupuestoProps {
  visible: boolean;
  presupuestoParaEditar?: Presupuesto | null;
  onClose: () => void;
  onSuccess?: () => void;
}

export const ModalConfigurarPresupuesto: React.FC<ModalConfigurarPresupuestoProps> = ({
  visible,
  presupuestoParaEditar,
  onClose,
  onSuccess,
}) => {
  const { theme } = useTheme();
  const { isWide, sheetMaxWidth } = useResponsive();
  const { categorias, macrosGasto } = useCategorias();
  const { guardarPresupuesto, isSaving } = usePresupuestos();

  const [tipoPresupuesto, setTipoPresupuesto] = useState<TipoPresupuesto>('Variable');
  const [macro, setMacro] = useState<string>('');
  const [subcategoria, setSubcategoria] = useState<string>('TODAS');
  const [limiteStr, setLimiteStr] = useState<string>('');
  const [diaVencimientoStr, setDiaVencimientoStr] = useState<string>('1');
  const [macroPickerVisible, setMacroPickerVisible] = useState(false);
  const [subPickerVisible, setSubPickerVisible] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Cargar datos en edición o resetear cuando se abre el modal
  React.useEffect(() => {
    if (visible) {
      setErrorMsg(null);
      if (presupuestoParaEditar) {
        setTipoPresupuesto(presupuestoParaEditar.tipoPresupuesto || 'Variable');
        setMacro(presupuestoParaEditar.categoriaMacro || presupuestoParaEditar.macro || '');
        setSubcategoria(presupuestoParaEditar.subcategoria || 'TODAS');
        setLimiteStr(String(presupuestoParaEditar.limite || ''));
        setDiaVencimientoStr(String(presupuestoParaEditar.diaVencimiento || 1));
      } else {
        setTipoPresupuesto('Variable');
        setMacro(macrosGasto[0] || 'Alimentación');
        setSubcategoria('TODAS');
        setLimiteStr('');
        setDiaVencimientoStr('15');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, presupuestoParaEditar]);

  // Subcategorías según la macro seleccionada
  const subcategoriasDisponibles = React.useMemo(() => {
    if (!macro) return [];
    return categorias
      .filter((c) => c.categoriaMacro === macro && c.tipo === 'Gasto')
      .map((c) => c.subcategoria)
      .filter(Boolean);
  }, [macro, categorias]);

  const handleGuardar = async () => {
    const lim = parseAmountInput(limiteStr, 'PYG');
    if (!macro) {
      setErrorMsg('Seleccioná una categoría macro.');
      return;
    }
    if (lim <= 0) {
      setErrorMsg('Ingresá un monto límite mayor a cero.');
      return;
    }

    let dia = parseInt(diaVencimientoStr, 10);
    if (tipoPresupuesto === 'Fijo') {
      if (isNaN(dia) || dia < 1 || dia > 31) {
        setErrorMsg('El día de vencimiento debe estar entre 1 y 31.');
        return;
      }
    } else {
      dia = 1;
    }

    setErrorMsg(null);

    try {
      await guardarPresupuesto({
        rowIndex: presupuestoParaEditar?.rowIndex,
        categoriaMacro: macro,
        macro: macro,
        subcategoria: subcategoria || 'TODAS',
        limite: lim,
        tipoPresupuesto: tipoPresupuesto,
        diaVencimiento: dia,
        alerta: 0.8,
      });

      onClose();
      if (onSuccess) onSuccess();
      if (Platform.OS !== 'web') {
        Alert.alert(
          '¡Presupuesto Guardado!',
          presupuestoParaEditar ? 'El presupuesto se actualizó correctamente.' : 'Se dio de alta el nuevo presupuesto.'
        );
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error guardando presupuesto.');
    }
  };

  const macroPickerItems = macrosGasto.map((m) => ({
    id: m,
    title: m,
    lucideIcon: getCategoryIcon(m),
  }));

  const subPickerItems = [
    { id: 'TODAS', title: 'TODAS (Toda la categoría)', lucideIcon: Tag },
    ...subcategoriasDisponibles.map((s) => ({
      id: s,
      title: s,
      lucideIcon: getCategoryIcon(macro, s),
    })),
  ];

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
              <IconBadge
                icon={getCategoryIcon(macro, subcategoria)}
                tone="cobalt"
                boxSize={36}
                size={18}
                style={{ marginRight: 10 }}
              />
              <View style={{ flex: 1 }}>
                <BankingText variant="title" tone="ink">
                  {presupuestoParaEditar ? 'Editar Presupuesto' : 'Nuevo Presupuesto'}
                </BankingText>
                <BankingText variant="caption" tone="muted">
                  Definí tu techo mensual o compromiso fijo
                </BankingText>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <X size={22} color={theme.colors.inkMuted} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
            {/* Tipo de Presupuesto: Fijo o Variable */}
            <View style={{ marginBottom: 16 }}>
              <BankingText variant="captionMedium" tone="muted" style={{ marginBottom: 8 }}>
                TIPO DE PRESUPUESTO
              </BankingText>
              <View style={styles.typeSelectorRow}>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setTipoPresupuesto('Variable')}
                  style={[
                    styles.typeBtn,
                    {
                      backgroundColor: tipoPresupuesto === 'Variable' ? theme.colors.navy : theme.colors.surfaceSubtle,
                      borderColor: tipoPresupuesto === 'Variable' ? theme.colors.navy : theme.colors.line,
                    },
                  ]}
                >
                  <BankingText
                    variant="bodySemibold"
                    tone={tipoPresupuesto === 'Variable' ? 'primaryText' : 'muted'}
                    style={{ textAlign: 'center' }}
                  >
                    Variable (Topes)
                  </BankingText>
                  <BankingText
                    variant="caption"
                    tone={tipoPresupuesto === 'Variable' ? 'primaryText' : 'soft'}
                    style={{ textAlign: 'center', marginTop: 2 }}
                  >
                    Súper, Combustible, Ocio
                  </BankingText>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setTipoPresupuesto('Fijo')}
                  style={[
                    styles.typeBtn,
                    {
                      backgroundColor: tipoPresupuesto === 'Fijo' ? theme.colors.navy : theme.colors.surfaceSubtle,
                      borderColor: tipoPresupuesto === 'Fijo' ? theme.colors.navy : theme.colors.line,
                    },
                  ]}
                >
                  <BankingText
                    variant="bodySemibold"
                    tone={tipoPresupuesto === 'Fijo' ? 'primaryText' : 'muted'}
                    style={{ textAlign: 'center' }}
                  >
                    Fijo (Compromiso)
                  </BankingText>
                  <BankingText
                    variant="caption"
                    tone={tipoPresupuesto === 'Fijo' ? 'primaryText' : 'soft'}
                    style={{ textAlign: 'center', marginTop: 2 }}
                  >
                    Auto, Alquiler, Seguros
                  </BankingText>
                </TouchableOpacity>
              </View>
            </View>

            {/* Categoría Macro */}
            <View style={{ marginBottom: 14 }}>
              <PickerCard
                label="CATEGORÍA MACRO"
                value={macro || undefined}
                placeholder="Seleccionar Categoría Macro"
                lucideIcon={getCategoryIcon(macro)}
                onPress={() => setMacroPickerVisible(true)}
              />
            </View>

            {/* Subcategoría */}
            <View style={{ marginBottom: 14 }}>
              <PickerCard
                label="SUBCATEGORÍA"
                value={subcategoria || 'TODAS'}
                placeholder="Seleccionar Subcategoría"
                lucideIcon={Tag}
                onPress={() => setSubPickerVisible(true)}
              />
            </View>

            {/* Monto Límite */}
            <View style={{ marginBottom: 14 }}>
              <BankingText variant="captionMedium" tone="muted" style={{ marginBottom: 6 }}>
                {tipoPresupuesto === 'Fijo' ? 'MONTO MENSUAL COMPROMETIDO' : 'LÍMITE MENSUAL (TOPE MÁXIMO)'}
              </BankingText>
              <AmountInput
                value={limiteStr}
                onChangeValue={setLimiteStr}
                currency="PYG"
                accountName="Guaraníes (PYG)"
              />
            </View>

            {/* Si es Fijo: Día de Vencimiento */}
            {tipoPresupuesto === 'Fijo' && (
              <View style={{ marginBottom: 16 }}>
                <BankingText variant="captionMedium" tone="muted" style={{ marginBottom: 6 }}>
                  DÍA DE VENCIMIENTO DEL MES (1 - 31)
                </BankingText>
                <View
                  style={[
                    styles.dayInputBox,
                    { backgroundColor: theme.colors.surfaceSubtle, borderColor: theme.colors.line },
                  ]}
                >
                  <Calendar size={18} color={theme.colors.navy} style={{ marginRight: 10 }} />
                  <TextInput
                    value={diaVencimientoStr}
                    onChangeText={setDiaVencimientoStr}
                    placeholder="Ej. 19"
                    placeholderTextColor={theme.colors.inkMuted}
                    keyboardType="number-pad"
                    maxLength={2}
                    style={[styles.textInput, { color: theme.colors.ink }]}
                  />
                  <BankingText variant="captionMedium" tone="muted">
                    de cada mes
                  </BankingText>
                </View>
              </View>
            )}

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
          </ScrollView>

          {/* Footer */}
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
                title={isSaving ? 'Guardando...' : presupuestoParaEditar ? 'Actualizar' : 'Crear Presupuesto'}
                onPress={handleGuardar}
                disabled={isSaving}
              />
            </View>
          </View>
        </View>

        {/* Macro Picker */}
        <BottomSheetPicker
          visible={macroPickerVisible}
          onClose={() => setMacroPickerVisible(false)}
          title="Seleccionar Categoría Macro"
          items={macroPickerItems}
          selectedId={macro}
          onSelect={(item) => {
            setMacro(item.id);
            setSubcategoria('TODAS');
            setMacroPickerVisible(false);
          }}
        />

        {/* Sub Picker */}
        <BottomSheetPicker
          visible={subPickerVisible}
          onClose={() => setSubPickerVisible(false)}
          title="Seleccionar Subcategoría"
          items={subPickerItems}
          selectedId={subcategoria}
          onSelect={(item) => {
            setSubcategoria(item.id);
            setSubPickerVisible(false);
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
    maxHeight: '88%',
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
  typeSelectorRow: {
    flexDirection: 'row',
    gap: 10,
  },
  typeBtn: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  dayInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  textInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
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
