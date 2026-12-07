import React, { useState } from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { BaseContainerTemplate, ActionItem } from '../../src/templates/BaseContainerTemplate';
import {
  BankingText,
  Money,
  Card,
  SectionHeader,
  EmptyState,
  IconBadge,
  BottomSheetPicker,
  PickerItem,
  SkeletonList,
} from '../../src/components/ui';
import { usePrestamos } from '../../src/hooks/usePrestamos';
import { useCuentas } from '../../src/hooks/useCuentas';
import { useCotizacion } from '../../src/hooks/useCotizacion';
import { useTheme } from '../../src/context/ThemeContext';
import { getAccountIcon } from '../../src/utils/icons';
import { formatMoney } from '../../src/utils/formatters';
import { formatDateDMY } from '../../src/utils/dates';
import { PrestamoCuota } from '../../src/types/domain';
import {
  HandCoins,
  CheckCircle2,
  Clock,
  ArrowLeft,
  CalendarClock,
} from 'lucide-react-native';

export default function DetallePrestamoScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { theme } = useTheme();

  const { cuentas } = useCuentas();
  const { cotizacion } = useCotizacion();
  const { cuotas, isLoading: loadingPrestamos, pagarCuota, isPayingCuota, refetch, isRefetching } = usePrestamos();

  const [cuotaToPay, setCuotaToPay] = useState<PrestamoCuota | null>(null);

  const cuentaPrestamo = cuentas.find((c) => c.id === id || c.nombre === id);
  const entidadNombre = cuentaPrestamo?.nombre || id || 'Préstamo';

  // Filtrar todas las cuotas de este préstamo por idPrestamo o nombre de entidad
  const cuotasDelPrestamo = cuotas.filter(
    (c) =>
      c.idPrestamo === id ||
      c.entidad?.toLowerCase() === entidadNombre.toLowerCase()
  );

  const pagadas = cuotasDelPrestamo.filter((c) => c.estado === 'Pagado');
  const pendientes = cuotasDelPrestamo.filter((c) => c.estado !== 'Pagado');

  const deudaPendientePYG = pendientes.reduce((acc, c) => acc + c.cuotaTotalPYG, 0);
  const totalPagadoPYG = pagadas.reduce((acc, c) => acc + c.cuotaTotalPYG, 0);
  const totalPrestamoPYG = deudaPendientePYG + totalPagadoPYG;
  const pctAmortizado =
    totalPrestamoPYG > 0 ? Math.round((totalPagadoPYG / totalPrestamoPYG) * 100) : 0;

  const proximaCuota = pendientes[0];

  const actions: ActionItem[] = [
    {
      id: 'volver',
      label: 'Volver',
      lucideIcon: ArrowLeft,
      onPress: () => router.back(),
    },
    ...(proximaCuota
      ? [
          {
            id: 'pagar_prox',
            label: `Pagar Cuota ${proximaCuota.nroCuota}`,
            lucideIcon: HandCoins,
            onPress: () => setCuotaToPay(proximaCuota),
          },
        ]
      : []),
  ];

  const cuentasLiquidezItems: PickerItem[] = cuentas
    .filter(
      (c) =>
        c.tipo !== 'Tarjeta de Crédito' &&
        c.tipo !== 'Tarjeta Crédito' &&
        c.tipo !== 'Préstamo'
    )
    .map((c) => ({
      id: c.id,
      title: c.nombre,
      subtitle: `${c.tipo} • Saldo: ${formatMoney(c.saldo, c.moneda)}`,
      lucideIcon: getAccountIcon(c.tipo),
    }));

  const handleConfirmPayLoanInstallment = async (cuentaOrigenId: string) => {
    if (!cuotaToPay) return;
    const origen = cuentas.find((c) => c.id === cuentaOrigenId);
    const esUSD = origen?.moneda === 'USD' && cotizacion > 0;
    const montoCuota = esUSD
      ? Math.round((cuotaToPay.cuotaTotalPYG / cotizacion) * 100) / 100
      : cuotaToPay.cuotaTotalPYG;
    try {
      await pagarCuota({
        rowIndex: cuotaToPay.rowIndex,
        idCuentaOrigen: cuentaOrigenId,
        nombreCuentaOrigen: origen?.nombre,
        entidad: cuotaToPay.entidad,
        nroCuota: cuotaToPay.nroCuota,
        cuotaTotalPYG: montoCuota,
        moneda: origen?.moneda || 'PYG',
      });
      setCuotaToPay(null);
    } catch (err: any) {
      alert(`Error pagando cuota: ${err.message}`);
    }
  };

  return (
    <BaseContainerTemplate
      title={entidadNombre}
      balanceSubtitle="SALDO DEUDOR PENDIENTE DE AMORTIZAR"
      balanceAmount={deudaPendientePYG}
      balanceCurrency="PYG"
      heroSecondaryLeftLabel={`Pagado (${pagadas.length} cuotas)`}
      heroSecondaryLeftValue={totalPagadoPYG}
      heroSecondaryRightLabel={`Faltan (${pendientes.length} cuotas)`}
      heroSecondaryRightValue={deudaPendientePYG}
      actions={actions}
      isLoadingHero={loadingPrestamos || isRefetching}
      isRefreshing={isRefetching}
      onRefresh={refetch}
    >
      {/* Barra de Progreso de Amortización */}
      <Card variant="surface" style={styles.progressCard}>
        <View style={styles.progressHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <IconBadge icon={CalendarClock} tone="cobalt" boxSize={34} size={16} style={{ marginRight: 10 }} />
            <View>
              <BankingText variant="bodySemibold" tone="ink">
                Progreso del Préstamo
              </BankingText>
              <BankingText variant="caption" tone="soft">
                {pagadas.length} de {cuotasDelPrestamo.length} cuotas abonadas
              </BankingText>
            </View>
          </View>
          <BankingText variant="title" tone="emerald">
            {pctAmortizado}%
          </BankingText>
        </View>

        <View style={[styles.barBg, { backgroundColor: theme.colors.surfaceSubtle }]}>
          <View
            style={[
              styles.barFill,
              {
                width: `${Math.min(pctAmortizado, 100)}%`,
                backgroundColor: theme.colors.emerald,
              },
            ]}
          />
        </View>
      </Card>

      {/* Cuotas Pendientes */}
      <View style={{ marginTop: 22 }}>
        <SectionHeader
          title={`CUOTAS PENDIENTES (${pendientes.length})`}
          actionText="Tocá Pagar para amortizar"
        />
        <Card variant="surface">
          {loadingPrestamos || isRefetching ? (
            <SkeletonList rows={4} />
          ) : pendientes.length === 0 ? (
            <EmptyState
              lucideIcon={CheckCircle2}
              title="¡Préstamo 100% cancelado!"
              description="No tenés cuotas pendientes en este préstamo."
            />
          ) : (
            pendientes.map((cuota, idx) => (
              <View
                key={`${cuota.rowIndex}_${cuota.nroCuota}`}
                style={[
                  styles.cuotaRow,
                  idx < pendientes.length - 1 && {
                    borderBottomWidth: 1,
                    borderBottomColor: theme.colors.line,
                  },
                ]}
              >
                <View style={styles.cuotaLeft}>
                  <IconBadge icon={Clock} tone="warning" style={{ marginRight: 12 }} />
                  <View style={{ flex: 1 }}>
                    <BankingText variant="bodySemibold" tone="ink">
                      Cuota {cuota.nroCuota} • Vence: {formatDateDMY(cuota.fechaVencimiento)}
                    </BankingText>
                    <BankingText variant="caption" tone="soft" style={{ marginTop: 2 }}>
                      Cap: {formatMoney(cuota.montoCapital, 'PYG')} • Int:{' '}
                      {formatMoney(cuota.montoInteres, 'PYG')} • Seg/IVA:{' '}
                      {formatMoney(cuota.montoSeguroIva, 'PYG')}
                    </BankingText>
                  </View>
                </View>

                <View style={styles.cuotaRight}>
                  <Money value={cuota.cuotaTotalPYG} currency="PYG" variant="bodySemibold" />
                  <TouchableOpacity
                    disabled={isPayingCuota}
                    onPress={() => setCuotaToPay(cuota)}
                    style={[styles.payBtn, { backgroundColor: theme.colors.navy }]}
                  >
                    <BankingText variant="captionMedium" style={{ color: '#FFFFFF' }}>
                      Pagar
                    </BankingText>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </Card>
      </View>

      {/* Historial de Cuotas ya Pagadas */}
      <View style={{ marginTop: 22, marginBottom: 24 }}>
        <SectionHeader title={`CUOTAS YA PAGADAS (${pagadas.length})`} />
        <Card variant="surface">
          {pagadas.length === 0 ? (
            <EmptyState title="Aún no hay cuotas registradas como pagadas" />
          ) : (
            pagadas.map((cuota, idx) => (
              <View
                key={`${cuota.rowIndex}_${cuota.nroCuota}`}
                style={[
                  styles.cuotaRow,
                  idx < pagadas.length - 1 && {
                    borderBottomWidth: 1,
                    borderBottomColor: theme.colors.line,
                  },
                ]}
              >
                <View style={styles.cuotaLeft}>
                  <IconBadge icon={CheckCircle2} tone="emerald" style={{ marginRight: 12 }} />
                  <View style={{ flex: 1 }}>
                    <BankingText variant="bodySemibold" tone="ink">
                      Cuota {cuota.nroCuota} (Pagada el {formatDateDMY(cuota.fechaPagoReal && cuota.fechaPagoReal !== '-' ? cuota.fechaPagoReal : cuota.fechaVencimiento)})
                    </BankingText>
                    <BankingText variant="caption" tone="soft" style={{ marginTop: 2 }}>
                      Capital amortizado: {formatMoney(cuota.montoCapital, 'PYG')}
                    </BankingText>
                  </View>
                </View>

                <Money
                  value={cuota.cuotaTotalPYG}
                  currency="PYG"
                  variant="bodySemibold"
                  tone="emerald"
                />
              </View>
            ))
          )}
        </Card>
      </View>

      <BottomSheetPicker
        visible={!!cuotaToPay}
        onClose={() => setCuotaToPay(null)}
        title={
          cuotaToPay
            ? `Pagar Cuota ${cuotaToPay.nroCuota} (${formatMoney(cuotaToPay.cuotaTotalPYG, 'PYG')})`
            : 'Elegir Cuenta de Débito'
        }
        items={cuentasLiquidezItems}
        onSelect={(item) => handleConfirmPayLoanInstallment(item.id)}
      />
    </BaseContainerTemplate>
  );
}

const styles = StyleSheet.create({
  progressCard: {
    padding: 16,
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  barBg: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 4,
  },
  cuotaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
  },
  cuotaLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    paddingRight: 10,
  },
  cuotaRight: {
    alignItems: 'flex-end',
  },
  payBtn: {
    marginTop: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
});

