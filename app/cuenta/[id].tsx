import React, { useEffect, useState } from 'react';
import { Alert, View, StyleSheet, TouchableOpacity, Modal, TextInput } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { BaseContainerTemplate, ActionItem } from '../../src/templates/BaseContainerTemplate';
import {
  BankingText,
  Money,
  Card,
  SectionHeader,
  ListRow,
  EmptyState,
  SecureButton,
  SkeletonList,
  IconBadge,
} from '../../src/components/ui';
import { useCuentas } from '../../src/hooks/useCuentas';
import { useMovimientos } from '../../src/hooks/useMovimientos';
import { useCardPins } from '../../src/hooks/useCardPins';
import { useTheme } from '../../src/context/ThemeContext';
import { usePrivacy } from '../../src/context/PrivacyContext';
import { useBiometrics } from '../../src/context/BiometricContext';
import { useResponsive } from '../../src/hooks/useResponsive';
import { verifyBiometrics } from '../../src/utils/biometrics';
import { getCategoryIcon } from '../../src/utils/icons';
import { formatDateDMY } from '../../src/utils/dates';
import { isTarjetaCredito } from '../../src/utils/accounts';
import {
  ArrowLeftRight,
  PlusCircle,
  CreditCard,
  Sparkles,
  ChevronLeft,
  KeyRound,
  Eye,
  EyeOff,
  Pencil,
  Trash2,
} from 'lucide-react-native';

export default function DetalleCuentaScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const { hidden } = usePrivacy();
  const { biometricsEnabled } = useBiometrics();
  const { modalMaxWidth } = useResponsive();
  const { id } = useLocalSearchParams<{ id: string }>();

  const { cuentas, isLoading: loadingCuentas, refetch: refetchCuentas, isRefetching } = useCuentas();
  const { movimientos, isLoading: loadingMovimientos, refetch: refetchMovimientos } = useMovimientos(100);
  const { getCardPin, saveCardPin, removeCardPin } = useCardPins();

  const [pinVisible, setPinVisible] = useState(false);
  const [verifyingFaceId, setVerifyingFaceId] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');

  useEffect(() => {
    if (!pinVisible) return;
    const timer = setTimeout(() => setPinVisible(false), 15000);
    return () => clearTimeout(timer);
  }, [pinVisible]);

  const handleRefresh = () => {
    refetchCuentas();
    refetchMovimientos();
  };

  const cuenta = cuentas.find((c) => c.id === id);
  const cuentaMovimientos = movimientos.filter((m) => m.idCuenta === id);

  const isCreditCard = isTarjetaCredito(cuenta?.tipo);
  const isEfectivo = String(cuenta?.tipo || '').toLowerCase().includes('efectivo');
  const savedPin = getCardPin(cuenta?.id);
  const deudaActual = isCreditCard ? Math.abs(Math.min(0, cuenta?.saldo || 0)) : 0;
  const disponible = isCreditCard
    ? cuenta?.creditoDisponible !== undefined
      ? cuenta.creditoDisponible
      : Math.max(0, (cuenta?.limiteCredito || 0) - deudaActual)
    : 0;

  const requireFaceId = async (): Promise<boolean> => {
    if (!biometricsEnabled) {
      Alert.alert(
        'Face ID requerido',
        'Vinculá tu Face ID en Ajustes → Seguridad para ver o modificar el PIN de tus tarjetas.'
      );
      return false;
    }
    if (verifyingFaceId) return false;
    setVerifyingFaceId(true);
    const res = await verifyBiometrics();
    setVerifyingFaceId(false);
    if (!res.success) {
      Alert.alert('Face ID no verificado', res.error || 'No se pudo verificar tu identidad.');
      return false;
    }
    return true;
  };

  const handleToggleRevealPin = async () => {
    if (pinVisible) {
      setPinVisible(false);
      return;
    }
    const ok = await requireFaceId();
    if (ok) setPinVisible(true);
  };

  const handleOpenPinModal = async () => {
    if (savedPin) {
      const ok = await requireFaceId();
      if (!ok) return;
    }
    setPinInput(savedPin);
    setPinModalOpen(true);
  };

  const handleSavePin = async () => {
    if (!cuenta?.id) return;
    const clean = pinInput.replace(/\D/g, '');
    if (clean.length < 4) return;
    await saveCardPin(cuenta.id, clean);
    setPinModalOpen(false);
  };

  const handleDeletePin = async () => {
    if (!cuenta?.id) return;
    await removeCardPin(cuenta.id);
    setPinVisible(false);
    setPinModalOpen(false);
  };

  const actions: ActionItem[] = [
    ...(isCreditCard
      ? [
          {
            id: 'pagar_tc',
            label: 'Pagar TC',
            lucideIcon: CreditCard,
            onPress: () =>
              router.push({
                pathname: '/(modals)/pagar-tarjeta',
                params: { tarjetaId: cuenta?.id },
              }),
          },
        ]
      : []),
    {
      id: 'ajustar',
      label: 'Conciliar',
      lucideIcon: Sparkles,
      onPress: () =>
        router.push({
          pathname: '/(modals)/ajustar-saldo',
          params: { cuentaId: cuenta?.id },
        }),
    },
    {
      id: 'transferir',
      label: 'Transferir',
      lucideIcon: ArrowLeftRight,
      onPress: () => router.push('/(modals)/transferir'),
    },
    {
      id: 'nuevo',
      label: 'Registrar',
      lucideIcon: PlusCircle,
      onPress: () => router.push('/(modals)/registrar'),
    },
  ];

  return (
    <BaseContainerTemplate
      title={cuenta?.nombre || 'Detalle de Cuenta'}
      balanceSubtitle={
        isCreditCard
          ? 'DEUDA ACUMULADA EN TARJETA'
          : `SALDO ACTUAL (${cuenta?.tipo || 'Cuenta'})`
      }
      balanceAmount={isCreditCard ? deudaActual : cuenta?.saldo || 0}
      balanceCurrency={cuenta?.moneda || 'PYG'}
      actions={actions}
      isLoadingHero={loadingCuentas || isRefetching}
      isRefreshing={isRefetching}
      onRefresh={handleRefresh}
      headerRightSlot={
        <TouchableOpacity
          onPress={() => router.back()}
          style={[styles.backBtn, { backgroundColor: theme.colors.surfaceSubtle }]}
          activeOpacity={0.7}
        >
          <ChevronLeft size={20} color={theme.colors.ink} />
        </TouchableOpacity>
      }
    >
      {/* PIN de la Tarjeta (solo local en el dispositivo, sin guardar número de tarjeta) */}
      {cuenta && !isEfectivo && (
        <Card variant="surface" style={styles.pinCard}>
          <View style={styles.pinRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
              <IconBadge
                icon={KeyRound}
                tone={savedPin ? 'cobalt' : 'muted'}
                boxSize={36}
                size={18}
                style={{ marginRight: 12 }}
              />
              <View style={{ flex: 1 }}>
                <BankingText variant="bodySemibold" tone="ink">
                  {isCreditCard ? 'PIN de la Tarjeta' : 'PIN Tarjeta de Débito'}
                </BankingText>
                <BankingText variant="caption" tone="muted">
                  {savedPin
                    ? pinVisible && !hidden
                      ? `PIN actual: ${savedPin}`
                      : 'Guardado localmente (••••)'
                    : 'Guardá tu PIN para consultarlo al pagar'}
                </BankingText>
              </View>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {savedPin ? (
                <>
                  <TouchableOpacity
                    activeOpacity={0.75}
                    disabled={verifyingFaceId}
                    onPress={handleToggleRevealPin}
                    style={[
                      styles.pinActionBtn,
                      {
                        backgroundColor: pinVisible && !hidden ? theme.colors.navy : theme.colors.surfaceSubtle,
                        borderColor: theme.colors.line,
                      },
                    ]}
                  >
                    {pinVisible && !hidden ? (
                      <EyeOff size={15} color="#FFFFFF" />
                    ) : (
                      <Eye size={15} color={theme.colors.navy} />
                    )}
                    <BankingText
                      variant="captionMedium"
                      style={{
                        color: pinVisible && !hidden ? '#FFFFFF' : theme.colors.navy,
                        fontWeight: '700',
                        marginLeft: 5,
                      }}
                    >
                      {verifyingFaceId ? 'Face ID...' : pinVisible && !hidden ? savedPin : 'Ver con Face ID'}
                    </BankingText>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={handleOpenPinModal}
                    style={[
                      styles.pinIconBtn,
                      { backgroundColor: theme.colors.surfaceSubtle, borderColor: theme.colors.line },
                    ]}
                    accessibilityLabel="Editar PIN"
                  >
                    <Pencil size={15} color={theme.colors.inkSoft} />
                  </TouchableOpacity>
                </>
              ) : (
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={handleOpenPinModal}
                  style={[
                    styles.pinActionBtn,
                    { backgroundColor: theme.colors.surfaceSubtle, borderColor: theme.colors.line },
                  ]}
                >
                  <BankingText variant="captionMedium" tone="cobalt" style={{ fontWeight: '700' }}>
                    + Añadir PIN
                  </BankingText>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </Card>
      )}

      {/* Información Específica y Botón Dedicado si es Tarjeta de Crédito */}
      {isCreditCard && cuenta && (
        <Card variant="surface" style={styles.cardInfo}>
          <SectionHeader title="ESTADO DE LÍNEA DE CRÉDITO & CICLO" />
          <View style={styles.infoRow}>
            <BankingText variant="caption" tone="soft">
              Límite Total de Crédito:
            </BankingText>
            <Money value={cuenta.limiteCredito || 0} currency={cuenta.moneda} variant="bodySemibold" />
          </View>
          <View style={styles.infoRow}>
            <BankingText variant="caption" tone="soft">
              Crédito Disponible Hoy:
            </BankingText>
            <Money value={disponible} currency={cuenta.moneda} variant="bodySemibold" tone="emerald" />
          </View>
          <View style={styles.infoRow}>
            <BankingText variant="caption" tone="soft">
              Pago Mínimo del Mes:
            </BankingText>
            <Money value={cuenta.pagoMinimo || 0} currency={cuenta.moneda} variant="bodySemibold" />
          </View>
          <View style={styles.infoRow}>
            <BankingText variant="caption" tone="soft">
              Día de Cierre / Vencimiento:
            </BankingText>
            <BankingText variant="bodySemibold" tone="ink">
              Cierra día {cuenta.diaCierre || cuenta.fechaCierre || '-'} • Vence día{' '}
              {cuenta.diaVencimiento || cuenta.fechaVencimiento || '-'}
            </BankingText>
          </View>

          <SecureButton
            title="Pagar Tarjeta (Total, Mínimo u Otro Monto)"
            variant="primary"
            onPress={() =>
              router.push({
                pathname: '/(modals)/pagar-tarjeta',
                params: { tarjetaId: cuenta.id },
              })
            }
            style={{ marginTop: 14 }}
          />
        </Card>
      )}

      {/* Movimientos de la Cuenta */}
      <View style={{ marginTop: 16, marginBottom: 24 }}>
        <SectionHeader title="MOVIMIENTOS DE ESTA CUENTA" />
        <Card variant="surface">
          {loadingMovimientos || isRefetching ? (
            <SkeletonList rows={5} />
          ) : cuentaMovimientos.length === 0 ? (
            <EmptyState title="No hay movimientos registrados en esta cuenta" />
          ) : (
            cuentaMovimientos.map((m, idx) => (
              <ListRow
                key={m.id || idx}
                lucideIcon={getCategoryIcon(m.categoriaMacro, m.subcategoria)}
                title={m.descripcion || m.subcategoria}
                subtitle={`${m.categoriaMacro}${m.subcategoria ? ` → ${m.subcategoria}` : ''} • ${formatDateDMY(m.fecha)}`}
                rightAmount={m.monto}
                currency={m.moneda}
                type={m.tipo}
                showDivider={idx < cuentaMovimientos.length - 1}
                onPress={() =>
                  router.push({
                    pathname: '/(modals)/editar-movimiento',
                    params: { ...m },
                  })
                }
              />
            ))
          )}
        </Card>
      </View>

      {/* Modal para guardar / editar el PIN de la tarjeta */}
      <Modal
        visible={pinModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPinModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <Card variant="surface" style={[styles.modalCard, { maxWidth: modalMaxWidth }]}>
            <BankingText variant="title" tone="ink" style={{ marginBottom: 4 }}>
              {savedPin ? 'Editar PIN' : 'Guardar PIN'}
            </BankingText>
            <BankingText variant="caption" tone="soft" style={{ marginBottom: 14 }}>
              Se guarda solo en tu dispositivo (no se sube a Google Sheets) y queda protegido por tu PIN Maestro.
            </BankingText>

            <TextInput
              style={[
                styles.modalInput,
                {
                  color: theme.colors.ink,
                  borderColor: theme.colors.line,
                  backgroundColor: theme.colors.surfaceSubtle,
                },
              ]}
              keyboardType="numeric"
              maxLength={8}
              value={pinInput}
              onChangeText={(txt) => setPinInput(txt.replace(/\D/g, ''))}
              placeholder="Ej: 1234"
              placeholderTextColor={theme.colors.inkMuted}
              autoFocus
            />

            <View style={styles.modalActions}>
              {savedPin ? (
                <TouchableOpacity
                  onPress={handleDeletePin}
                  style={[styles.deletePinBtn, { borderColor: theme.colors.danger }]}
                  accessibilityLabel="Borrar PIN"
                >
                  <Trash2 size={16} color={theme.colors.danger} />
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity
                onPress={() => setPinModalOpen(false)}
                style={[styles.cancelBtn, { borderColor: theme.colors.line }]}
              >
                <BankingText variant="bodySemibold" tone="soft">
                  Cancelar
                </BankingText>
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <SecureButton
                  title="Guardar PIN"
                  disabled={pinInput.replace(/\D/g, '').length < 4}
                  onPress={handleSavePin}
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
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinCard: {
    padding: 14,
    marginBottom: 12,
  },
  pinRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  pinActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  pinIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardInfo: {
    padding: 16,
    marginBottom: 8,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    padding: 18,
    borderRadius: 16,
  },
  modalInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: 6,
    textAlign: 'center',
    marginBottom: 16,
  },
  modalActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  deletePinBtn: {
    width: 44,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
