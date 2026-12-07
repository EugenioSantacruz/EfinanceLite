import React, { useEffect } from 'react';
import { View, StyleSheet, ViewStyle, Animated } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { useResponsive } from '../../hooks/useResponsive';

export interface SkeletonProps {
  width?: number | string;
  height?: number;
  borderRadius?: number;
  tone?: 'default' | 'light';
  style?: ViewStyle;
}

// Único nodo animado compartido entre todos los Skeletons montados (1 loop en vez de 60+)
const sharedPulseAnim = new Animated.Value(0.45);
let activeSkeletonSubscribers = 0;
let sharedPulseLoop: Animated.CompositeAnimation | null = null;

function subscribePulse() {
  activeSkeletonSubscribers += 1;
  if (activeSkeletonSubscribers === 1) {
    sharedPulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(sharedPulseAnim, {
          toValue: 1,
          duration: 850,
          useNativeDriver: true,
        }),
        Animated.timing(sharedPulseAnim, {
          toValue: 0.45,
          duration: 850,
          useNativeDriver: true,
        }),
      ])
    );
    sharedPulseLoop.start();
  }
  return () => {
    activeSkeletonSubscribers = Math.max(0, activeSkeletonSubscribers - 1);
    if (activeSkeletonSubscribers === 0 && sharedPulseLoop) {
      sharedPulseLoop.stop();
      sharedPulseLoop = null;
      sharedPulseAnim.setValue(0.45);
    }
  };
}

/**
 * Bloque Skeleton con animación de pulso suave compartida en el hilo nativo.
 */
export const Skeleton: React.FC<SkeletonProps> = React.memo(({
  width = '100%',
  height = 20,
  borderRadius = 10,
  tone = 'default',
  style,
}) => {
  const { theme } = useTheme();

  useEffect(() => {
    return subscribePulse();
  }, []);

  const bgColor =
    tone === 'light'
      ? 'rgba(255, 255, 255, 0.24)'
      : theme.isDark
      ? '#1E293B'
      : '#E2E8F0';

  return (
    <Animated.View
      style={[
        {
          width: width as any,
          height,
          borderRadius,
          backgroundColor: bgColor,
          opacity: sharedPulseAnim,
        },
        style,
      ]}
    />
  );
});

/**
 * Skeleton que imita exactamente una fila ListRow ([IconBadge 40x40] + [Título/Subtítulo] + [Monto]).
 */
export const SkeletonRow: React.FC<{ showDivider?: boolean }> = React.memo(({ showDivider = true }) => {
  const { theme } = useTheme();

  return (
    <View
      style={[
        styles.rowContainer,
        showDivider && {
          borderBottomWidth: 1,
          borderBottomColor: theme.colors.line,
        },
      ]}
    >
      <View style={styles.leftRow}>
        <Skeleton width={40} height={40} borderRadius={12} style={{ marginRight: 12 }} />
        <View style={{ flex: 1 }}>
          <Skeleton width="62%" height={15} borderRadius={6} />
          <Skeleton width="42%" height={11} borderRadius={5} style={{ marginTop: 7 }} />
        </View>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Skeleton width={86} height={16} borderRadius={6} />
        <Skeleton width={48} height={10} borderRadius={4} style={{ marginTop: 6 }} />
      </View>
    </View>
  );
});

/**
 * Grupo de N filas Skeleton dentro de una lista o tarjeta.
 */
export const SkeletonList: React.FC<{ rows?: number }> = React.memo(({ rows = 4 }) => {
  return (
    <View>
      {Array.from({ length: rows }).map((_, idx) => (
        <SkeletonRow key={idx} showDivider={idx < rows - 1} />
      ))}
    </View>
  );
});

/**
 * Skeleton para barras de progreso (Tarjetas de Crédito o Presupuestos).
 */
export const SkeletonProgressList: React.FC<{ rows?: number }> = React.memo(({ rows = 3 }) => {
  const { theme } = useTheme();

  return (
    <View>
      {Array.from({ length: rows }).map((_, idx) => (
        <View
          key={idx}
          style={[
            styles.progressItem,
            idx < rows - 1 && {
              borderBottomWidth: 1,
              borderBottomColor: theme.colors.line,
            },
          ]}
        >
          <View style={styles.progressTop}>
            <View style={styles.leftRow}>
              <Skeleton width={34} height={34} borderRadius={10} style={{ marginRight: 10 }} />
              <View>
                <Skeleton width={120} height={14} borderRadius={6} />
                <Skeleton width={85} height={11} borderRadius={5} style={{ marginTop: 6 }} />
              </View>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Skeleton width={78} height={14} borderRadius={6} />
              <Skeleton width={56} height={10} borderRadius={4} style={{ marginTop: 6 }} />
            </View>
          </View>
          <Skeleton width="100%" height={7} borderRadius={4} style={{ marginTop: 10 }} />
        </View>
      ))}
    </View>
  );
});

/**
 * Skeleton para la cuadrícula de los 4 Pilares Patrimoniales en Inicio.
 */
export const SkeletonPillarsGrid: React.FC = React.memo(() => {
  const { theme } = useTheme();
  const { pillarCardWidth } = useResponsive();

  return (
    <View style={styles.pillarsGrid}>
      {[0, 1, 2, 3].map((i) => (
        <View
          key={i}
          style={[
            styles.pillarCard,
            {
              width: pillarCardWidth,
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.line,
            },
          ]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Skeleton width={28} height={28} borderRadius={8} />
            <Skeleton width={72} height={11} borderRadius={5} style={{ marginLeft: 8 }} />
          </View>
          <Skeleton width="78%" height={20} borderRadius={6} style={{ marginTop: 10 }} />
          <Skeleton width="52%" height={11} borderRadius={5} style={{ marginTop: 6 }} />
        </View>
      ))}
    </View>
  );
});

/**
 * Skeleton para el carrusel de Tarjetas / Cuentas (FlipCard 252x156).
 */
export const SkeletonWalletCards: React.FC<{ count?: number }> = React.memo(({ count = 2 }) => {
  const { theme } = useTheme();
  return (
    <View style={{ flexDirection: 'row', overflow: 'hidden', paddingVertical: 4 }}>
      {Array.from({ length: count }).map((_, idx) => (
        <View
          key={idx}
          style={{
            width: 252,
            height: 156,
            borderRadius: 18,
            padding: 15,
            marginRight: 12,
            borderWidth: 1,
            borderColor: theme.colors.line,
            backgroundColor: theme.colors.surface,
            justifyContent: 'space-between',
          }}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Skeleton width={95} height={12} borderRadius={5} />
            <Skeleton width={18} height={18} borderRadius={9} />
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Skeleton width={36} height={22} borderRadius={5} />
            <Skeleton width={120} height={20} borderRadius={6} />
          </View>
          <View>
            <Skeleton width={135} height={14} borderRadius={5} />
            <Skeleton width={80} height={11} borderRadius={4} style={{ marginTop: 6 }} />
          </View>
        </View>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  rowContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    paddingRight: 12,
  },
  progressItem: {
    paddingVertical: 13,
  },
  progressTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pillarsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 14,
    gap: 10,
  },
  pillarCard: {
    width: '48%',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
});
