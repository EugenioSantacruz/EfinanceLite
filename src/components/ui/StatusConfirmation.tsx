import React, { useEffect } from 'react';
import { Platform, View, StyleSheet } from 'react-native';
import { BankingText } from './BankingText';

const STATUS_CONFIRMATION_CSS = `
@keyframes efinancePopIn {
  0% { transform: scale(0.85); opacity: 0; }
  70% { transform: scale(1.04); opacity: 1; }
  100% { transform: scale(1); opacity: 1; }
}

@keyframes efinanceDrawStroke {
  to { stroke-dashoffset: 0; }
}

@keyframes efinanceSubtlePulse {
  0%, 100% { transform: scale(1); opacity: 0.35; }
  50% { transform: scale(1.12); opacity: 0.12; }
}

@keyframes efinanceSpinSlow {
  to { transform: rotate(360deg); }
}

.efinance-status-icon {
  position: relative;
  width: 80px;
  height: 80px;
  display: flex;
  align-items: center;
  justify-content: center;
  animation: efinancePopIn 0.45s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

.efinance-status-ring {
  position: absolute;
  inset: 0;
  border-radius: 9999px;
  animation: efinanceSubtlePulse 2.4s ease-in-out infinite;
  transform-origin: center;
}

.efinance-status-draw {
  stroke-dasharray: 60;
  stroke-dashoffset: 60;
  animation: efinanceDrawStroke 0.45s 0.18s cubic-bezier(0.65, 0, 0.35, 1) forwards;
}

.efinance-status-spin {
  animation: efinanceSpinSlow 1.4s linear infinite;
  transform-origin: center;
}

@media (prefers-reduced-motion: reduce) {
  .efinance-status-icon,
  .efinance-status-ring,
  .efinance-status-draw,
  .efinance-status-spin {
    animation: none !important;
    stroke-dashoffset: 0 !important;
    opacity: 1 !important;
  }
}
`;

export type ConfirmationStatus = 'success' | 'pending' | 'error';

export interface StatusConfirmationProps {
  status: ConfirmationStatus;
  title: string;
  description?: string;
  metaLabel?: string;
  metaValue?: string;
}

const STATUS_CONFIG: Record<
  ConfirmationStatus,
  { ringBg: string; fill: string; stroke: string; metaColor: string }
> = {
  success: {
    ringBg: 'rgba(16, 185, 129, 0.18)',
    fill: '#ECFDF5',
    stroke: '#10B981',
    metaColor: '#0F49A6',
  },
  pending: {
    ringBg: 'rgba(15, 73, 166, 0.14)',
    fill: '#EFF6FF',
    stroke: '#0F49A6',
    metaColor: '#0F49A6',
  },
  error: {
    ringBg: 'rgba(244, 63, 94, 0.18)',
    fill: '#FFF1F2',
    stroke: '#F43F5E',
    metaColor: '#F43F5E',
  },
};

export const StatusConfirmation: React.FC<StatusConfirmationProps> = ({
  status,
  title,
  description,
  metaLabel,
  metaValue,
}) => {
  const cfg = STATUS_CONFIG[status];

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const styleId = 'efinance-status-confirmation-css';
      if (!document.getElementById(styleId)) {
        const styleEl = document.createElement('style');
        styleEl.id = styleId;
        styleEl.textContent = STATUS_CONFIRMATION_CSS;
        document.head.appendChild(styleEl);
      }
    }
  }, []);

  const renderIcon = () => {
    if (Platform.OS !== 'web') {
      return (
        <View style={[styles.nativeBadge, { backgroundColor: cfg.fill, borderColor: cfg.stroke }]}>
          <BankingText style={{ color: cfg.stroke, fontWeight: '700', fontSize: 22 }}>
            {status === 'success' ? '✓' : status === 'error' ? '✕' : '◷'}
          </BankingText>
        </View>
      );
    }

    const Div = 'div' as any;
    const Svg = 'svg' as any;
    const Circle = 'circle' as any;
    const Path = 'path' as any;

    return (
      <Div className="efinance-status-icon">
        <Div className="efinance-status-ring" style={{ backgroundColor: cfg.ringBg }} />
        <Svg width={64} height={64} viewBox="0 0 64 64" fill="none">
          <Circle
            cx="32"
            cy="32"
            r="28"
            fill={cfg.fill}
            stroke={status === 'pending' ? '#DCE7F7' : cfg.stroke}
            strokeWidth="2.5"
          />
          {status === 'success' && (
            <Path
              className="efinance-status-draw"
              d="M21 33L28.5 40.5L43 25"
              stroke={cfg.stroke}
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          {status === 'pending' && (
            <>
              <Path
                className="efinance-status-spin"
                d="M32 4A28 28 0 0 1 60 32"
                stroke={cfg.stroke}
                strokeWidth="3"
                strokeLinecap="round"
              />
              <Path
                d="M32 22V33L39 37"
                stroke={cfg.stroke}
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </>
          )}
          {status === 'error' && (
            <Path
              className="efinance-status-draw"
              d="M24 24L40 40M40 24L24 40"
              stroke={cfg.stroke}
              strokeWidth="3.2"
              strokeLinecap="round"
            />
          )}
        </Svg>
      </Div>
    );
  };

  return (
    <View style={styles.card}>
      <View style={styles.iconWrapper}>{renderIcon()}</View>
      <BankingText style={styles.title}>{title}</BankingText>
      {!!description && <BankingText style={styles.description}>{description}</BankingText>}
      {!!metaLabel && !!metaValue && (
        <View style={styles.metaRow}>
          <BankingText style={styles.metaLabel}>{metaLabel}</BankingText>
          <BankingText style={[styles.metaValue, { color: cfg.metaColor }]}>
            {metaValue}
          </BankingText>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    width: '100%',
    maxWidth: 360,
  },
  iconWrapper: {
    marginBottom: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nativeBadge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    textAlign: 'center',
  },
  description: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
  metaRow: {
    marginTop: 20,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  metaLabel: {
    fontSize: 12,
    color: '#94A3B8',
  },
  metaValue: {
    fontSize: 12,
    fontWeight: '600',
  },
});
