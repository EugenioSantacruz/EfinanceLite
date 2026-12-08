import React, { useState, useMemo } from 'react';
import { View, Switch, StyleSheet, TouchableOpacity, TextInput, ScrollView, Linking } from 'react-native';
import { useRouter } from 'expo-router';
import { BaseContainerTemplate, ActionItem } from '../../src/templates/BaseContainerTemplate';
import { BankingText, Card, SectionHeader, ListRow, IconBadge, SecureButton, ColorMapPicker } from '../../src/components/ui';
import { useTheme } from '../../src/context/ThemeContext';
import { CustomThemeColors, resolveAccentTokens } from '../../src/constants/theme';
import { useAuth } from '../../src/context/AuthContext';
import { useBiometrics } from '../../src/context/BiometricContext';
import { useCotizacion } from '../../src/hooks/useCotizacion';
import { useCuentas } from '../../src/hooks/useCuentas';
import { useCategorias } from '../../src/hooks/useCategorias';
import { getAccountIcon } from '../../src/utils/icons';
import { formatMoney, formatAmountInputLive, parseAmountInput } from '../../src/utils/formatters';
import { isPrestamo } from '../../src/utils/accounts';
import { Moneda, TipoCuenta, TipoMovimiento } from '../../src/types/domain';
import {
  TrendingUp,
  ArrowLeftRight,
  PlusCircle,
  Moon,
  ScanFace,
  Sparkles,
  Lock,
  CheckCircle2,
  KeyRound,
  Eye,
  EyeOff,
  Building2,
  PieChart,
  Calculator,
  Wallet,
  CreditCard,
  Tag,
  FileSpreadsheet,
  LogOut,
  ExternalLink,
  Palette,
  Check,
} from 'lucide-react-native';

export default function AjustesScreen() {
  const router = useRouter();
  const { theme, mode, accentId, customColors, toggleTheme, setCustomColor, resetCustomColors } = useTheme();
  const [showColorMap, setShowColorMap] = useState(false);
  const [activeColorTarget, setActiveColorTarget] = useState<keyof CustomThemeColors>('primary');
  const { session, signOut } = useAuth();
  const { biometricsEnabled, enableAndEnroll, disableLock, updateMasterPin, lockNow } = useBiometrics();
  const { cotizacion } = useCotizacion();
  const {
    todasLasCuentas,
    customEntities,
    guardarCuenta,
    isSaving: isSavingCuenta,
    guardarEntidad,
    isSavingEntidad,
    cambiarEstadoActivaCuenta,
  } = useCuentas();
  const { guardarCategoria, isSavingCategoria } = useCategorias();

  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [toggleError, setToggleError] = useState<string | null>(null);
  const [enrollMessage, setEnrollMessage] = useState<string | null>(null);
  const [showPinEditor, setShowPinEditor] = useState(false);
  const [currentPinInput, setCurrentPinInput] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [pinMessage, setPinMessage] = useState<{ text: string; ok: boolean } | null>(null);

  // Estados para Creación Manual (Cuenta/Tarjeta, Entidad, Categoría)
  const [creatorTab, setCreatorTab] = useState<'cuenta' | 'entidad' | 'categoria'>('cuenta');
  const [creatorFeedback, setCreatorFeedback] = useState<{ text: string; ok: boolean } | null>(null);

  // 1. Nueva Cuenta / Tarjeta
  const [newAccNombre, setNewAccNombre] = useState('');
  const [newAccTipo, setNewAccTipo] = useState<TipoCuenta>('Banco');
  const [newAccBanco, setNewAccBanco] = useState('Ueno Bank');
  const [newAccMoneda, setNewAccMoneda] = useState<Moneda>('PYG');
  const [newAccSaldoStr, setNewAccSaldoStr] = useState('');
  const [newAccLimiteStr, setNewAccLimiteStr] = useState('');
  const [newAccDiaCierre, setNewAccDiaCierre] = useState('20');
  const [newAccDiaVto, setNewAccDiaVto] = useState('5');

  // 2. Nueva Entidad
  const [newEntNombre, setNewEntNombre] = useState('');
  const [newEntTipo, setNewEntTipo] = useState('Banco');

  // 3. Nueva Categoría
  const [newCatTipo, setNewCatTipo] = useState<TipoMovimiento>('Gasto');
  const [newCatMacro, setNewCatMacro] = useState('');
  const [newCatSub, setNewCatSub] = useState('');

  const availableEntities = useMemo(() => {
    const set = new Set<string>([
      'Ueno Bank',
      'Banco Continental',
      'Banco Basa',
      'Cooperativa Universitaria',
      'Caja Física / Efectivo',
    ]);
    todasLasCuentas.forEach((c) => {
      if (c.banco) set.add(c.banco);
    });
    customEntities.forEach((e) => {
      if (e.nombre) set.add(e.nombre);
    });
    return Array.from(set);
  }, [todasLasCuentas, customEntities]);

  const handleCreateAccount = async () => {
    setCreatorFeedback(null);
    if (!newAccNombre.trim()) {
      setCreatorFeedback({ text: 'Ingresá un nombre para la cuenta o tarjeta.', ok: false });
      return;
    }
    const isTC = newAccTipo === 'Tarjeta de Crédito' || newAccTipo === 'Tarjeta Crédito';
    const rawSaldo = parseAmountInput(newAccSaldoStr || '0', newAccMoneda);
    const rawLimite = parseAmountInput(newAccLimiteStr || '0', newAccMoneda);
    const finalSaldo = isTC ? -Math.abs(rawSaldo) : rawSaldo;

    try {
      await guardarCuenta({
        nombre: newAccNombre.trim(),
        tipo: newAccTipo,
        banco: newAccBanco.trim() || 'Banco',
        moneda: newAccMoneda,
        saldo: finalSaldo,
        saldoPYG: newAccMoneda === 'USD' ? Math.round(finalSaldo * cotizacion) : finalSaldo,
        limiteCredito: isTC ? rawLimite : 0,
        diaCierre: isTC ? Number(newAccDiaCierre) || 20 : undefined,
        diaVencimiento: isTC ? Number(newAccDiaVto) || 5 : undefined,
        activa: true,
      });
      setNewAccNombre('');
      setNewAccSaldoStr('');
      setNewAccLimiteStr('');
      setCreatorFeedback({
        text: `¡${newAccTipo} "${newAccNombre.trim()}" creada y activa en tu Billetera y Entidades!`,
        ok: true,
      });
    } catch (err: any) {
      setCreatorFeedback({ text: err?.message || 'Error al crear la cuenta.', ok: false });
    }
  };

  const handleCreateEntity = async () => {
    setCreatorFeedback(null);
    if (!newEntNombre.trim()) {
      setCreatorFeedback({ text: 'Ingresá el nombre del banco, cooperativa o financiera.', ok: false });
      return;
    }
    try {
      await guardarEntidad({
        nombre: newEntNombre.trim(),
        tipo: newEntTipo,
      });
      setNewAccBanco(newEntNombre.trim());
      setNewEntNombre('');
      setCreatorFeedback({
        text: `¡Entidad "${newEntNombre.trim()}" agregada! Ya aparece en Entidades y podés asignarle cuentas.`,
        ok: true,
      });
    } catch (err: any) {
      setCreatorFeedback({ text: err?.message || 'Error al crear entidad.', ok: false });
    }
  };

  const handleCreateCategory = async () => {
    setCreatorFeedback(null);
    if (!newCatMacro.trim() || !newCatSub.trim()) {
      setCreatorFeedback({ text: 'Completá la Categoría Macro y la Subcategoría.', ok: false });
      return;
    }
    try {
      await guardarCategoria({
        tipo: newCatTipo,
        categoriaMacro: newCatMacro.trim(),
        subcategoria: newCatSub.trim(),
      });
      setNewCatMacro('');
      setNewCatSub('');
      setCreatorFeedback({
        text: `¡Categoría "${newCatMacro.trim()} → ${newCatSub.trim()}" agregada al catálogo de ${newCatTipo}!`,
        ok: true,
      });
    } catch (err: any) {
      setCreatorFeedback({ text: err?.message || 'Error al crear categoría.', ok: false });
    }
  };

  const handleToggleBiometrics = async (val: boolean) => {
    setEnrollMessage(null);
    if (val) {
      const res = await enableAndEnroll();
      if (res.success) {
        setEnrollMessage('¡Tu Face ID quedó vinculado de forma exclusiva en este dispositivo!');
      } else {
        alert(res.error || 'No se pudo vincular Face ID.');
      }
    } else {
      await disableLock();
      setEnrollMessage('Face ID desvinculado. El ingreso sigue protegido por tu PIN de 6 dígitos.');
    }
  };

  const handleSaveNewPin = async () => {
    setPinMessage(null);
    const res = await updateMasterPin(currentPinInput.trim(), newPinInput.trim());
    if (res.success) {
      setPinMessage({ text: '¡PIN de 6 dígitos actualizado con éxito!', ok: true });
      setCurrentPinInput('');
      setNewPinInput('');
      setShowPinEditor(false);
    } else {
      setPinMessage({ text: res.error || 'Error al cambiar el PIN.', ok: false });
    }
  };

  const actions: ActionItem[] = [
    {
      id: 'cotizacion',
      label: 'Cotización',
      lucideIcon: TrendingUp,
      onPress: () => router.push('/(modals)/cotizacion'),
    },
    {
      id: 'ajustar',
      label: 'Conciliar',
      lucideIcon: Sparkles,
      onPress: () => router.push('/(modals)/ajustar-saldo'),
    },
    {
      id: 'transferir',
      label: 'Transferir',
      lucideIcon: ArrowLeftRight,
      onPress: () => router.push('/(modals)/transferir'),
    },
    {
      id: 'nueva_op',
      label: 'Registrar',
      lucideIcon: PlusCircle,
      onPress: () => router.push('/(modals)/registrar'),
    },
  ];

  return (
    <BaseContainerTemplate
      title="Ajustes y Configuración"
      balanceSubtitle="COTIZACIÓN DEL DÓLAR VIGENTE"
      balanceAmount={cotizacion}
      balanceCurrency="PYG"
      actions={actions}
    >
      {/* Cuenta de Google & Planilla */}
      <View style={{ marginTop: 8, marginBottom: 14 }}>
        <SectionHeader title="CUENTA DE GOOGLE & PLANILLA PROPIA" />
        <Card variant="surface">
          <View style={styles.preferenceRow}>
            <IconBadge icon={FileSpreadsheet} tone="emerald" style={{ marginRight: 12 }} />
            <View style={{ flex: 1 }}>
              <BankingText variant="bodySemibold" tone="ink">
                {session?.user?.name || 'Cuenta conectada'}
              </BankingText>
              <BankingText variant="caption" tone="soft">
                {session?.demoMode
                  ? 'Modo Demo local (sin Google Drive)'
                  : session?.user?.email || ''}
              </BankingText>
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: theme.colors.line }}>
            {!session?.demoMode && session?.spreadsheetId && (
              <SecureButton
                title="Abrir mi Sheet"
                onPress={() =>
                  Linking.openURL(
                    `https://docs.google.com/spreadsheets/d/${session.spreadsheetId}`
                  )
                }
                variant="secondary"
                icon={<ExternalLink size={16} color={theme.colors.ink} />}
                style={{ flex: 1 }}
              />
            )}
            <SecureButton
              title="Cerrar sesión"
              onPress={signOut}
              variant="danger"
              icon={<LogOut size={16} color="#FFFFFF" />}
              style={{ flex: 1 }}
            />
          </View>
        </Card>
      </View>

      {/* Preferencias de Apariencia & Seguridad */}
      <View style={{ marginTop: 8 }}>
        <SectionHeader title="APARIENCIA & SEGURIDAD BANCARIA (PIN + FACE ID)" />
        <Card variant="surface">
          {/* Modo Oscuro */}
          <View style={styles.preferenceRow}>
            <IconBadge icon={Moon} tone="cobalt" style={{ marginRight: 12 }} />
            <View style={{ flex: 1 }}>
              <BankingText variant="bodySemibold" tone="ink">
                Modo Oscuro
              </BankingText>
              <BankingText variant="caption" tone="soft">
                {mode === 'dark' ? 'Activado' : 'Desactivado'}
              </BankingText>
            </View>
            <Switch
              value={mode === 'dark'}
              onValueChange={toggleTheme}
              trackColor={{ false: theme.colors.surfaceSubtle, true: theme.colors.navy }}
            />
          </View>

          {/* Personalizar Colores */}
          <View style={[styles.preferenceRow, { borderTopWidth: 1, borderTopColor: theme.colors.line, flexDirection: 'column', alignItems: 'stretch' }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <IconBadge icon={Palette} tone="cobalt" style={{ marginRight: 12 }} />
              <View style={{ flex: 1 }}>
                <BankingText variant="bodySemibold" tone="ink">
                  Colores de la App
                </BankingText>
                <BankingText variant="caption" tone="soft">
                  Principal: {resolveAccentTokens(accentId).label}
                </BankingText>
              </View>
              <TouchableOpacity
                onPress={() => setShowColorMap((prev) => !prev)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 999,
                  backgroundColor: theme.colors.surfaceSubtle,
                  borderWidth: 1,
                  borderColor: theme.colors.line,
                  gap: 6,
                }}
              >
                <View
                  style={{
                    width: 14,
                    height: 14,
                    borderRadius: 7,
                    backgroundColor: theme.colors.primary,
                  }}
                />
                <BankingText variant="captionMedium" tone="ink">
                  {showColorMap ? 'Ocultar mapa' : 'Personalizar'}
                </BankingText>
              </TouchableOpacity>
            </View>
            {showColorMap && (
              <View style={{ marginTop: 14 }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                  {(
                    [
                      { key: 'primary', label: 'Principal', dot: theme.colors.primary },
                      { key: 'canvas', label: 'Fondo', dot: theme.colors.canvas },
                      { key: 'surface', label: 'Tarjetas', dot: theme.colors.surface },
                      { key: 'secondary', label: 'Secundario', dot: theme.colors.emerald },
                    ] as const
                  ).map((item) => {
                    const isSelected = activeColorTarget === item.key;
                    return (
                      <TouchableOpacity
                        key={item.key}
                        onPress={() => setActiveColorTarget(item.key)}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 6,
                          paddingHorizontal: 10,
                          paddingVertical: 6,
                          borderRadius: 999,
                          backgroundColor: isSelected ? theme.colors.primary : theme.colors.surfaceSubtle,
                          borderWidth: 1,
                          borderColor: isSelected ? theme.colors.primary : theme.colors.line,
                        }}
                      >
                        <View
                          style={{
                            width: 12,
                            height: 12,
                            borderRadius: 6,
                            backgroundColor: item.dot,
                            borderWidth: 1,
                            borderColor: theme.colors.line,
                          }}
                        />
                        <BankingText
                          variant="captionMedium"
                          tone={isSelected ? 'primaryText' : 'ink'}
                        >
                          {item.label}
                        </BankingText>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <ColorMapPicker
                  value={
                    activeColorTarget === 'primary'
                      ? customColors.primary || accentId
                      : activeColorTarget === 'canvas'
                      ? customColors.canvas || theme.colors.canvas
                      : activeColorTarget === 'surface'
                      ? customColors.surface || theme.colors.surface
                      : customColors.secondary || theme.colors.emerald
                  }
                  onChange={(val) => setCustomColor(activeColorTarget, val)}
                />

                {Object.keys(customColors).length > 0 && (
                  <TouchableOpacity
                    onPress={resetCustomColors}
                    style={{
                      marginTop: 12,
                      alignSelf: 'flex-end',
                      paddingHorizontal: 12,
                      paddingVertical: 6,
                      borderRadius: 8,
                      borderWidth: 1,
                      borderColor: theme.colors.line,
                    }}
                  >
                    <BankingText variant="captionMedium" tone="soft">
                      Restaurar colores originales
                    </BankingText>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </View>

          {/* Desbloqueo con Face ID */}
          <View style={[styles.preferenceRow, { borderTopWidth: 1, borderTopColor: theme.colors.line }]}>
            <IconBadge icon={ScanFace} tone="cobalt" style={{ marginRight: 12 }} />
            <View style={{ flex: 1, paddingRight: 8 }}>
              <BankingText variant="bodySemibold" tone="ink">
                Vincular mi Face ID en este iPhone
              </BankingText>
              <BankingText variant="caption" tone="soft">
                {biometricsEnabled
                  ? 'Activo: podés entrar con tu Face ID o tu PIN de 6 dígitos'
                  : 'Solo disponible tras entrar con tu PIN de 6 dígitos'}
              </BankingText>
            </View>
            <Switch
              value={biometricsEnabled}
              onValueChange={handleToggleBiometrics}
              trackColor={{ false: theme.colors.surfaceSubtle, true: theme.colors.navy }}
            />
          </View>

          {enrollMessage && (
            <View style={[styles.statusBanner, { backgroundColor: theme.colors.emeraldSoft }]}>
              <CheckCircle2 size={15} color={theme.colors.emerald} style={{ marginRight: 6 }} />
              <BankingText variant="captionMedium" tone="emerald" style={{ flex: 1 }}>
                {enrollMessage}
              </BankingText>
            </View>
          )}

          {/* Cambiar PIN Maestro de 6 dígitos */}
          <View style={[styles.preferenceRow, { borderTopWidth: 1, borderTopColor: theme.colors.line }]}>
            <IconBadge icon={KeyRound} tone="cobalt" style={{ marginRight: 12 }} />
            <View style={{ flex: 1, paddingRight: 8 }}>
              <BankingText variant="bodySemibold" tone="ink">
                PIN Maestro de 6 Dígitos
              </BankingText>
              <BankingText variant="caption" tone="soft">
                Requerido para dispositivos nuevos o si falla Face ID
              </BankingText>
            </View>
            <TouchableOpacity
              onPress={() => setShowPinEditor(!showPinEditor)}
              style={[styles.smallBtn, { backgroundColor: theme.colors.surfaceSubtle }]}
            >
              <BankingText variant="captionMedium" style={{ color: theme.colors.navy }}>
                {showPinEditor ? 'Cerrar' : 'Cambiar PIN'}
              </BankingText>
            </TouchableOpacity>
          </View>

          {showPinEditor && (
            <View style={[styles.pinEditorBox, { backgroundColor: theme.colors.surfaceSubtle }]}>
              <BankingText variant="captionMedium" tone="ink" style={{ marginBottom: 6 }}>
                PIN Actual (6 dígitos)
              </BankingText>
              <TextInput
                value={currentPinInput}
                onChangeText={setCurrentPinInput}
                keyboardType="number-pad"
                secureTextEntry
                maxLength={6}
                placeholder="••••••"
                placeholderTextColor={theme.colors.inkMuted}
                style={[
                  styles.pinInput,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.line,
                    color: theme.colors.ink,
                  },
                ]}
              />

              <BankingText variant="captionMedium" tone="ink" style={{ marginTop: 10, marginBottom: 6 }}>
                Nuevo PIN (6 dígitos)
              </BankingText>
              <TextInput
                value={newPinInput}
                onChangeText={setNewPinInput}
                keyboardType="number-pad"
                secureTextEntry
                maxLength={6}
                placeholder="Ingresá 6 números"
                placeholderTextColor={theme.colors.inkMuted}
                style={[
                  styles.pinInput,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.line,
                    color: theme.colors.ink,
                  },
                ]}
              />

              <SecureButton
                title="Guardar Nuevo PIN de 6 Dígitos"
                onPress={handleSaveNewPin}
                style={{ marginTop: 12 }}
              />
            </View>
          )}

          {pinMessage && (
            <View
              style={[
                styles.statusBanner,
                {
                  backgroundColor: pinMessage.ok ? theme.colors.emeraldSoft : theme.colors.dangerSoft,
                },
              ]}
            >
              <BankingText
                variant="captionMedium"
                tone={pinMessage.ok ? 'emerald' : 'danger'}
              >
                {pinMessage.text}
              </BankingText>
            </View>
          )}

          {/* Botones de Acción Rápida de Seguridad */}
          <View style={{ gap: 8, marginTop: 8, marginBottom: 4 }}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={lockNow}
              style={[
                styles.testLockBtn,
                {
                  backgroundColor: theme.colors.surfaceSubtle,
                  borderColor: theme.colors.navy,
                },
              ]}
            >
              <Lock size={15} color={theme.colors.navy} style={{ marginRight: 6 }} />
              <BankingText variant="captionMedium" style={{ color: theme.colors.navy, fontWeight: '700' }}>
                Bloquear App Ahora (Probar PIN / Face ID)
              </BankingText>
            </TouchableOpacity>
          </View>
        </Card>
      </View>

      {/* ZONA DE CREACIÓN MANUAL: CUENTAS, TARJETAS, ENTIDADES Y CATEGORÍAS */}
      <View style={{ marginTop: 24 }}>
        <SectionHeader
          title="CREACIÓN MANUAL"
          actionText="Cuentas, Entidades y Categorías"
        />
        <Card variant="surface" style={{ padding: 14 }}>
          {/* Selector de Pestañas con [Ícono + Texto] */}
          <View style={{ flexDirection: 'row', gap: 6, marginBottom: 14 }}>
            {(
              [
                { key: 'cuenta' as const, label: 'Cuenta / TC', icon: Wallet },
                { key: 'entidad' as const, label: 'Entidad', icon: Building2 },
                { key: 'categoria' as const, label: 'Categoría', icon: Tag },
              ]
            ).map((tab) => {
              const active = creatorTab === tab.key;
              const TabIcon = tab.icon;
              return (
                <TouchableOpacity
                  key={tab.key}
                  activeOpacity={0.8}
                  onPress={() => {
                    setCreatorTab(tab.key);
                    setCreatorFeedback(null);
                  }}
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    paddingVertical: 8,
                    paddingHorizontal: 8,
                    borderRadius: 999,
                    backgroundColor: active ? theme.colors.navy : theme.colors.surfaceSubtle,
                    borderWidth: 1,
                    borderColor: active ? theme.colors.navy : theme.colors.line,
                  }}
                >
                  <TabIcon
                    size={13}
                    color={active ? '#FFFFFF' : theme.colors.navy}
                    strokeWidth={2.2}
                    style={{ marginRight: 5 }}
                  />
                  <BankingText
                    variant="captionMedium"
                    numberOfLines={1}
                    style={{ color: active ? '#FFFFFF' : theme.colors.ink, fontWeight: '700', fontSize: 11.5 }}
                  >
                    {tab.label}
                  </BankingText>
                </TouchableOpacity>
              );
            })}
          </View>

          {creatorFeedback && (
            <View
              style={[
                styles.statusBanner,
                {
                  backgroundColor: creatorFeedback.ok
                    ? theme.colors.emeraldSoft
                    : theme.colors.dangerSoft,
                  marginBottom: 12,
                },
              ]}
            >
              <CheckCircle2
                size={15}
                color={creatorFeedback.ok ? theme.colors.emerald : theme.colors.danger}
                style={{ marginRight: 6 }}
              />
              <BankingText
                variant="captionMedium"
                tone={creatorFeedback.ok ? 'emerald' : 'danger'}
                style={{ flex: 1 }}
              >
                {creatorFeedback.text}
              </BankingText>
            </View>
          )}

          {/* FORMULARIO 1: NUEVA CUENTA O TARJETA DE CRÉDITO */}
          {creatorTab === 'cuenta' && (
            <View>
              <BankingText variant="label" tone="muted" style={{ marginBottom: 6 }}>
                TIPO DE PRODUCTO
              </BankingText>
              <View style={{ flexDirection: 'row', gap: 6, marginBottom: 12 }}>
                {(
                  [
                    { label: 'Banco', val: 'Banco' as TipoCuenta, icon: Building2 },
                    { label: 'Tarjeta TC', val: 'Tarjeta de Crédito' as TipoCuenta, icon: CreditCard },
                    { label: 'Efectivo', val: 'Efectivo' as TipoCuenta, icon: Wallet },
                  ]
                ).map((t) => {
                  const active = newAccTipo === t.val;
                  const TIcon = t.icon;
                  return (
                    <TouchableOpacity
                      key={t.val}
                      activeOpacity={0.8}
                      onPress={() => setNewAccTipo(t.val)}
                      style={{
                        flex: 1,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        paddingVertical: 7,
                        borderRadius: 10,
                        backgroundColor: active ? theme.colors.navy : theme.colors.surfaceSubtle,
                        borderWidth: 1,
                        borderColor: active ? theme.colors.navy : theme.colors.line,
                      }}
                    >
                      <TIcon size={13} color={active ? '#FFFFFF' : theme.colors.inkSoft} style={{ marginRight: 5 }} />
                      <BankingText
                        variant="captionMedium"
                        style={{ color: active ? '#FFFFFF' : theme.colors.ink, fontWeight: '700', fontSize: 11.5 }}
                      >
                        {t.label}
                      </BankingText>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <BankingText variant="label" tone="muted" style={{ marginBottom: 6 }}>
                ENTIDAD ASOCIADA
              </BankingText>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 6, marginBottom: 12 }}
              >
                {availableEntities.map((entName) => {
                  const active = newAccBanco === entName;
                  return (
                    <TouchableOpacity
                      key={entName}
                      activeOpacity={0.8}
                      onPress={() => setNewAccBanco(entName)}
                      style={{
                        paddingHorizontal: 11,
                        paddingVertical: 6,
                        borderRadius: 999,
                        backgroundColor: active ? theme.colors.navy : theme.colors.surfaceSubtle,
                        borderWidth: 1,
                        borderColor: active ? theme.colors.navy : theme.colors.line,
                      }}
                    >
                      <BankingText
                        variant="captionMedium"
                        style={{ color: active ? '#FFFFFF' : theme.colors.ink, fontWeight: active ? '700' : '600', fontSize: 11.5 }}
                      >
                        {entName}
                      </BankingText>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <BankingText variant="label" tone="muted" style={{ marginBottom: 6 }}>
                NOMBRE DE LA CUENTA / TARJETA
              </BankingText>
              <TextInput
                value={newAccNombre}
                onChangeText={setNewAccNombre}
                placeholder="Ej. Itaú Caja de Ahorro / Visa Atlas"
                placeholderTextColor={theme.colors.inkMuted}
                style={[
                  styles.formInput,
                  {
                    backgroundColor: theme.colors.surfaceSubtle,
                    borderColor: theme.colors.line,
                    color: theme.colors.ink,
                    marginBottom: 12,
                  },
                ]}
              />

              <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
                <View style={{ width: 110 }}>
                  <BankingText variant="label" tone="muted" style={{ marginBottom: 6 }}>
                    MONEDA
                  </BankingText>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {(['PYG', 'USD'] as Moneda[]).map((curr) => {
                      const active = newAccMoneda === curr;
                      return (
                        <TouchableOpacity
                          key={curr}
                          onPress={() => setNewAccMoneda(curr)}
                          style={{
                            flex: 1,
                            height: 44,
                            borderRadius: 10,
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: active ? theme.colors.navy : theme.colors.surfaceSubtle,
                            borderWidth: 1,
                            borderColor: active ? theme.colors.navy : theme.colors.line,
                          }}
                        >
                          <BankingText
                            variant="captionMedium"
                            style={{ color: active ? '#FFFFFF' : theme.colors.ink, fontWeight: '700' }}
                          >
                            {curr}
                          </BankingText>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                <View style={{ flex: 1 }}>
                  <BankingText variant="label" tone="muted" style={{ marginBottom: 6 }}>
                    {newAccTipo === 'Tarjeta de Crédito' ? 'DEUDA ACTUAL' : 'SALDO INICIAL'}
                  </BankingText>
                  <TextInput
                    value={newAccSaldoStr}
                    onChangeText={(t) => setNewAccSaldoStr(formatAmountInputLive(t, newAccMoneda))}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor={theme.colors.inkMuted}
                    style={[
                      styles.formInput,
                      {
                        backgroundColor: theme.colors.surfaceSubtle,
                        borderColor: theme.colors.line,
                        color: theme.colors.ink,
                        fontWeight: '700',
                      },
                    ]}
                  />
                </View>
              </View>

              {newAccTipo === 'Tarjeta de Crédito' && (
                <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
                  <View style={{ flex: 2 }}>
                    <BankingText variant="label" tone="muted" style={{ marginBottom: 6 }}>
                      LÍMITE DE CRÉDITO
                    </BankingText>
                    <TextInput
                      value={newAccLimiteStr}
                      onChangeText={(t) => setNewAccLimiteStr(formatAmountInputLive(t, newAccMoneda))}
                      keyboardType="numeric"
                      placeholder="Ej. 5.000.000"
                      placeholderTextColor={theme.colors.inkMuted}
                      style={[
                        styles.formInput,
                        {
                          backgroundColor: theme.colors.surfaceSubtle,
                          borderColor: theme.colors.line,
                          color: theme.colors.ink,
                        },
                      ]}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <BankingText variant="label" tone="muted" style={{ marginBottom: 6 }}>
                      DÍA CIERRE
                    </BankingText>
                    <TextInput
                      value={newAccDiaCierre}
                      onChangeText={setNewAccDiaCierre}
                      keyboardType="number-pad"
                      maxLength={2}
                      placeholder="20"
                      placeholderTextColor={theme.colors.inkMuted}
                      style={[
                        styles.formInput,
                        {
                          backgroundColor: theme.colors.surfaceSubtle,
                          borderColor: theme.colors.line,
                          color: theme.colors.ink,
                          textAlign: 'center',
                        },
                      ]}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <BankingText variant="label" tone="muted" style={{ marginBottom: 6 }}>
                      DÍA VTO.
                    </BankingText>
                    <TextInput
                      value={newAccDiaVto}
                      onChangeText={setNewAccDiaVto}
                      keyboardType="number-pad"
                      maxLength={2}
                      placeholder="5"
                      placeholderTextColor={theme.colors.inkMuted}
                      style={[
                        styles.formInput,
                        {
                          backgroundColor: theme.colors.surfaceSubtle,
                          borderColor: theme.colors.line,
                          color: theme.colors.ink,
                          textAlign: 'center',
                        },
                      ]}
                    />
                  </View>
                </View>
              )}

              <SecureButton
                title={`Crear ${newAccTipo === 'Tarjeta de Crédito' ? 'Tarjeta de Crédito' : 'Cuenta'}`}
                onPress={handleCreateAccount}
                loading={isSavingCuenta}
                icon={<PlusCircle size={17} color="#FFFFFF" />}
              />
            </View>
          )}

          {/* FORMULARIO 2: NUEVA ENTIDAD FINANCIERA */}
          {creatorTab === 'entidad' && (
            <View>
              <BankingText variant="label" tone="muted" style={{ marginBottom: 6 }}>
                TIPO DE ENTIDAD
              </BankingText>
              <View style={{ flexDirection: 'row', gap: 6, marginBottom: 12 }}>
                {['Banco', 'Cooperativa', 'Financiera / Billetera'].map((tipoEnt) => {
                  const active = newEntTipo === tipoEnt;
                  return (
                    <TouchableOpacity
                      key={tipoEnt}
                      activeOpacity={0.8}
                      onPress={() => setNewEntTipo(tipoEnt)}
                      style={{
                        flex: 1,
                        paddingVertical: 7,
                        paddingHorizontal: 6,
                        borderRadius: 10,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: active ? theme.colors.navy : theme.colors.surfaceSubtle,
                        borderWidth: 1,
                        borderColor: active ? theme.colors.navy : theme.colors.line,
                      }}
                    >
                      <BankingText
                        variant="captionMedium"
                        numberOfLines={1}
                        style={{ color: active ? '#FFFFFF' : theme.colors.ink, fontWeight: '700', fontSize: 11 }}
                      >
                        {tipoEnt}
                      </BankingText>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <BankingText variant="label" tone="muted" style={{ marginBottom: 6 }}>
                NOMBRE DE LA ENTIDAD
              </BankingText>
              <TextInput
                value={newEntNombre}
                onChangeText={setNewEntNombre}
                placeholder="Ej. Banco Itaú / Banco Atlas / Solar"
                placeholderTextColor={theme.colors.inkMuted}
                style={[
                  styles.formInput,
                  {
                    backgroundColor: theme.colors.surfaceSubtle,
                    borderColor: theme.colors.line,
                    color: theme.colors.ink,
                    marginBottom: 14,
                  },
                ]}
              />

              <SecureButton
                title="Crear Nueva Entidad"
                onPress={handleCreateEntity}
                loading={isSavingEntidad}
                icon={<Building2 size={17} color="#FFFFFF" />}
              />
            </View>
          )}

          {/* FORMULARIO 3: NUEVA CATEGORÍA & SUBCATEGORÍA */}
          {creatorTab === 'categoria' && (
            <View>
              <BankingText variant="label" tone="muted" style={{ marginBottom: 6 }}>
                TIPO DE MOVIMIENTO
              </BankingText>
              <View style={{ flexDirection: 'row', gap: 6, marginBottom: 12 }}>
                {(['Gasto', 'Ingreso', 'Retorno'] as TipoMovimiento[]).map((tm) => {
                  const active = newCatTipo === tm;
                  return (
                    <TouchableOpacity
                      key={tm}
                      activeOpacity={0.8}
                      onPress={() => setNewCatTipo(tm)}
                      style={{
                        flex: 1,
                        paddingVertical: 7,
                        borderRadius: 10,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: active ? theme.colors.navy : theme.colors.surfaceSubtle,
                        borderWidth: 1,
                        borderColor: active ? theme.colors.navy : theme.colors.line,
                      }}
                    >
                      <BankingText
                        variant="captionMedium"
                        style={{ color: active ? '#FFFFFF' : theme.colors.ink, fontWeight: '700', fontSize: 11.5 }}
                      >
                        {tm}
                      </BankingText>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <BankingText variant="label" tone="muted" style={{ marginBottom: 6 }}>
                CATEGORÍA MACRO (GRUPO)
              </BankingText>
              <TextInput
                value={newCatMacro}
                onChangeText={setNewCatMacro}
                placeholder="Ej. Alimentación / Vivienda / Mascotas"
                placeholderTextColor={theme.colors.inkMuted}
                style={[
                  styles.formInput,
                  {
                    backgroundColor: theme.colors.surfaceSubtle,
                    borderColor: theme.colors.line,
                    color: theme.colors.ink,
                    marginBottom: 12,
                  },
                ]}
              />

              <BankingText variant="label" tone="muted" style={{ marginBottom: 6 }}>
                SUBCATEGORÍA (CONCEPTO)
              </BankingText>
              <TextInput
                value={newCatSub}
                onChangeText={setNewCatSub}
                placeholder="Ej. Veterinaria / Cafetería / Suscripciones"
                placeholderTextColor={theme.colors.inkMuted}
                style={[
                  styles.formInput,
                  {
                    backgroundColor: theme.colors.surfaceSubtle,
                    borderColor: theme.colors.line,
                    color: theme.colors.ink,
                    marginBottom: 14,
                  },
                ]}
              />

              <SecureButton
                title="Agregar Categoría al Catálogo"
                onPress={handleCreateCategory}
                loading={isSavingCategoria}
                icon={<Tag size={17} color="#FFFFFF" />}
              />
            </View>
          )}
        </Card>
      </View>

      {/* Acceso Rápido a Módulos Avanzados con [Ícono + Texto] */}
      <View style={{ marginTop: 24 }}>
        <SectionHeader title="MÓDULOS AVANZADOS & SIMULADOR" />
        <Card variant="surface" style={{ padding: 12 }}>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => router.push('/v2/dashboard')}
              style={[styles.smallBtn, { backgroundColor: theme.colors.navy, flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }]}
            >
              <Building2 size={14} color="#FFFFFF" style={{ marginRight: 6 }} />
              <BankingText variant="captionMedium" style={{ color: '#FFFFFF', fontWeight: '700' }}>
                Entidades
              </BankingText>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => router.push('/v2/presupuesto')}
              style={[styles.smallBtn, { backgroundColor: theme.colors.navy, flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }]}
            >
              <PieChart size={14} color="#FFFFFF" style={{ marginRight: 6 }} />
              <BankingText variant="captionMedium" style={{ color: '#FFFFFF', fontWeight: '700' }}>
                Base Cero
              </BankingText>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => router.push('/v2/simulador')}
              style={[styles.smallBtn, { backgroundColor: theme.colors.surfaceSubtle, flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: theme.colors.line }]}
            >
              <Calculator size={14} color={theme.colors.navy} style={{ marginRight: 6 }} />
              <BankingText variant="captionMedium" style={{ color: theme.colors.navy, fontWeight: '700' }}>
                Simulador
              </BankingText>
            </TouchableOpacity>
          </View>
        </Card>
      </View>

      {/* Catálogo Maestro de Cuentas con opción de Activar / Desactivar */}
      <View style={{ marginTop: 24, marginBottom: 40 }}>
        <SectionHeader
          title="CUENTAS & TARJETAS (ACTIVAR / DESACTIVAR)"
          actionText={`${todasLasCuentas.filter((c) => c.activa !== false).length} activas`}
        />
        {toggleError && (
          <View style={[styles.statusBanner, { backgroundColor: theme.colors.dangerSoft }]}>
            <BankingText variant="captionMedium" tone="danger" style={{ flex: 1 }}>
              {toggleError}
            </BankingText>
          </View>
        )}
        <Card variant="surface">
          {todasLasCuentas.map((c, idx) => {
            const esActiva = c.activa !== false;
            const isTogglingThis = togglingId === c.id;
            const AccIcon = getAccountIcon(c.tipo);

            return (
              <View
                key={c.id}
                style={[
                  styles.cuentaManageRow,
                  idx < todasLasCuentas.length - 1 && {
                    borderBottomWidth: 1,
                    borderBottomColor: theme.colors.line,
                  },
                  !esActiva && { opacity: 0.55 },
                ]}
              >
                <TouchableOpacity
                  activeOpacity={0.75}
                  style={styles.cuentaLeft}
                  onPress={() =>
                    router.push(isPrestamo(c.tipo) ? `/prestamo/${c.id}` : `/cuenta/${c.id}`)
                  }
                >
                  <IconBadge
                    icon={AccIcon}
                    tone={esActiva ? 'cobalt' : 'muted'}
                    boxSize={36}
                    size={18}
                    style={{ marginRight: 10 }}
                  />
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <BankingText variant="bodySemibold" tone="ink" numberOfLines={1}>
                      {c.nombre}
                    </BankingText>
                    <BankingText variant="caption" tone="soft" numberOfLines={1}>
                      {c.tipo} • {formatMoney(c.saldo, c.moneda)}
                    </BankingText>
                  </View>
                </TouchableOpacity>

                <View style={styles.cuentaRight}>
                  <BankingText
                    variant="captionMedium"
                    tone={esActiva ? 'emerald' : 'muted'}
                    style={{ marginRight: 8 }}
                  >
                    {isTogglingThis ? '...' : esActiva ? 'Activa' : 'Inactiva'}
                  </BankingText>
                  <Switch
                    value={esActiva}
                    disabled={togglingId !== null}
                    onValueChange={async (val) => {
                      setToggleError(null);
                      setTogglingId(c.id);
                      try {
                        await cambiarEstadoActivaCuenta({ idCuenta: c.id, activa: val });
                      } catch (err: any) {
                        setToggleError(
                          err?.message || 'Error al cambiar estado de la cuenta en Google Sheets.'
                        );
                      } finally {
                        setTogglingId(null);
                      }
                    }}
                    trackColor={{ false: theme.colors.line, true: theme.colors.emerald }}
                    thumbColor="#FFFFFF"
                  />
                </View>
              </View>
            );
          })}
        </Card>
      </View>
    </BaseContainerTemplate>
  );
}

const styles = StyleSheet.create({
  cuentaManageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  cuentaLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  cuentaRight: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
  },
  preferenceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
  },
  smallBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  pinEditorBox: {
    padding: 14,
    borderRadius: 12,
    marginBottom: 10,
  },
  pinInput: {
    height: 46,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 18,
    letterSpacing: 6,
  },
  formInput: {
    height: 44,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 10,
    marginBottom: 8,
  },
  testLockBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1,
  },
});
