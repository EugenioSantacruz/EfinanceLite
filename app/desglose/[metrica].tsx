import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { BaseContainerTemplate } from '../../src/templates/BaseContainerTemplate';
import { Card, SectionHeader, ListRow, EmptyState, SkeletonList } from '../../src/components/ui';
import { useMetricas } from '../../src/hooks/useMetricas';
import { useCuentas } from '../../src/hooks/useCuentas';
import { useMovimientos } from '../../src/hooks/useMovimientos';
import { useTheme } from '../../src/context/ThemeContext';
import { getAccountIcon, getCategoryIcon } from '../../src/utils/icons';
import { formatMoney } from '../../src/utils/formatters';
import { formatDateDMY, getTodayISODate } from '../../src/utils/dates';
import { isTarjetaCredito, isPrestamo, isLiquidez } from '../../src/utils/accounts';
import { ArrowDownLeft, ArrowUpRight, RotateCcw, ChevronLeft } from 'lucide-react-native';

export default function DesgloseMetricaScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const { metrica } = useLocalSearchParams<{ metrica: string }>();
  const { metricas, isLoading: loadingMetricas, refetch: refetchMetricas, isRefetching } = useMetricas();
  const { cuentas, isLoading: loadingCuentas, refetch: refetchCuentas } = useCuentas();
  const { movimientos, isLoading: loadingMovimientos, refetch: refetchMovimientos } = useMovimientos(100);

  const isLoadingAny = loadingMetricas || loadingCuentas || loadingMovimientos;
  const handleRefresh = () => {
    refetchMetricas();
    refetchCuentas();
    refetchMovimientos();
  };

  let title = 'Desglose de Métrica';
  let subtitle = 'MONTO TOTAL CONSOLIDADO';
  let totalPYG = 0;

  const desgloses = metricas?.desgloses;

  if (metrica === 'liquidez' || metrica === 'cash') {
    title = 'Total Cash (Liquidez)';
    subtitle = 'SALDO CONSOLIDADO EN BANCOS Y EFECTIVO';
    totalPYG = metricas?.liquidezPYG || 0;
  } else if (metrica === 'deudaTarjetas' || metrica === 'deuda') {
    title = 'Deuda en Tarjetas';
    subtitle = 'CONSUMO ACUMULADO POR ABONAR';
    totalPYG = metricas?.deudaTarjetasPYG || 0;
  } else if (metrica === 'creditoDisponible' || metrica === 'credito') {
    title = 'Crédito Disponible';
    subtitle = 'LÍNEA LIBRE EN TARJETAS DE CRÉDITO';
    totalPYG = metricas?.creditoDisponiblePYG || 0;
  } else if (metrica === 'deudaPrestamos' || metrica === 'prestamos') {
    title = 'Deuda en Préstamos';
    subtitle = 'TOTAL PASIVOS POR AMORTIZAR';
    totalPYG = metricas?.deudaPrestamosPYG || 0;
  } else if (metrica === 'ingresos') {
    title = 'Ingresos del Mes';
    subtitle = 'ENTRADAS REGISTRADAS EN EL MES ACTUAL';
    totalPYG = metricas?.ingresosMesPYG || 0;
  } else if (metrica === 'gastos') {
    title = 'Gastos del Mes';
    subtitle = 'SALIDAS REGISTRADAS EN EL MES ACTUAL';
    totalPYG = metricas?.gastosMesPYG || 0;
  } else if (metrica === 'retornos') {
    title = 'Retornos y Reembolsos';
    subtitle = 'DINERO RECUPERADO DE GASTOS COMPARTIDOS O FAVORES';
    totalPYG = metricas?.retornosMesPYG || 0;
  }

  const mesActualPrefix = getTodayISODate().substring(0, 7);
  const movimientosMesActual = movimientos.filter((m) =>
    String(m.fecha || '').startsWith(mesActualPrefix)
  );

  // Usar directamente los arrays precalculados por ReadServices.gs (con fallback a movimientos/cuentas si está en vista previa)
  const renderRows = () => {
    if (metrica === 'ingresos') {
      const itemsIngresos =
        desgloses?.ingresosMes && desgloses.ingresosMes.length > 0
          ? desgloses.ingresosMes
          : movimientosMesActual
              .filter((m) => m.tipo === 'Ingreso' && m.categoriaMacro !== 'Transferencia Interna')
              .map((m) => ({
                idCuenta: m.idCuenta,
                nombre: m.subcategoria || m.categoriaMacro,
                categoriaMacro: m.categoriaMacro,
                subcategoria: m.subcategoria,
                descripcion: m.descripcion,
                fecha: m.fecha,
                moneda: m.moneda,
                montoPYG: m.montoPYG || m.monto,
              }));

      if (itemsIngresos.length === 0) {
        return <EmptyState title="Sin ingresos registrados en este mes" />;
      }
      return itemsIngresos.map((item, idx) => {
        const catLabel = item.categoriaMacro
          ? `${item.categoriaMacro}${item.subcategoria ? ` → ${item.subcategoria}` : ''}`
          : item.nombre;
        return (
          <ListRow
            key={`${item.idCuenta}_${idx}`}
            lucideIcon={getCategoryIcon(item.categoriaMacro || item.nombre, item.subcategoria)}
            iconTone="emerald"
            title={item.descripcion || item.nombre}
            subtitle={`${catLabel} • ${formatDateDMY(item.fecha)}`}
            rightAmount={item.montoPYG}
            currency="PYG"
            type="Ingreso"
            showDivider={idx < itemsIngresos.length - 1}
          />
        );
      });
    }

    if (metrica === 'gastos') {
      const itemsGastos =
        desgloses?.gastosMes && desgloses.gastosMes.length > 0
          ? desgloses.gastosMes
          : movimientosMesActual
              .filter((m) => m.tipo === 'Gasto' && m.categoriaMacro !== 'Transferencia Interna')
              .map((m) => ({
                idCuenta: m.idCuenta,
                nombre: m.subcategoria || m.categoriaMacro,
                categoriaMacro: m.categoriaMacro,
                subcategoria: m.subcategoria,
                descripcion: m.descripcion,
                fecha: m.fecha,
                moneda: m.moneda,
                montoPYG: m.montoPYG || m.monto,
              }));

      if (itemsGastos.length === 0) {
        return <EmptyState title="Sin gastos registrados en este mes" />;
      }
      return itemsGastos.map((item, idx) => {
        const catLabel = item.categoriaMacro
          ? `${item.categoriaMacro}${item.subcategoria ? ` → ${item.subcategoria}` : ''}`
          : item.nombre;
        return (
          <ListRow
            key={`${item.idCuenta}_${idx}`}
            lucideIcon={getCategoryIcon(item.categoriaMacro || item.nombre, item.subcategoria)}
            iconTone="danger"
            title={item.descripcion || item.nombre}
            subtitle={`${catLabel} • ${formatDateDMY(item.fecha)}`}
            rightAmount={item.montoPYG}
            currency="PYG"
            type="Gasto"
            showDivider={idx < itemsGastos.length - 1}
          />
        );
      });
    }

    if (metrica === 'retornos') {
      const itemsRetornos =
        desgloses?.retornosMes && desgloses.retornosMes.length > 0
          ? desgloses.retornosMes
          : movimientosMesActual
              .filter((m) => m.tipo === 'Retorno')
              .map((m) => ({
                idCuenta: m.idCuenta,
                nombre: m.subcategoria || m.categoriaMacro,
                categoriaMacro: m.categoriaMacro,
                subcategoria: m.subcategoria,
                descripcion: m.descripcion,
                fecha: m.fecha,
                moneda: m.moneda,
                montoPYG: m.montoPYG || m.monto,
              }));

      if (itemsRetornos.length === 0) {
        return <EmptyState title="Sin retornos ni reembolsos registrados en este mes" />;
      }
      return itemsRetornos.map((item, idx) => {
        const catLabel = item.categoriaMacro
          ? `${item.categoriaMacro}${item.subcategoria ? ` → ${item.subcategoria}` : ''}`
          : item.nombre;
        return (
          <ListRow
            key={`${item.idCuenta}_${idx}`}
            lucideIcon={RotateCcw}
            iconTone="emerald"
            title={item.descripcion || item.nombre}
            subtitle={`${catLabel} • ${formatDateDMY(item.fecha)}`}
            rightAmount={item.montoPYG}
            currency="PYG"
            type="Retorno"
            showDivider={idx < itemsRetornos.length - 1}
          />
        );
      });
    }

    if ((metrica === 'liquidez' || metrica === 'cash') && desgloses?.liquidez) {
      if (desgloses.liquidez.length === 0) {
        return <EmptyState title="No hay cuentas de liquidez registradas" />;
      }
      return desgloses.liquidez.map((item, idx) => (
        <ListRow
          key={item.idCuenta}
          lucideIcon={getAccountIcon(item.tipo)}
          title={item.nombre}
          subtitle={
            item.moneda === 'USD'
              ? `${item.tipo} • ${formatMoney(item.montoOriginal, 'USD')}`
              : `${item.tipo} • ${item.moneda}`
          }
          rightAmount={item.montoPYG}
          currency="PYG"
          showChevron
          showDivider={idx < (desgloses.liquidez?.length || 0) - 1}
          onPress={() => router.push(`/cuenta/${item.idCuenta}`)}
        />
      ));
    }

    if ((metrica === 'deudaTarjetas' || metrica === 'deuda') && desgloses?.deudaTarjetas) {
      if (desgloses.deudaTarjetas.length === 0) {
        return <EmptyState title="Sin deudas de tarjetas registradas" />;
      }
      return desgloses.deudaTarjetas.map((item, idx) => (
        <ListRow
          key={item.idCuenta}
          lucideIcon={getAccountIcon('Tarjeta Crédito')}
          title={item.nombre}
          subtitle={`Límite: ${formatMoney(item.limiteCredito || 0, 'PYG')}`}
          rightAmount={item.montoPYG}
          currency="PYG"
          showChevron
          showDivider={idx < (desgloses.deudaTarjetas?.length || 0) - 1}
          onPress={() => router.push(`/cuenta/${item.idCuenta}`)}
        />
      ));
    }

    if ((metrica === 'creditoDisponible' || metrica === 'credito') && desgloses?.creditoDisponible) {
      if (desgloses.creditoDisponible.length === 0) {
        return <EmptyState title="Sin líneas de crédito configuradas" />;
      }
      return desgloses.creditoDisponible.map((item, idx) => (
        <ListRow
          key={item.idCuenta}
          lucideIcon={getAccountIcon('Tarjeta Crédito')}
          iconTone="emerald"
          title={item.nombre}
          subtitle={`Límite Total: ${formatMoney(item.limiteCredito || 0, 'PYG')}`}
          rightAmount={item.montoPYG}
          currency="PYG"
          showChevron
          showDivider={idx < (desgloses.creditoDisponible?.length || 0) - 1}
          onPress={() => router.push(`/cuenta/${item.idCuenta}`)}
        />
      ));
    }

    if ((metrica === 'deudaPrestamos' || metrica === 'prestamos') && desgloses?.deudaPrestamos) {
      if (desgloses.deudaPrestamos.length === 0) {
        return <EmptyState title="Sin deudas de préstamos registradas" />;
      }
      return desgloses.deudaPrestamos.map((item, idx) => (
        <ListRow
          key={item.idCuenta}
          lucideIcon={getAccountIcon('Préstamo')}
          title={item.nombre}
          subtitle="Préstamo / Pasivo"
          rightAmount={item.montoPYG}
          currency="PYG"
          showChevron
          showDivider={idx < (desgloses.deudaPrestamos?.length || 0) - 1}
          onPress={() => router.push(`/prestamo/${item.idCuenta}`)}
        />
      ));
    }

    // Fallback cuando corre en modo Mock local
    const fallbackItems = cuentas.filter((c) => {
      if (metrica === 'deudaTarjetas' || metrica === 'deuda' || metrica === 'creditoDisponible' || metrica === 'credito') {
        return isTarjetaCredito(c.tipo);
      }
      if (metrica === 'deudaPrestamos' || metrica === 'prestamos') {
        return isPrestamo(c.tipo);
      }
      return isLiquidez(c.tipo);
    });

    if (fallbackItems.length === 0) {
      return <EmptyState title="No hay cuentas en esta categoría" />;
    }

    return fallbackItems.map((c, idx) => {
      const rightAmount =
        metrica === 'creditoDisponible' || metrica === 'credito'
          ? Math.max(0, (c.limiteCredito || 0) - Math.abs(Math.min(0, c.saldo)))
          : Math.abs(c.saldo);
      return (
        <ListRow
          key={c.id}
          lucideIcon={getAccountIcon(c.tipo)}
          title={c.nombre}
          subtitle={`${c.tipo} • Moneda: ${c.moneda}`}
          rightAmount={rightAmount}
          currency={c.moneda}
          showChevron
          showDivider={idx < fallbackItems.length - 1}
          onPress={() => router.push(isPrestamo(c.tipo) ? `/prestamo/${c.id}` : `/cuenta/${c.id}`)}
        />
      );
    });
  };

  return (
    <BaseContainerTemplate
      title={title}
      balanceSubtitle={subtitle}
      balanceAmount={totalPYG}
      balanceCurrency="PYG"
      isLoadingHero={isLoadingAny || isRefetching}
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
      <View style={{ marginTop: 8, marginBottom: 24 }}>
        <SectionHeader title="DETALLE CONSOLIDADO DESDE GOOGLE SHEETS" />
        <Card variant="surface">
          {isLoadingAny || isRefetching ? <SkeletonList rows={5} /> : renderRows()}
        </Card>
      </View>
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
});
