import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated, Platform } from 'react-native';
import { BankingText } from '../ui/BankingText';
import { formatMoney } from '../../utils/formatters';
import { useTheme } from '../../context/ThemeContext';
import { usePrivacy } from '../../context/PrivacyContext';

export interface ProgressBarDirectaProps {
  limite: number;
  gastado: number;
  porcentaje: number;
  estado?: 'ok' | 'alerta' | 'excedido';
  compact?: boolean;
}

export const ProgressBarDirecta: React.FC<ProgressBarDirectaProps> = React.memo(({
  limite,
  gastado,
  porcentaje,
  estado = 'ok',
  compact = false,
}) => {
  const { theme } = useTheme();
  const { hidden } = usePrivacy();
  const clampedPct = Math.min(Math.max(porcentaje, 0), 100);
  const animScale = useRef(new Animated.Value(clampedPct / 100)).current;

  const restante = limite - gastado;
  const isExcedido = restante < 0;
  const isExacto = restante === 0 && limite > 0;

  useEffect(() => {
    if (Platform.OS === 'web') return;
    Animated.timing(animScale, {
      toValue: clampedPct / 100,
      duration: 400,
      useNativeDriver: true,
    }).start();
  }, [clampedPct, animScale]);

  const barColor = isExcedido
    ? theme.colors.danger
    : estado === 'alerta' || porcentaje >= 80
    ? theme.colors.warning
    : theme.colors.emerald;

  const renderFill = () => {
    if (Platform.OS === 'web') {
      return (
        <View
          style={[
            styles.barFill,
            {
              width: `${clampedPct}%`,
              backgroundColor: barColor,
              // Transición acelerada en CSS sin tocar el hilo JS
              transitionProperty: 'width',
              transitionDuration: '380ms',
              transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
            } as any,
          ]}
        />
      );
    }

    return (
      <Animated.View
        style={[
          styles.barFill,
          {
            width: '100%',
            backgroundColor: barColor,
            transformOrigin: 'left center',
            transform: [{ scaleX: animScale }],
          } as any,
        ]}
      />
    );
  };

  if (compact) {
    return (
      <View style={styles.compactRow}>
        <View style={[styles.compactBarBg, { backgroundColor: theme.colors.surfaceSubtle }]}>
          {renderFill()}
        </View>
        <BankingText
          variant="captionMedium"
          tone={isExcedido ? 'danger' : isExacto || porcentaje >= 80 ? 'warning' : 'muted'}
          style={{ fontSize: 11, fontWeight: '700', minWidth: 34, textAlign: 'right' }}
        >
          {porcentaje}%
        </BankingText>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={[styles.barBg, { backgroundColor: theme.colors.surfaceSubtle }]}>
        {renderFill()}
      </View>

      <View style={styles.labelsRow}>
        <BankingText
          variant="captionMedium"
          tone={isExcedido ? 'danger' : 'emerald'}
          numberOfLines={1}
          style={{ flex: 1, marginRight: 8 }}
        >
          {isExcedido
            ? `Te pasaste por ${hidden ? 'Gs. ••••••' : formatMoney(Math.abs(restante), 'PYG')}`
            : `Te quedan ${hidden ? 'Gs. ••••••' : formatMoney(restante, 'PYG')}`}
        </BankingText>

        <View
          style={[
            styles.pctPill,
            {
              backgroundColor: isExcedido
                ? theme.colors.dangerSoft
                : isExacto || porcentaje >= 80
                ? theme.colors.warningSoft
                : theme.colors.surfaceSubtle,
            },
          ]}
        >
          <BankingText
            variant="captionMedium"
            tone={isExcedido ? 'danger' : isExacto || porcentaje >= 80 ? 'warning' : 'muted'}
            style={{ fontSize: 11, fontWeight: '700' }}
          >
            {porcentaje}%
          </BankingText>
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    marginTop: 8,
    width: '100%',
  },
  barBg: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    width: '100%',
  },
  barFill: {
    height: '100%',
    borderRadius: 4,
  },
  labelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  pctPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 99,
  },
  compactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 5,
    gap: 8,
  },
  compactBarBg: {
    flex: 1,
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
  },
});
