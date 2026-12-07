import React, { useState, useEffect } from 'react';
import { View, StyleSheet, TextInput, ScrollView, TouchableOpacity } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SecureFormTemplate } from '../../src/templates/SecureFormTemplate';
import {
  AmountInput,
  PickerCard,
  BottomSheetPicker,
  BankingText,
  Card,
  Chip,
  IconBadge,
} from '../../src/components/ui';
import { useCuentas } from '../../src/hooks/useCuentas';
import { useDashboardV2 } from '../../src/hooks/useEfinanceV2';
import { useMovimientos } from '../../src/hooks/useMovimientos';
import { useCotizacion } from '../../src/hooks/useCotizacion';
import { useCategorias } from '../../src/hooks/useCategorias';
import {
  parseAmountInput,
  formatMoney,
  toPYG,
  formatAmountInputLive,
} from '../../src/utils/formatters';
import { getTodayISODate } from '../../src/utils/dates';
import { getAccountIcon } from '../../src/utils/icons';
import { isLiquidez } from '../../src/utils/accounts';
import { groupAccountsByEntity, groupCategoriesByMacro } from '../../src/utils/grouping';
import { useTheme } from '../../src/context/ThemeContext';
import {
  Sparkles,
  Users,
  Banknote,
  Zap,
  CheckCircle2,
  RotateCcw,
} from 'lucide-react-native';

export type QuickActionMode =
  | 'reintegro'
  | 'compartido'
  | 'cajero'
  | 'servicio';

export default function AccionRapidaModal() {
  const router = useRouter();
  const { theme } = useTheme();
  const { modo } = useLocalSearchParams<{ modo?: QuickActionMode }>();

  const { cuentas } = useCuentas();
  const { data: dashboardV2 } = useDashboardV2();
  const {
    movimientos,
    registrarMovimiento,
    registrarTransferencia,
    isRegistering,
    isTransferring,
  } = useMovimientos();
  const { cotizacion } = useCotizacion();
  const { categorias } = useCategorias();

  const currentMode: QuickActionMode = modo || 'reintegro';

  const [amountStr, setAmountStr] = useState('');
  const [selectedCuentaId, setSelectedCuentaId] = useState('');
  const [selectedCuentaDestinoId, setSelectedCuentaDestinoId] = useState('');
  const [showCuentaPicker, setShowCuentaPicker] = useState(false);
  const [showDestinoPicker, setShowDestinoPicker] = useState(false);

  // Estados específicos de Reintegro / Cashback
  const [cashbackMode, setCashbackMode] = useState<'directo' | 'porcentaje'>('porcentaje');
  const [cashbackPct, setCashbackPct] = useState<number>(20);
  const [comercioCashback, setComercioCashback] = useState('Supermercado / Promo Banco');
  const [reintegroSubcat, setReintegroSubcat] = useState('');
  const [showReintegroCatPicker, setShowReintegroCatPicker] = useState(false);

  // Estados específicos de Gasto Compartido / Dividir Cuenta
  const [sharedFlow, setSharedFlow] = useState<'recibir' | 'pagar_y_dividir'>('recibir');
  const [personasCount, setPersonasCount] = useState<number>(2);
  const [conceptoCompartido, setConceptoCompartido] = useState('Cena / Salida con amigos');

  // Estados específicos de Servicios Fijos
  const [servicioElegido, setServicioElegido] = useState('ANDE (Electricidad)');

  useEffect(() => {
    if (cuentas.length === 0) return;

    const firstBank = cuentas.find((c) => c.tipo === 'Banco' && c.moneda === 'PYG') || cuentas[0];
    const firstCash =
      cuentas.find((c) => c.tipo.toLowerCase().includes('efectivo')) || cuentas[0];

    if (!selectedCuentaId && firstBank) {
      setSelectedCuentaId(firstBank.id);
    }
    if (!selectedCuentaDestinoId) {
      if (currentMode === 'cajero' && firstCash) {
        setSelectedCuentaDestinoId(firstCash.id);
      } else if (firstBank) {
        setSelectedCuentaDestinoId(firstBank.id);
      }
    }
  }, [cuentas, currentMode]);

  const selectedCuenta = cuentas.find((c) => c.id === selectedCuentaId) || cuentas[0];
  const cuentaDestino = cuentas.find((c) => c.id === selectedCuentaDestinoId) || cuentas[0];
  const moneda = selectedCuenta?.moneda || 'PYG';

  const rawAmount = parseAmountInput(amountStr, moneda);

  // Cálculos de Reintegro Bancario
  const montoFinalReintegro =
    cashbackMode === 'porcentaje'
      ? Math.round((rawAmount * cashbackPct) / 100)
      : rawAmount;

  // Cálculos de Gasto Compartido
  const cuotaPorPersona =
    personasCount > 0 ? Math.round(rawAmount / personasCount) : rawAmount;
  const totalQueMeDeben =
    personasCount > 1 ? rawAmount - cuotaPorPersona : rawAmount;

  const isValid = rawAmount > 0 && !!selectedCuenta;

  const getModalTitle = () => {
    switch (currentMode) {
      case 'reintegro':
        return 'Reintegro / Cashback Bancario';
      case 'compartido':
        return 'Gasto Compartido / Favor';
      case 'cajero':
        return 'Retiro Rápido de Cajero (ATM)';
      case 'servicio':
        return 'Pago Rápido de Servicio Fijo';
      default:
        return 'Acción Rápida';
    }
  };

  const getSubmitButtonTitle = () => {
    if (rawAmount <= 0) return 'Ingresá o elegí un monto rápido';
    switch (currentMode) {
      case 'reintegro':
        return `Acreditar Retorno de ${formatMoney(montoFinalReintegro, moneda)}`;
      case 'compartido':
        return sharedFlow === 'recibir'
          ? `Acreditar Retorno de ${formatMoney(rawAmount, moneda)}`
          : `Registrar Pago (${formatMoney(rawAmount, moneda)})`;
      case 'cajero':
        return `Retirar ${formatMoney(rawAmount, moneda)} a Efectivo`;
      case 'servicio':
        return `Pagar ${servicioElegido} (${formatMoney(rawAmount, moneda)})`;
    }
  };

  const handleSubmit = async () => {
    if (!isValid || !selectedCuenta) return;

    const hoy = getTodayISODate();
    const montoPYG = toPYG(rawAmount, moneda, cotizacion);

    try {
      // 1. MODO REINTEGRO / CASHBACK BANCARIO
      if (currentMode === 'reintegro') {
        const pyReintegro = toPYG(montoFinalReintegro, moneda, cotizacion);
        const descReintegro =
          cashbackMode === 'porcentaje'
            ? `Reintegro ${cashbackPct}% sobre compra de ${formatMoney(rawAmount, moneda)} (${comercioCashback})`
            : `Reintegro / Cashback directo (${comercioCashback})`;

        await registrarMovimiento({
          fecha: hoy,
          tipo: 'Retorno',
          idCuenta: selectedCuenta.id,
          categoriaMacro: 'Retorno / Reembolso',
          subcategoria: reintegroSubcat || 'Reintegro Bancario / Compra',
          moneda,
          monto: montoFinalReintegro,
          montoPYG: pyReintegro,
          tasaCambio: cotizacion,
          descripcion: descReintegro,
        });

        router.replace({
          pathname: '/(modals)/comprobante',
          params: {
            title: '¡Reintegro Acreditado como Retorno!',
            subtitle: 'Sumó a tu saldo bancario sin inflar tus Ingresos Laborales.',
            montoFormatted: `+ ${formatMoney(montoFinalReintegro, moneda)}`,
            cuentaNombre: selectedCuenta.nombre,
            categoria: `Retorno / Reembolso → ${reintegroSubcat || 'Reintegro Bancario'}`,
            fecha: hoy,
            descripcion: descReintegro,
          },
        });
        return;
      }

      // 3. MODO GASTO COMPARTIDO / FAVOR FAMILIAR
      if (currentMode === 'compartido') {
        if (sharedFlow === 'recibir') {
          await registrarMovimiento({
            fecha: hoy,
            tipo: 'Retorno',
            idCuenta: selectedCuenta.id,
            categoriaMacro: 'Retorno / Reembolso',
            subcategoria: 'Gasto Compartido (Amigos/Cena)',
            moneda,
            monto: rawAmount,
            montoPYG,
            tasaCambio: cotizacion,
            descripcion: `Devolución recibida: ${conceptoCompartido}`,
          });

          router.replace({
            pathname: '/(modals)/comprobante',
            params: {
              title: '¡Devolución Recibida!',
              subtitle: 'El dinero devuelto ingresó a tu cuenta bajo Retornos.',
              montoFormatted: `+ ${formatMoney(rawAmount, moneda)}`,
              cuentaNombre: selectedCuenta.nombre,
              categoria: 'Retorno / Reembolso → Gasto Compartido',
              fecha: hoy,
              descripcion: conceptoCompartido,
            },
          });
        } else {
          // Pagó toda la cuenta y anotamos en la descripción cuánto le deben devolver
          const resolveSharedCategory = (concepto: string) => {
            const lower = concepto.toLowerCase();
            if (
              lower.includes('cena') ||
              lower.includes('almuerzo') ||
              lower.includes('comida') ||
              lower.includes('asado') ||
              lower.includes('pizza') ||
              lower.includes('restaurante') ||
              lower.includes('café') ||
              lower.includes('cafe')
            ) {
              return { macro: 'Alimentación', sub: 'Restaurantes' };
            }
            if (lower.includes('super') || lower.includes('compra')) {
              return { macro: 'Alimentación', sub: 'Supermercado' };
            }
            if (
              lower.includes('combustible') ||
              lower.includes('nafta') ||
              lower.includes('uber') ||
              lower.includes('viaje')
            ) {
              return { macro: 'Transporte', sub: 'Combustible' };
            }
            const fallback = categorias.find(
              (c) =>
                c.tipo === 'Gasto' &&
                ((c.categoriaMacro || '').toLowerCase().includes('general') ||
                  (c.subcategoria || '').toLowerCase().includes('otros'))
            );
            return {
              macro: fallback?.categoriaMacro || 'General',
              sub: fallback?.subcategoria || 'Otros',
            };
          };
          const sharedCat = resolveSharedCategory(conceptoCompartido);
          const descDividida = `${conceptoCompartido} (Dividido entre ${personasCount}: ${formatMoney(cuotaPorPersona, moneda)} c/u • A recuperar: ${formatMoney(totalQueMeDeben, moneda)})`;
          await registrarMovimiento({
            fecha: hoy,
            tipo: 'Gasto',
            idCuenta: selectedCuenta.id,
            categoriaMacro: sharedCat.macro,
            subcategoria: sharedCat.sub,
            moneda,
            monto: rawAmount,
            montoPYG,
            tasaCambio: cotizacion,
            descripcion: descDividida,
          });

          router.replace({
            pathname: '/(modals)/comprobante',
            params: {
              title: '¡Cuenta Compartida Registrada!',
              subtitle: `Tu parte es ${formatMoney(cuotaPorPersona, moneda)} y te deben devolver ${formatMoney(totalQueMeDeben, moneda)}.`,
              montoFormatted: formatMoney(rawAmount, moneda),
              cuentaNombre: selectedCuenta.nombre,
              categoria: `${sharedCat.macro} → ${sharedCat.sub}`,
              fecha: hoy,
              descripcion: descDividida,
            },
          });
        }
        return;
      }

      // 4. MODO RETIRO DE CAJERO (ATM: BANCO -> EFECTIVO)
      if (currentMode === 'cajero' && cuentaDestino) {
        const monedaOrigen = selectedCuenta.moneda;
        const monedaDestino = cuentaDestino.moneda;
        const esCrossCurrency = monedaOrigen !== monedaDestino;
        const montoDestino =
          !esCrossCurrency
            ? rawAmount
            : monedaOrigen === 'PYG' && monedaDestino === 'USD'
            ? cotizacion > 0
              ? Number((rawAmount / cotizacion).toFixed(2))
              : rawAmount
            : Math.round(rawAmount * cotizacion);
        const tasaAplicada = esCrossCurrency ? cotizacion : 1;

        await registrarTransferencia({
          origenId: selectedCuenta.id,
          destinoId: cuentaDestino.id,
          idCuentaOrigen: selectedCuenta.id,
          idCuentaDestino: cuentaDestino.id,
          nombreCuentaOrigen: selectedCuenta.nombre,
          nombreCuentaDestino: cuentaDestino.nombre,
          moneda: monedaOrigen,
          monedaOrigen,
          monedaDestino,
          monto: rawAmount,
          montoDestino,
          tasa: tasaAplicada,
          fecha: hoy,
          nota: 'Retiro de Efectivo en Cajero ATM',
        });

        router.replace({
          pathname: '/(modals)/comprobante',
          params: {
            title: '¡Retiro de Cajero Registrado!',
            subtitle: `Salió de ${selectedCuenta.nombre} y entró a ${cuentaDestino.nombre}.`,
            montoFormatted: esCrossCurrency
              ? `${formatMoney(rawAmount, monedaOrigen)} → ${formatMoney(montoDestino, monedaDestino)}`
              : formatMoney(rawAmount, monedaOrigen),
            cuentaNombre: selectedCuenta.nombre,
            cuentaDestinoNombre: cuentaDestino.nombre,
            categoria: 'Transferencia Interna (ATM)',
            fecha: hoy,
            descripcion: 'Extracción en Cajero Automático',
          },
        });
        return;
      }

      // 5. MODO SERVICIO FIJO (ANDE, INTERNET, CELULAR)
      if (currentMode === 'servicio') {
        await registrarMovimiento({
          fecha: hoy,
          tipo: 'Gasto',
          idCuenta: selectedCuenta.id,
          categoriaMacro: 'Vivienda',
          subcategoria: 'Servicios',
          moneda,
          monto: rawAmount,
          montoPYG,
          tasaCambio: cotizacion,
          descripcion: `Pago de ${servicioElegido}`,
        });

        router.replace({
          pathname: '/(modals)/comprobante',
          params: {
            title: '¡Servicio Pagado!',
            subtitle: `Se registró el pago de ${servicioElegido}.`,
            montoFormatted: formatMoney(rawAmount, moneda),
            cuentaNombre: selectedCuenta.nombre,
            categoria: 'Vivienda → Servicios',
            fecha: hoy,
            descripcion: `Pago mensual: ${servicioElegido}`,
          },
        });
      }
    } catch (err: any) {
      alert(`Error en acción rápida: ${err.message}`);
    }
  };

  const cuentaSections = groupAccountsByEntity(cuentas, dashboardV2?.entidades);
  const cuentasLiquidezSections = groupAccountsByEntity(
    cuentas.filter((c) => isLiquidez(c.tipo)),
    dashboardV2?.entidades
  );
  const gastoCategoriaSections = groupCategoriesByMacro(
    categorias.filter((c) => c.tipo === 'Gasto')
  );

  const presetAmounts =
    currentMode === 'cajero'
      ? [100000, 200000, 300000, 500000, 1000000]
      : [50000, 100000, 150000, 200000, 320000];

  return (
    <SecureFormTemplate
      title={getModalTitle()}
      onClose={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
      submitTitle={getSubmitButtonTitle()}
      onSubmit={handleSubmit}
      isSubmitting={isRegistering || isTransferring}
      isValid={isValid}
      headerSlot={
        <AmountInput
          value={amountStr}
          onChangeValue={setAmountStr}
          currency={moneda}
          accountName={
            currentMode === 'reintegro' && cashbackMode === 'porcentaje'
              ? 'Monto Total de la Compra (para calcular %)'
              : selectedCuenta?.nombre
          }
          onPressAccount={() => setShowCuentaPicker(true)}
        />
      }
    >
      {/* CHIPS DE MONTOS EN 1 TOQUE */}
      <BankingText variant="label" tone="muted" style={{ marginBottom: 8 }}>
        MONTOS RÁPIDOS (1 TOQUE)
      </BankingText>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
        {presetAmounts.map((amt) => (
          <Chip
            key={amt}
            label={`Gs. ${(amt / 1000).toLocaleString('es-PY')}.000`}
            selected={rawAmount === amt}
            onPress={() => setAmountStr(formatAmountInputLive(String(amt), 'PYG'))}
          />
        ))}
      </ScrollView>

      {/* ===================================================================== */}
      {/* MODO 2: REINTEGRO / CASHBACK DE TARJETA O BANCO                       */}
      {/* ===================================================================== */}
      {currentMode === 'reintegro' && (
        <View>
          <View style={styles.rowGap}>
            <Chip
              label="Calcular % de mi Compra"
              icon={Sparkles}
              selected={cashbackMode === 'porcentaje'}
              onPress={() => setCashbackMode('porcentaje')}
              style={{ flex: 1 }}
            />
            <Chip
              label="Monto Exacto Devuelto"
              icon={CheckCircle2}
              selected={cashbackMode === 'directo'}
              onPress={() => setCashbackMode('directo')}
              style={{ flex: 1 }}
            />
          </View>

          {cashbackMode === 'porcentaje' && (
            <View style={{ marginBottom: 14 }}>
              <BankingText variant="label" tone="muted" style={{ marginBottom: 8 }}>
                PORCENTAJE DE PROMO BANCARIA
              </BankingText>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {[10, 15, 20, 25, 30, 40, 50].map((pct) => (
                  <Chip
                    key={pct}
                    label={`${pct}%`}
                    selected={cashbackPct === pct}
                    onPress={() => setCashbackPct(pct)}
                  />
                ))}
              </ScrollView>

              {rawAmount > 0 && (
                <Card variant="subtle" style={[styles.calcCard, { marginTop: 10 }]}>
                  <View style={styles.rowBetween}>
                    <BankingText variant="caption" tone="soft">
                      Retorno a acreditar ({cashbackPct}%):
                    </BankingText>
                    <BankingText variant="bodySemibold" tone="emerald">
                      + {formatMoney(montoFinalReintegro, moneda)}
                    </BankingText>
                  </View>
                </Card>
              )}
            </View>
          )}

          <BankingText variant="label" tone="muted" style={{ marginBottom: 8 }}>
            ORIGEN DEL REINTEGRO
          </BankingText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
            {[
              { label: 'Supermercado', sub: 'Supermercado' },
              { label: 'Restaurante', sub: 'Restaurantes' },
              { label: 'Farmacia', sub: 'Farmacia' },
              { label: 'Combustible', sub: 'Combustible' },
              { label: 'Tienda / Shopping', sub: 'Ropa' },
            ].map((com) => (
              <Chip
                key={com.label}
                label={com.label}
                selected={comercioCashback === com.label}
                onPress={() => {
                  setComercioCashback(com.label);
                  setReintegroSubcat(com.sub);
                }}
              />
            ))}
          </ScrollView>

          <PickerCard
            label="RUBRO DEL PRESUPUESTO A DESCONTAR (OPCIONAL)"
            value={reintegroSubcat}
            placeholder="General (sin descontar de un rubro)..."
            lucideIcon={RotateCcw}
            onPress={() => setShowReintegroCatPicker(true)}
          />
        </View>
      )}

      {/* ===================================================================== */}
      {/* MODO 3: GASTO COMPARTIDO / FAVOR (CENA AMIGOS / MAMÁ)                 */}
      {/* ===================================================================== */}
      {currentMode === 'compartido' && (
        <View>
          <View style={styles.rowGap}>
            <Chip
              label="Me devolvieron plata (Retorno)"
              icon={RotateCcw}
              selected={sharedFlow === 'recibir'}
              onPress={() => setSharedFlow('recibir')}
              style={{ flex: 1 }}
            />
            <Chip
              label="Pagué la cuenta y dividimos"
              icon={Users}
              selected={sharedFlow === 'pagar_y_dividir'}
              onPress={() => setSharedFlow('pagar_y_dividir')}
              style={{ flex: 1 }}
            />
          </View>

          {sharedFlow === 'pagar_y_dividir' && (
            <Card variant="surface" style={styles.calcCard}>
              <BankingText variant="label" tone="muted" style={{ marginBottom: 8 }}>
                ¿ENTRE CUÁNTAS PERSONAS SE DIVIDE?
              </BankingText>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {[2, 3, 4, 5, 6, 8, 10].map((n) => (
                  <Chip
                    key={n}
                    label={`${n} pers.`}
                    selected={personasCount === n}
                    onPress={() => setPersonasCount(n)}
                  />
                ))}
              </ScrollView>
              {rawAmount > 0 && (
                <View style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: theme.colors.line }}>
                  <View style={styles.rowBetween}>
                    <BankingText variant="caption" tone="soft">
                      Cada uno pone ({personasCount} pers.):
                    </BankingText>
                    <BankingText variant="bodySemibold" tone="ink">
                      {formatMoney(cuotaPorPersona, moneda)}
                    </BankingText>
                  </View>
                  <View style={[styles.rowBetween, { marginTop: 4 }]}>
                    <BankingText variant="caption" tone="soft">
                      Total que te deben transferir:
                    </BankingText>
                    <BankingText variant="bodySemibold" tone="emerald">
                      {formatMoney(totalQueMeDeben, moneda)}
                    </BankingText>
                  </View>
                </View>
              )}
            </Card>
          )}

          <BankingText variant="label" tone="muted" style={{ marginBottom: 8 }}>
            MOTIVO RÁPIDO
          </BankingText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
            {[
              'Cena / Salida con amigos',
              'Favor / Compra para Mamá',
              'Asado / Peña',
              'Regalo grupal',
            ].map((mot) => (
              <Chip
                key={mot}
                label={mot}
                selected={conceptoCompartido === mot}
                onPress={() => setConceptoCompartido(mot)}
              />
            ))}
          </ScrollView>
        </View>
      )}

      {/* ===================================================================== */}
      {/* MODO 5: PAGO DE SERVICIOS FIJOS                                       */}
      {/* ===================================================================== */}
      {currentMode === 'servicio' && (
        <View style={{ marginBottom: 14 }}>
          <BankingText variant="label" tone="muted" style={{ marginBottom: 8 }}>
            ELEGIR SERVICIO DEL MES
          </BankingText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {[
              'ANDE (Electricidad)',
              'Internet / Fibra',
              'Plan Celular',
              'ESSAP / Agua',
              'Streaming / Suscripciones',
            ].map((srv) => (
              <Chip
                key={srv}
                label={srv}
                icon={Zap}
                selected={servicioElegido === srv}
                onPress={() => setServicioElegido(srv)}
              />
            ))}
          </ScrollView>
        </View>
      )}

      {/* SELECTOR DE CUENTA PRINCIPAL */}
      <PickerCard
        label={
          currentMode === 'reintegro' || (currentMode === 'compartido' && sharedFlow === 'recibir')
            ? 'CUENTA DONDE ENTRA LA PLATA'
            : currentMode === 'cajero'
            ? 'DEBITAR DESDE BANCO'
            : 'PAGAR CON CUENTA / TARJETA'
        }
        value={
          selectedCuenta
            ? `${selectedCuenta.nombre} (${formatMoney(selectedCuenta.saldo, selectedCuenta.moneda)})`
            : ''
        }
        placeholder="Elegir cuenta..."
        lucideIcon={getAccountIcon(selectedCuenta?.tipo)}
        onPress={() => setShowCuentaPicker(true)}
      />

      {currentMode === 'cajero' && (
        <PickerCard
          label="ENVIAR A BILLETERA DE EFECTIVO"
          value={
            cuentaDestino
              ? `${cuentaDestino.nombre} (${formatMoney(cuentaDestino.saldo, cuentaDestino.moneda)})`
              : ''
          }
          placeholder="Elegir billetera efectivo..."
          lucideIcon={Banknote}
          onPress={() => setShowDestinoPicker(true)}
        />
      )}

      <BottomSheetPicker
        visible={showCuentaPicker}
        onClose={() => setShowCuentaPicker(false)}
        title="Seleccionar Entidad y Producto"
        sections={currentMode === 'cajero' ? cuentasLiquidezSections : cuentaSections}
        selectedId={selectedCuenta?.id}
        onSelect={(it) => setSelectedCuentaId(it.id)}
      />

      <BottomSheetPicker
        visible={showDestinoPicker}
        onClose={() => setShowDestinoPicker(false)}
        title="Seleccionar Cuenta Receptor"
        sections={cuentasLiquidezSections}
        selectedId={cuentaDestino?.id}
        onSelect={(it) => setSelectedCuentaDestinoId(it.id)}
      />

      <BottomSheetPicker
        visible={showReintegroCatPicker}
        onClose={() => setShowReintegroCatPicker(false)}
        title="Rubro a Descontar Reintegro"
        sections={gastoCategoriaSections}
        groupMode="drilldown"
        onSelect={(it) => setReintegroSubcat(it.title)}
      />
    </SecureFormTemplate>
  );
}

const styles = StyleSheet.create({
  calcCard: {
    padding: 14,
    marginBottom: 16,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowGap: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  smallInput: {
    height: 44,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 16,
    fontWeight: '600',
  },
});

