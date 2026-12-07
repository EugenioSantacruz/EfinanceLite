import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { BaseContainerTemplate, ActionItem } from '../../src/templates/BaseContainerTemplate';
import {
  BankingText,
  Card,
  SectionHeader,
  ListRow,
  EmptyState,
  IconBadge,
  SkeletonList,
} from '../../src/components/ui';
import { usePresupuestos } from '../../src/hooks/usePresupuestos';
import { usePresupuestoV2 } from '../../src/hooks/useEfinanceV2';
import { useMovimientos } from '../../src/hooks/useMovimientos';
import { useTheme } from '../../src/context/ThemeContext';
import { getCategoryIcon } from '../../src/utils/icons';
import { formatMoney } from '../../src/utils/formatters';
import { formatDateDMY, getTodayISODate } from '../../src/utils/dates';
import { ArrowLeft, PlusCircle } from 'lucide-react-native';

export default function DetallePresupuestoScreen() {
  const router = useRouter();
  const { macro, sub } = useLocalSearchParams<{ macro: string; sub?: string }>();
  const { theme } = useTheme();

  const { presupuestos, isLoading: loadingPresupuestos, refetch: refetchPresupuestos, isRefetching } = usePresupuestos();
  const { data: presV2, isLoading: loadingV2, refetch: refetchV2 } = usePresupuestoV2();
  const { movimientos, isLoading: loadingMovimientos, refetch: refetchMovimientos } = useMovimientos(100);

  const isLoadingAny = loadingPresupuestos || loadingV2 || loadingMovimientos;
  const handleRefresh = () => {
    refetchPresupuestos();
    refetchV2();
    refetchMovimientos();
  };

  const decodedMacro = decodeURIComponent(macro || '');
  const decodedSub = sub ? decodeURIComponent(sub) : null;

  const allV2Rubros = [
    ...(presV2?.bloques?.FIJO?.rubros || []),
    ...(presV2?.bloques?.VARIABLE?.rubros || []),
    ...(presV2?.bloques?.AHORRO_PATRIMONIO?.rubros || []),
  ];
  const v2Matching = allV2Rubros.filter((r) => {
    const matchMacro = r.categoriaMacro.toLowerCase() === decodedMacro.toLowerCase();
    if (!decodedSub || decodedSub === 'TODAS') return matchMacro;
    return matchMacro && r.subcategoria.toLowerCase() === decodedSub.toLowerCase();
  });

  const presupuestoObj = presupuestos.find((p) => {
    const matchMacro = (p.categoriaMacro || p.macro) === decodedMacro;
    if (!decodedSub) return matchMacro;
    return matchMacro && p.subcategoria?.toLowerCase() === decodedSub.toLowerCase();
  });

  // Movimientos de gasto que corresponden a esta categoría macro (y subcategoría si se seleccionó una)
  const isCombustibleView =
    decodedMacro.toLowerCase() === 'combustible' ||
    decodedSub?.toLowerCase() === 'combustible';

  const mesActualPrefix = getTodayISODate().substring(0, 7);
  const gastosDeCategoria = movimientos.filter((m) => {
    if (m.tipo !== 'Gasto') return false;
    if (!String(m.fecha || '').startsWith(mesActualPrefix)) return false;
    if (isCombustibleView) {
      return (
        m.categoriaMacro?.toLowerCase() === 'combustible' ||
        m.subcategoria?.toLowerCase() === 'combustible'
      );
    }
    const matchMacro = m.categoriaMacro?.toLowerCase() === decodedMacro.toLowerCase();
    if (!matchMacro) return false;
    if (decodedSub && decodedSub !== 'TODAS') {
      return m.subcategoria?.toLowerCase() === decodedSub.toLowerCase();
    }
    return true;
  });

  const v2Gastado = v2Matching.length > 0
    ? v2Matching.reduce((acc, r) => acc + (r.ejecutadoMesPyg || 0), 0)
    : undefined;
  const v2Limite = v2Matching.length > 0
    ? v2Matching.reduce((acc, r) => acc + (r.topeMensualPyg || 0), 0)
    : undefined;

  const totalGastado =
    v2Gastado ??
    presupuestoObj?.gastado ??
    gastosDeCategoria.reduce((acc, m) => acc + (m.montoPYG || m.monto), 0);
  const limite =
    v2Limite ??
    presupuestoObj?.limite ??
    presupuestos
      .filter((p) => (p.categoriaMacro || p.macro) === decodedMacro)
      .reduce((acc, p) => acc + (p.limite || 0), 0);
  const disponible = Math.max(0, limite - totalGastado);
  const porcentaje =
    limite > 0 ? Math.round((totalGastado / limite) * 100) : (presupuestoObj?.porcentaje ?? 0);

  const CatIcon = getCategoryIcon(decodedMacro, decodedSub || undefined);
  const displayTitle = decodedSub ? `${decodedMacro} • ${decodedSub}` : decodedMacro;

  const actions: ActionItem[] = [
    {
      id: 'volver',
      label: 'Volver',
      lucideIcon: ArrowLeft,
      onPress: () => router.back(),
    },
    {
      id: 'nuevo_gasto',
      label: 'Nuevo Gasto',
      lucideIcon: PlusCircle,
      onPress: () => router.push('/(modals)/registrar'),
    },
  ];

  return (
    <BaseContainerTemplate
      title={displayTitle}
      balanceSubtitle={
        v2Matching.length > 0 && presV2?.mesAnalisis
          ? `CONSUMIDO EN PRESUPUESTO V2 (${presV2.mesAnalisis})`
          : 'TOTAL CONSUMIDO ESTE MES'
      }
      balanceAmount={totalGastado}
      balanceCurrency="PYG"
      heroSecondaryLeftLabel="Límite Mensual"
      heroSecondaryLeftValue={limite}
      heroSecondaryRightLabel="Disponible"
      heroSecondaryRightValue={disponible}
      actions={actions}
      isLoadingHero={isLoadingAny || isRefetching}
      isRefreshing={isRefetching}
      onRefresh={handleRefresh}
    >
      {/* Estado Visual del Presupuesto */}
      <Card variant="surface" style={styles.statusCard}>
        <View style={styles.statusHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
            <IconBadge
              icon={CatIcon}
              tone={
                porcentaje >= 100
                  ? 'danger'
                  : porcentaje >= 80
                  ? 'warning'
                  : 'cobalt'
              }
              style={{ marginRight: 10 }}
            />
            <View style={{ flex: 1 }}>
              <BankingText variant="bodySemibold" tone="ink">
                {formatMoney(totalGastado, 'PYG')} de {formatMoney(limite, 'PYG')}
              </BankingText>
              <BankingText variant="caption" tone="soft">
                {gastosDeCategoria.length} movimientos •{' '}
                {totalGastado > limite
                  ? `Excedido por ${formatMoney(totalGastado - limite, 'PYG')}`
                  : `Quedan ${formatMoney(disponible, 'PYG')}`}
              </BankingText>
            </View>
          </View>
          <BankingText
            variant="title"
            tone={
              porcentaje >= 100
                ? 'danger'
                : porcentaje >= 80
                ? 'warning'
                : 'ink'
            }
          >
            {porcentaje}%
          </BankingText>
        </View>

        <View style={[styles.barBg, { backgroundColor: theme.colors.surfaceSubtle }]}>
          <View
            style={[
              styles.barFill,
              {
                width: `${Math.min(porcentaje, 100)}%`,
                backgroundColor:
                  porcentaje >= 100
                    ? theme.colors.danger
                    : porcentaje >= 80
                    ? theme.colors.warning
                    : theme.colors.navy,
              },
            ]}
          />
        </View>
      </Card>

      {/* Movimientos que componen este presupuesto */}
      <View style={{ marginTop: 22, marginBottom: 24 }}>
        <SectionHeader title="GASTOS QUE COMPONEN ESTE PRESUPUESTO" />
        <Card variant="surface">
          {isLoadingAny || isRefetching ? (
            <SkeletonList rows={4} />
          ) : gastosDeCategoria.length === 0 ? (
            <EmptyState
              lucideIcon={CatIcon}
              title="Sin consumos en esta categoría"
              description="Todavía no registraste gastos bajo esta categoría en el mes actual."
            />
          ) : (
            gastosDeCategoria.map((mov, idx) => (
              <ListRow
                key={mov.id || idx}
                lucideIcon={getCategoryIcon(mov.categoriaMacro, mov.subcategoria)}
                title={mov.descripcion || mov.subcategoria}
                subtitle={`${mov.categoriaMacro} → ${mov.subcategoria} • ${formatDateDMY(mov.fecha)}`}
                rightAmount={mov.monto}
                currency={mov.moneda}
                type={mov.tipo}
                showDivider={idx < gastosDeCategoria.length - 1}
                onPress={() =>
                  router.push({
                    pathname: '/(modals)/editar-movimiento',
                    params: { ...mov },
                  })
                }
              />
            ))
          )}
        </Card>
      </View>
    </BaseContainerTemplate>
  );
}

const styles = StyleSheet.create({
  statusCard: {
    padding: 16,
  },
  statusHeader: {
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
});

