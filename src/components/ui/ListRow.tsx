import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { BankingText } from './BankingText';
import { Money } from './Money';
import { IconBadge } from './IconBadge';
import { Moneda, TipoMovimiento } from '../../types/domain';
import { useTheme } from '../../context/ThemeContext';
import { LucideIcon, ChevronRight } from 'lucide-react-native';

export interface ListRowProps {
  title: string;
  subtitle?: string;
  rightAmount?: number;
  currency?: Moneda;
  type?: TipoMovimiento;
  rightSubtext?: string;
  lucideIcon?: LucideIcon;
  iconTone?: 'cobalt' | 'emerald' | 'danger' | 'warning' | 'muted';
  icon?: React.ReactNode;
  rightSlot?: React.ReactNode;
  onPress?: () => void;
  showDivider?: boolean;
  showChevron?: boolean;
}

export const ListRow: React.FC<ListRowProps> = React.memo(({
  title,
  subtitle,
  rightAmount,
  currency = 'PYG',
  type,
  rightSubtext,
  lucideIcon,
  iconTone = 'cobalt',
  icon,
  rightSlot,
  onPress,
  showDivider = true,
  showChevron = false,
}) => {
  const { theme } = useTheme();

  const Container = onPress ? TouchableOpacity : View;

  return (
    <Container
      activeOpacity={0.7}
      onPress={onPress}
      style={[
        styles.row,
        showDivider && { borderBottomColor: theme.colors.line, borderBottomWidth: 1 },
      ]}
    >
      <View style={styles.leftContent}>
        {lucideIcon ? (
          <IconBadge
            icon={lucideIcon}
            tone={type === 'Ingreso' || type === 'Retorno' ? 'emerald' : iconTone}
            style={{ marginRight: 12 }}
          />
        ) : icon ? (
          <View style={[styles.iconContainer, { backgroundColor: theme.colors.surfaceSubtle }]}>
            {icon}
          </View>
        ) : null}

        <View style={styles.textContainer}>
          <BankingText variant="bodySemibold" tone="ink" numberOfLines={1}>
            {title}
          </BankingText>
          {subtitle && (
            <BankingText variant="caption" tone="muted" numberOfLines={1} style={{ marginTop: 2, fontSize: 12 }}>
              {subtitle}
            </BankingText>
          )}
        </View>
      </View>

      {rightSlot ? (
        <View style={styles.rightContent}>{rightSlot}</View>
      ) : (rightAmount !== undefined || rightSubtext || showChevron) ? (
        <View style={styles.rightRow}>
          <View style={styles.rightContent}>
            {rightAmount !== undefined && (
              <Money
                value={rightAmount}
                currency={currency}
                variant="amountList"
                tone={
                  type === 'Ingreso' || type === 'Retorno'
                    ? 'emerald'
                    : type === 'Gasto'
                    ? 'ink'
                    : 'ink'
                }
                prefix={
                  type === 'Ingreso' || type === 'Retorno'
                    ? '+'
                    : type === 'Gasto'
                    ? '-'
                    : ''
                }
              />
            )}
            {rightSubtext && (
              <BankingText variant="caption" tone="muted" style={{ marginTop: 2, fontSize: 11.5 }}>
                {rightSubtext}
              </BankingText>
            )}
          </View>
          {showChevron && (
            <ChevronRight size={18} color={theme.colors.inkMuted} style={{ marginLeft: 6 }} />
          )}
        </View>
      ) : null}
    </Container>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    minHeight: 58,
  },
  leftContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    paddingRight: 12,
  },
  iconContainer: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  textContainer: {
    flex: 1,
  },
  rightRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rightContent: {
    alignItems: 'flex-end',
  },
});
