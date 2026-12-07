import React, { useCallback, useMemo, useState } from 'react';
import { View, StyleSheet, TextInput, FlatList, RefreshControl, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { BaseContainerTemplate } from '../../src/templates/BaseContainerTemplate';
import { SectionHeader, ListRow, Chip, Card, EmptyState, Skeleton, SkeletonList } from '../../src/components/ui';
import { useMovimientos } from '../../src/hooks/useMovimientos';
import { groupByDate } from '../../src/utils/dates';
import { getCategoryIcon } from '../../src/utils/icons';
import { useTheme } from '../../src/context/ThemeContext';
import { Movimiento } from '../../src/types/domain';
import { Search, XCircle, ArrowDownLeft, ArrowUpRight, RotateCcw, Coins, Layers } from 'lucide-react-native';

interface DateGroupItem {
  dateLabel: string;
  items: Movimiento[];
}

export default function HistorialScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const { movimientos, isLoading, refetch, isRefetching } = useMovimientos(100);

  const [search, setSearch] = useState('');
  const [filterTipo, setFilterTipo] = useState<'Todos' | 'Ingreso' | 'Gasto' | 'Retorno'>('Todos');
  const [filterMoneda, setFilterMoneda] = useState<'Todas' | 'PYG' | 'USD'>('Todas');

  const dateGroupItems = useMemo<DateGroupItem[]>(() => {
    const trimmed = search.trim().toLowerCase();
    const filtered = movimientos.filter((m) => {
      if (filterTipo !== 'Todos' && m.tipo !== filterTipo) return false;
      if (filterMoneda !== 'Todas' && m.moneda !== filterMoneda) return false;
      if (trimmed) {
        const matchDesc = m.descripcion?.toLowerCase().includes(trimmed);
        const matchMacro = m.categoriaMacro?.toLowerCase().includes(trimmed);
        const matchSub = m.subcategoria?.toLowerCase().includes(trimmed);
        if (!matchDesc && !matchMacro && !matchSub) return false;
      }
      return true;
    });

    const grouped = groupByDate(filtered);
    return Object.keys(grouped).map((dateLabel) => ({
      dateLabel,
      items: grouped[dateLabel],
    }));
  }, [movimientos, filterTipo, filterMoneda, search]);

  const handleOpenEdit = useCallback(
    (mov: Movimiento) => {
      router.push({
        pathname: '/(modals)/editar-movimiento',
        params: { ...mov },
      });
    },
    [router]
  );

  const renderGroup = useCallback(
    ({ item }: { item: DateGroupItem }) => (
      <View style={{ marginBottom: 20 }}>
        <SectionHeader title={item.dateLabel} />
        <Card variant="surface">
          {item.items.map((mov, idx) => (
            <ListRow
              key={mov.id || `${item.dateLabel}-${idx}`}
              lucideIcon={getCategoryIcon(mov.categoriaMacro, mov.subcategoria)}
              title={mov.descripcion || mov.subcategoria || mov.categoriaMacro}
              subtitle={`${mov.categoriaMacro}${
                mov.subcategoria && mov.subcategoria !== mov.categoriaMacro
                  ? ` → ${mov.subcategoria}`
                  : ''
              }`}
              rightAmount={mov.monto}
              currency={mov.moneda}
              type={mov.tipo}
              showDivider={idx < item.items.length - 1}
              onPress={() => handleOpenEdit(mov)}
            />
          ))}
        </Card>
      </View>
    ),
    [handleOpenEdit]
  );

  return (
    <BaseContainerTemplate
      title="Historial"
      isRefreshing={isRefetching}
      onRefresh={refetch}
      disableScroll
    >
      {/* Search Bar con Lucide Search */}
      <View
        style={[
          styles.searchBar,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.line,
            borderRadius: theme.radii.control,
          },
        ]}
      >
        <Search size={18} color={theme.colors.navy} style={{ marginRight: 10 }} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Buscar por concepto o categoría..."
          placeholderTextColor={theme.colors.inkMuted}
          style={[styles.searchInput, { color: theme.colors.ink }]}
        />
        {search ? (
          <XCircle
            size={18}
            color={theme.colors.inkMuted}
            onPress={() => setSearch('')}
          />
        ) : null}
      </View>

      {/* Filter Chips con Íconos Lucide */}
      <View style={styles.filtersRow}>
        <Chip
          label="Todos"
          icon={Layers}
          selected={filterTipo === 'Todos'}
          onPress={() => setFilterTipo('Todos')}
        />
        <Chip
          label="Gastos"
          icon={ArrowUpRight}
          selected={filterTipo === 'Gasto'}
          onPress={() => setFilterTipo('Gasto')}
        />
        <Chip
          label="Ingresos"
          icon={ArrowDownLeft}
          selected={filterTipo === 'Ingreso'}
          onPress={() => setFilterTipo('Ingreso')}
        />
        <Chip
          label="Retornos"
          icon={RotateCcw}
          selected={filterTipo === 'Retorno'}
          onPress={() => setFilterTipo('Retorno')}
        />
        <Chip
          label={filterMoneda === 'Todas' ? 'Moneda: Todas' : `Moneda: ${filterMoneda}`}
          icon={Coins}
          selected={filterMoneda !== 'Todas'}
          onPress={() => {
            if (filterMoneda === 'Todas') setFilterMoneda('PYG');
            else if (filterMoneda === 'PYG') setFilterMoneda('USD');
            else setFilterMoneda('Todas');
          }}
        />
      </View>

      {isLoading || isRefetching ? (
        <View style={{ marginBottom: 20 }}>
          <Skeleton width={120} height={12} borderRadius={5} style={{ marginBottom: 10 }} />
          <Card variant="surface">
            <SkeletonList rows={6} />
          </Card>
        </View>
      ) : (
        <FlatList
          data={dateGroupItems}
          keyExtractor={(g) => g.dateLabel}
          renderItem={renderGroup}
          initialNumToRender={6}
          maxToRenderPerBatch={6}
          windowSize={5}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 110 }}
          refreshControl={
            Platform.OS !== 'web' ? (
              <RefreshControl
                refreshing={isRefetching}
                onRefresh={() => {
                  refetch();
                }}
                tintColor={theme.colors.navy}
              />
            ) : undefined
          }
          ListEmptyComponent={
            <EmptyState
              title="No se encontraron movimientos"
              description="Probá ajustando el buscador o los filtros."
            />
          }
        />
      )}
    </BaseContainerTemplate>
  );
}

const styles = StyleSheet.create({
  searchBar: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 14,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    padding: 0,
  },
  filtersRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 16,
  },
});
