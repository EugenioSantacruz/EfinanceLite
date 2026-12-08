import React, { useMemo, useState } from 'react';
import {
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { BaseContainerTemplate, ActionItem } from '../templates/BaseContainerTemplate';
import {
  BankingText,
  Money,
  Card,
  SectionHeader,
  IconBadge,
  SkeletonList,
  SkeletonPillarsGrid,
} from '../components/ui';
import { useTheme } from '../context/ThemeContext';
import { useDashboardV2 } from '../hooks/useEfinanceV2';
import { EntidadAgrupadaV2, ProductoCuentaV2 } from '../types/efinanceV2';
import { formatMoney, formatThousands } from '../utils/formatters';
import {
  ArrowLeft,
  PieChart,
  Calculator,
  Calendar,
  Wallet,
  CreditCard,
  ShieldCheck,
  Building2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react-native';

export function formatPYG(amount: number): string {
  return formatMoney(amount || 0, 'PYG');
}

export function formatUSD(amount: number): string {
  return formatMoney(amount || 0, 'USD');
}

function toISODate(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function getQuincenaDate(): string {
  const now = new Date();
  return toISODate(new Date(now.getFullYear(), now.getMonth(), 15));
}

function getCierreMesAnteriorDate(): string {
  const now = new Date();
  return toISODate(new Date(now.getFullYear(), now.getMonth(), 0));
}

export default function DashboardV2Screen() {
  const router = useRouter();
  const { theme } = useTheme();
  const [fechaCorte, setFechaCorte] = useState<string>(() => toISODate(new Date()));
  const { data, isLoading, isRefetching, refetch, error } = useDashboardV2(fechaCorte);

  const [dateModalVisible, setDateModalVisible] = useState<boolean>(false);
  const [customDateInput, setCustomDateInput] = useState<string>(fechaCorte);
  const [expandedEntidadId, setExpandedEntidadId] = useState<string | null>(null);

  const totalCuentasActivas = useMemo(() => {
    if (!data?.entidades) return 0;
    return data.entidades.reduce((acc, ent) => acc + ent.productos.length, 0);
  }, [data]);

  const lineaDisponibleTc = useMemo(() => {
    if (!data?.kpis) return 0;
    return data.kpis.limiteGlobalTarjetasPyg - data.kpis.deudaTotalTarjetasPyg;
  }, [data]);

  const aplicarFechaPersonalizada = () => {
    const trimmed = customDateInput.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      setFechaCorte(trimmed);
      setDateModalVisible(false);
    }
  };

  const actions: ActionItem[] = [
    {
      id: 'volver',
      label: 'Inicio',
      lucideIcon: ArrowLeft,
      onPress: () => router.push('/(tabs)'),
    },
    {
      id: 'presupuesto',
      label: 'Presupuestos',
      lucideIcon: PieChart,
      onPress: () => router.push('/(tabs)/resumen'),
    },
    {
      id: 'simulador',
      label: 'Simulador',
      lucideIcon: Calculator,
      onPress: () => router.push('/v2/simulador'),
    },
    {
      id: 'fecha',
      label: data ? `USD ${formatThousands(data.tasaUsd)}` : 'Corte',
      lucideIcon: Calendar,
      onPress: () => {
        setCustomDateInput(fechaCorte);
        setDateModalVisible(true);
      },
    },
  ];

  return (
    <BaseContainerTemplate
      title="Posición por Entidades"
      balanceSubtitle={`LIQUIDEZ DISPONIBLE AL ${fechaCorte}`}
      balanceAmount={data?.kpis?.liquidezTotalPyg || 0}
      balanceCurrency="PYG"
      heroSecondaryLeftLabel="Crédito Disponible"
      heroSecondaryLeftValue={lineaDisponibleTc}
      heroSecondaryRightLabel={`Deuda TC (${(data?.kpis?.usoGlobalTcPct || 0).toFixed(1)}%)`}
      heroSecondaryRightValue={data?.kpis?.deudaTotalTarjetasPyg || 0}
      showPrivacyToggle
      actions={actions}
      isLoadingHero={isLoading}
      isRefreshing={isRefetching}
      onRefresh={refetch}
    >
      {/* Barra Selector "Disponible a la Fecha" (Corte Histórico) */}
      <Card variant="surface" style={styles.dateCard}>
        <View style={styles.dateHeaderRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <IconBadge icon={Calendar} tone="cobalt" boxSize={30} size={15} style={{ marginRight: 8 }} />
            <BankingText variant="label" tone="muted">
              CORTE HISTÓRICO (DISPONIBLE A LA FECHA)
            </BankingText>
          </View>

          {Platform.OS === 'web' ? (
            <input
              type="date"
              value={fechaCorte}
              onChange={(e: any) => {
                if (e.target.value) setFechaCorte(e.target.value);
              }}
              style={{
                backgroundColor: theme.colors.surfaceSubtle,
                color: theme.colors.navy,
                border: `1px solid ${theme.colors.line}`,
                borderRadius: 8,
                padding: '5px 10px',
                fontSize: 13,
                fontWeight: '700',
              }}
            />
          ) : (
            <TouchableOpacity
              style={[
                styles.dateBtn,
                {
                  backgroundColor: theme.colors.surfaceSubtle,
                  borderColor: theme.colors.navy,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                },
              ]}
              onPress={() => {
                setCustomDateInput(fechaCorte);
                setDateModalVisible(true);
              }}
            >
              <BankingText variant="captionMedium" tone="cobalt" style={{ fontWeight: '700' }}>
                {fechaCorte}
              </BankingText>
              <ChevronDown size={13} color={theme.colors.navy} />
            </TouchableOpacity>
          )}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          {[
            { label: 'Hoy', date: toISODate(new Date()) },
            { label: 'Quincena (15)', date: getQuincenaDate() },
            { label: 'Cierre Mes Anterior', date: getCierreMesAnteriorDate() },
          ].map((item) => {
            const active = fechaCorte === item.date;
            return (
              <TouchableOpacity
                key={item.label}
                activeOpacity={0.8}
                onPress={() => setFechaCorte(item.date)}
                style={[
                  styles.quickChip,
                  {
                    backgroundColor: active ? theme.colors.navy : theme.colors.surfaceSubtle,
                    borderColor: active ? theme.colors.navy : theme.colors.line,
                  },
                ]}
              >
                <BankingText
                  variant="captionMedium"
                  style={{
                    color: active ? '#FFFFFF' : theme.colors.ink,
                    fontWeight: active ? '700' : '600',
                  }}
                >
                  {item.label}
                </BankingText>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </Card>

      {error && (
        <Card
          variant="surface"
          style={[
            styles.errorBanner,
            { backgroundColor: theme.colors.dangerSoft, borderColor: theme.colors.danger },
          ]}
        >
          <BankingText variant="captionMedium" tone="danger" style={{ flex: 1 }}>
            {(error as any)?.message || 'Error al cargar el corte por entidades'}
          </BankingText>
          <TouchableOpacity
            style={[styles.retryBtn, { backgroundColor: theme.colors.danger }]}
            onPress={() => refetch()}
          >
            <BankingText variant="captionMedium" style={{ color: '#FFFFFF', fontWeight: '700' }}>
              Reintentar
            </BankingText>
          </TouchableOpacity>
        </Card>
      )}

      {/* Grid KPI 2x2 con el estilo de los 4 Pilares de la App */}
      {isLoading && !data ? (
        <>
          <SkeletonPillarsGrid />
          <Card variant="surface">
            <SkeletonList rows={5} />
          </Card>
        </>
      ) : data ? (
        <>
          <View style={styles.pillarsGrid}>
            <Card variant="surface" style={styles.pillarCard}>
              <View style={styles.pillarTop}>
                <IconBadge icon={Wallet} tone="emerald" boxSize={28} size={14} />
                <BankingText variant="label" tone="muted" style={{ marginLeft: 6 }}>
                  LIQUIDEZ TOTAL
                </BankingText>
              </View>
              <Money
                value={data?.kpis?.liquidezTotalPyg || 0}
                currency="PYG"
                variant="bodySemibold"
                tone="emerald"
                style={{ marginTop: 6 }}
              />
              <BankingText variant="caption" tone="soft">
                Al corte {data.fechaCorte}
              </BankingText>
            </Card>

            <Card variant="surface" style={styles.pillarCard}>
              <View style={styles.pillarTop}>
                <IconBadge icon={CreditCard} tone="danger" boxSize={28} size={14} />
                <BankingText variant="label" tone="muted" style={{ marginLeft: 6 }}>
                  DEUDA TARJETAS
                </BankingText>
              </View>
              <Money
                value={data?.kpis?.deudaTotalTarjetasPyg || 0}
                currency="PYG"
                variant="bodySemibold"
                tone="danger"
                style={{ marginTop: 6 }}
              />
              <BankingText variant="caption" tone="soft">
                {(data?.kpis?.usoGlobalTcPct || 0).toFixed(1)}% de uso global
              </BankingText>
            </Card>

            <Card variant="surface" style={styles.pillarCard}>
              <View style={styles.pillarTop}>
                <IconBadge icon={ShieldCheck} tone="cobalt" boxSize={28} size={14} />
                <BankingText variant="label" tone="muted" style={{ marginLeft: 6 }}>
                  LÍNEA DISPONIBLE
                </BankingText>
              </View>
              <Money
                value={lineaDisponibleTc}
                currency="PYG"
                variant="bodySemibold"
                tone="ink"
                style={{ marginTop: 6 }}
              />
              <BankingText variant="caption" tone="soft">
                Límite: {formatMoney(data?.kpis?.limiteGlobalTarjetasPyg || 0, 'PYG')}
              </BankingText>
            </Card>

            <Card variant="surface" style={styles.pillarCard}>
              <View style={styles.pillarTop}>
                <IconBadge icon={Building2} tone="cobalt" boxSize={28} size={14} />
                <BankingText variant="label" tone="muted" style={{ marginLeft: 6 }}>
                  PRODUCTOS ACTIVOS
                </BankingText>
              </View>
              <BankingText variant="bodySemibold" tone="ink" style={{ marginTop: 6 }}>
                {totalCuentasActivas} productos
              </BankingText>
              <BankingText variant="caption" tone="soft">
                En {(data?.entidades || []).length} entidades
              </BankingText>
            </Card>
          </View>

          <SectionHeader
            title="ENTIDADES FINANCIERAS (TOCÁ PARA VER PRODUCTOS)"
            actionText={`${(data?.entidades || []).length} entidades`}
          />
          {(data?.entidades || []).map((entidad) => (
            <EntidadCard
              key={entidad.idEntidad}
              entidad={entidad}
              isExpanded={expandedEntidadId === entidad.idEntidad}
              onToggle={() =>
                setExpandedEntidadId(
                  expandedEntidadId === entidad.idEntidad ? null : entidad.idEntidad
                )
              }
            />
          ))}
        </>
      ) : null}

      {/* Modal Fecha Libre */}
      <Modal visible={dateModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <Card variant="surface" style={[styles.modalCard, { borderColor: theme.colors.line }]}>
            <BankingText variant="title" tone="ink" style={{ marginBottom: 10 }}>
              Fecha de Corte (YYYY-MM-DD)
            </BankingText>
            <TextInput
              style={[
                styles.modalInput,
                {
                  backgroundColor: theme.colors.surfaceSubtle,
                  borderColor: theme.colors.line,
                  color: theme.colors.ink,
                },
              ]}
              value={customDateInput}
              onChangeText={setCustomDateInput}
              placeholder="2026-11-21"
              placeholderTextColor={theme.colors.inkMuted}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: theme.colors.surfaceSubtle }]}
                onPress={() => setDateModalVisible(false)}
              >
                <BankingText variant="captionMedium" tone="ink">
                  Cancelar
                </BankingText>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: theme.colors.navy }]}
                onPress={aplicarFechaPersonalizada}
              >
                <BankingText variant="captionMedium" style={{ color: '#FFFFFF', fontWeight: '700' }}>
                  Aplicar
                </BankingText>
              </TouchableOpacity>
            </View>
          </Card>
        </View>
      </Modal>
    </BaseContainerTemplate>
  );
}

function EntidadCard({
  entidad,
  isExpanded,
  onToggle,
}: {
  entidad: EntidadAgrupadaV2;
  isExpanded: boolean;
  onToggle: () => void;
}) {
  const { theme } = useTheme();
  const router = useRouter();

  const totalLiquidezEnt = entidad.productos
    .filter((p) => p.tipoProducto !== 'Tarjeta Crédito')
    .reduce((acc, p) => acc + (p.saldoPyg ?? p.saldoOriginal ?? 0), 0);
  const totalDeudaTcEnt = entidad.productos
    .filter((p) => p.tipoProducto === 'Tarjeta Crédito')
    .reduce((acc, p) => acc + (p.deudaActualPyg || 0), 0);

  return (
    <Card
      variant="surface"
      style={[
        styles.entidadCard,
        isExpanded && { borderWidth: 1.5, borderColor: theme.colors.navy },
      ]}
    >
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={onToggle}
        style={styles.entidadHeader}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 }}>
          <IconBadge
            icon={Building2}
            tone={isExpanded ? 'cobalt' : 'emerald'}
            boxSize={36}
            size={18}
            style={{ marginRight: 10 }}
          />
          <View style={{ flex: 1 }}>
            <BankingText variant="bodySemibold" tone="ink" numberOfLines={1}>
              {entidad.nombre}
            </BankingText>
            <BankingText variant="caption" tone="soft">
              {entidad.tipo} • {entidad.productos.length}{' '}
              {entidad.productos.length === 1 ? 'producto' : 'productos'}
            </BankingText>
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ alignItems: 'flex-end' }}>
            {totalLiquidezEnt > 0 || totalDeudaTcEnt === 0 ? (
              <Money
                value={totalLiquidezEnt}
                currency="PYG"
                variant="bodySemibold"
                tone="emerald"
              />
            ) : null}
            {totalDeudaTcEnt > 0 && (
              <BankingText variant="captionMedium" tone="danger">
                TC: {formatMoney(totalDeudaTcEnt, 'PYG')}
              </BankingText>
            )}
          </View>
          {isExpanded ? (
            <ChevronUp size={18} color={theme.colors.navy} />
          ) : (
            <ChevronDown size={18} color={theme.colors.inkMuted} />
          )}
        </View>
      </TouchableOpacity>

      {isExpanded && (
        <View
          style={{
            marginTop: 10,
            paddingTop: 8,
            borderTopWidth: 1,
            borderTopColor: theme.colors.line,
          }}
        >
          {entidad.productos.length === 0 ? (
            <BankingText variant="caption" tone="muted" style={{ paddingVertical: 6 }}>
              Sin productos activos en esta entidad
            </BankingText>
          ) : (
            entidad.productos.map((prod, idx) => (
              <ProductoRow
                key={prod.idCuenta}
                producto={prod}
                isLast={idx === entidad.productos.length - 1}
                onPress={() => router.push(`/cuenta/${prod.idCuenta}` as any)}
              />
            ))
          )}
        </View>
      )}
    </Card>
  );
}

function ProductoRow({
  producto,
  isLast,
  onPress,
}: {
  producto: ProductoCuentaV2;
  isLast: boolean;
  onPress: () => void;
}) {
  const { theme } = useTheme();
  const isTC = producto.tipoProducto === 'Tarjeta Crédito';

  if (isTC) {
    const limite = producto.limiteCreditoPyg || 0;
    const deuda = producto.deudaActualPyg || 0;
    const disponible = producto.disponiblePyg ?? Math.max(0, limite - deuda);
    const pct =
      producto.porcentajeUso ??
      (limite > 0 ? Math.min(100, Math.max(0, (deuda / limite) * 100)) : 0);

    const barColor =
      pct > 70 ? theme.colors.danger : pct >= 40 ? theme.colors.warning : theme.colors.emerald;

    return (
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={onPress}
        style={[
          styles.prodRow,
          !isLast && { borderBottomWidth: 1, borderBottomColor: theme.colors.line },
        ]}
      >
        <View style={styles.prodTop}>
          <BankingText variant="bodySemibold" tone="ink" style={{ flex: 1 }}>
            {producto.nombreProducto}
          </BankingText>
          <Money value={deuda} currency="PYG" variant="bodySemibold" tone={deuda > 0 ? 'danger' : 'emerald'} />
        </View>
        <View style={[styles.progressTrack, { backgroundColor: theme.colors.surfaceSubtle }]}>
          <View
            style={[
              styles.progressFill,
              { width: `${Math.min(100, Math.max(0, pct))}%`, backgroundColor: barColor },
            ]}
          />
        </View>
        <View style={styles.prodBottom}>
          <BankingText variant="caption" tone="soft">
            Disp: {formatMoney(disponible, 'PYG')}
          </BankingText>
          <BankingText variant="captionMedium" style={{ color: barColor }}>
            {pct.toFixed(1)}% uso
          </BankingText>
        </View>
      </TouchableOpacity>
    );
  }

  const isUsd = producto.moneda === 'USD';

  return (
    <TouchableOpacity
      activeOpacity={0.75}
      onPress={onPress}
      style={[
        styles.prodRow,
        !isLast && { borderBottomWidth: 1, borderBottomColor: theme.colors.line },
      ]}
    >
      <View style={styles.prodTop}>
        <View style={styles.prodNameGroup}>
          <BankingText variant="bodySemibold" tone="ink">
            {producto.nombreProducto}
          </BankingText>
          <View style={[styles.currencyBadge, { backgroundColor: theme.colors.surfaceSubtle }]}>
            <BankingText variant="captionMedium" tone="cobalt" style={{ fontSize: 10 }}>
              {producto.moneda}
            </BankingText>
          </View>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          {isUsd ? (
            <>
              <Money value={producto.saldoOriginal || 0} currency="USD" variant="bodySemibold" tone="emerald" />
              <BankingText variant="caption" tone="soft">
                ≈ {formatMoney(producto.saldoPyg || 0, 'PYG')}
              </BankingText>
            </>
          ) : (
            <Money
              value={producto.saldoPyg ?? producto.saldoOriginal ?? 0}
              currency="PYG"
              variant="bodySemibold"
              tone="emerald"
            />
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  dateCard: {
    padding: 14,
    marginBottom: 14,
  },
  dateHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  dateBtn: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  chipsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  quickChip: {
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderWidth: 1,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderWidth: 1,
    marginBottom: 14,
    gap: 10,
  },
  retryBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  pillarsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 18,
    gap: 10,
  },
  pillarCard: {
    width: '48%',
    padding: 12,
  },
  pillarTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  entidadCard: {
    padding: 14,
    marginBottom: 12,
  },
  entidadHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 10,
    marginBottom: 6,
    borderBottomWidth: 1,
  },
  tipoBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  prodRow: {
    paddingVertical: 10,
  },
  prodTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  prodNameGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  currencyBadge: {
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    marginVertical: 7,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  prodBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 340,
    padding: 18,
    borderWidth: 1,
  },
  modalInput: {
    height: 44,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 15,
    marginBottom: 14,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  modalBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
  },
});
