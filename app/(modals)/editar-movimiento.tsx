import React, { useState } from 'react';
import { View, StyleSheet, TextInput, Alert, Platform } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SecureFormTemplate } from '../../src/templates/SecureFormTemplate';
import { AmountInput, PickerCard, BottomSheetPicker, BankingText, SecureButton } from '../../src/components/ui';
import { useCuentas } from '../../src/hooks/useCuentas';
import { useDashboardV2 } from '../../src/hooks/useEfinanceV2';
import { useCategorias } from '../../src/hooks/useCategorias';
import { useMovimientos } from '../../src/hooks/useMovimientos';
import { useCotizacion } from '../../src/hooks/useCotizacion';
import { Moneda, TipoMovimiento } from '../../src/types/domain';
import { parseAmountInput, toPYG } from '../../src/utils/formatters';
import { groupAccountsByEntity, groupCategoriesByMacro } from '../../src/utils/grouping';
import { useTheme } from '../../src/context/ThemeContext';

export default function EditarMovimientoModal() {
  const router = useRouter();
  const { theme } = useTheme();
  const params = useLocalSearchParams<any>();

  const { cuentas } = useCuentas();
  const { data: dashboardV2 } = useDashboardV2();
  const { categorias } = useCategorias();
  const { actualizarMovimiento, eliminarMovimiento, isUpdating, isDeleting } = useMovimientos();
  const { cotizacion } = useCotizacion();

  const [tipo, setTipo] = useState<TipoMovimiento>((params.tipo as TipoMovimiento) || 'Gasto');
  const [moneda] = useState<Moneda>((params.moneda as Moneda) || 'PYG');
  const [amountStr, setAmountStr] = useState(String(params.monto || ''));
  const [selectedCuentaId, setSelectedCuentaId] = useState(params.idCuenta || '');
  const [selectedCategoriaMacro, setSelectedCategoriaMacro] = useState(params.categoriaMacro || '');
  const [selectedSubcategoria, setSelectedSubcategoria] = useState(params.subcategoria || '');
  const [nota, setNota] = useState(params.descripcion || '');
  const [fecha, setFecha] = useState(params.fecha || '');

  const [showCuentaPicker, setShowCuentaPicker] = useState(false);
  const [showCategoriaPicker, setShowCategoriaPicker] = useState(false);

  const rawAmount = parseAmountInput(amountStr, moneda);
  const selectedCuenta = cuentas.find((c) => c.id === selectedCuentaId);
  const isValid = rawAmount > 0 && !!selectedCuentaId && !!selectedCategoriaMacro;

  const handleUpdate = async () => {
    if (!isValid) return;

    try {
      await actualizarMovimiento({
        rowIndex: Number(params.rowIndex),
        id: params.id,
        fecha,
        tipo,
        idCuenta: selectedCuentaId,
        categoriaMacro: selectedCategoriaMacro,
        subcategoria: selectedSubcategoria,
        moneda,
        monto: rawAmount,
        montoPYG: toPYG(rawAmount, moneda, cotizacion),
        tasaCambio: cotizacion,
        descripcion: nota.trim() || selectedSubcategoria,
      });

      router.back();
    } catch (err: any) {
      alert(`Error al actualizar: ${err.message}`);
    }
  };

  const handleDelete = async () => {
    if (!params.rowIndex) return;

    const runDelete = async () => {
      try {
        await eliminarMovimiento(Number(params.rowIndex));
        router.back();
      } catch (err: any) {
        if (Platform.OS === 'web') {
          window.alert(`Error al eliminar: ${err.message}`);
        } else {
          Alert.alert('Error', `Error al eliminar: ${err.message}`);
        }
      }
    };

    if (Platform.OS === 'web') {
      const confirmed = window.confirm('¿Estás seguro de que querés eliminar este movimiento?');
      if (confirmed) {
        await runDelete();
      }
    } else {
      Alert.alert(
        'Eliminar movimiento',
        '¿Estás seguro de que querés eliminar este movimiento?',
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Eliminar',
            style: 'destructive',
            onPress: () => {
              void runDelete();
            },
          },
        ]
      );
    }
  };

  const cuentaSections = groupAccountsByEntity(cuentas, dashboardV2?.entidades);
  const categoriaSections = groupCategoriesByMacro(
    categorias.filter((c) => c.tipo === tipo)
  );

  return (
    <SecureFormTemplate
      title="Editar Movimiento"
      onClose={() => router.back()}
      submitTitle="Guardar Cambios"
      onSubmit={handleUpdate}
      isSubmitting={isUpdating}
      isValid={isValid}
      headerSlot={
        <AmountInput
          value={amountStr}
          onChangeValue={setAmountStr}
          currency={moneda}
        />
      }
    >
      <PickerCard
        label="CUENTA"
        value={selectedCuenta?.nombre}
        placeholder="Seleccionar cuenta..."
        iconName="wallet-outline"
        onPress={() => setShowCuentaPicker(true)}
      />

      <PickerCard
        label="CATEGORÍA & SUBCATEGORÍA"
        value={
          selectedCategoriaMacro
            ? `${selectedCategoriaMacro}${selectedSubcategoria ? ` → ${selectedSubcategoria}` : ''}`
            : ''
        }
        placeholder="Elegir categoría..."
        iconName="pricetag-outline"
        onPress={() => setShowCategoriaPicker(true)}
      />

      <View style={styles.inputBlock}>
        <BankingText variant="label" tone="muted" style={{ marginBottom: 6 }}>
          DESCRIPCIÓN / NOTA
        </BankingText>
        <TextInput
          value={nota}
          onChangeText={setNota}
          placeholder="Nota del movimiento"
          placeholderTextColor={theme.colors.inkMuted}
          style={[
            styles.textInput,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.lineSubtle,
              color: theme.colors.ink,
              borderRadius: theme.radii.control,
            },
          ]}
        />
      </View>

      <SecureButton
        title="Eliminar Movimiento"
        onPress={handleDelete}
        loading={isDeleting}
        variant="danger"
        style={{ marginTop: 24 }}
      />

      <BottomSheetPicker
        visible={showCuentaPicker}
        onClose={() => setShowCuentaPicker(false)}
        title="Elegir Entidad y Producto"
        sections={cuentaSections}
        selectedId={selectedCuentaId}
        onSelect={(it) => setSelectedCuentaId(it.id)}
      />

      <BottomSheetPicker
        visible={showCategoriaPicker}
        onClose={() => setShowCategoriaPicker(false)}
        title="Elegir Categoría"
        sections={categoriaSections}
        groupMode="drilldown"
        onSelect={(it) => {
          setSelectedCategoriaMacro(it.subtitle || it.title);
          setSelectedSubcategoria(it.title);
        }}
      />
    </SecureFormTemplate>
  );
}

const styles = StyleSheet.create({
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

