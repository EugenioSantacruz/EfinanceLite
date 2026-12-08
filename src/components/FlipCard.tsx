import React, { useEffect, useRef, useState } from 'react';
import { Alert, Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { Wifi, Landmark, CreditCard, ArrowUpRight, RotateCw, Eye, EyeOff, KeyRound } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { usePrivacy } from '../context/PrivacyContext';
import { useBiometrics } from '../context/BiometricContext';
import { verifyBiometrics } from '../utils/biometrics';

export interface FlipCardProps {
  tipo: 'Tarjeta' | 'Cuenta';
  nombre: string;
  banco?: string;
  moneda?: string;
  saldoText: string;
  subtitulo?: string;
  usoPct?: number | null;
  deudaDorsoText?: string;
  extraDorso?: string;
  cardPin?: string;
  onPressDetail?: () => void;
}

export function FlipCard({
  tipo,
  nombre,
  banco,
  moneda = 'PYG',
  saldoText,
  subtitulo,
  usoPct,
  deudaDorsoText,
  extraDorso,
  cardPin,
  onPressDetail,
}: FlipCardProps) {
  const { theme } = useTheme();
  const { hidden } = usePrivacy();
  const { biometricsEnabled } = useBiometrics();
  const [flipped, setFlipped] = useState(false);
  const [showPin, setShowPin] = useState(false);
  const [verifyingPin, setVerifyingPin] = useState(false);
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!showPin) return;
    const timer = setTimeout(() => setShowPin(false), 15000);
    return () => clearTimeout(timer);
  }, [showPin]);

  const handleTogglePin = async (e: any) => {
    e?.stopPropagation?.();
    if (showPin) {
      setShowPin(false);
      return;
    }
    if (!biometricsEnabled) {
      Alert.alert(
        'Face ID requerido',
        'Activá Face ID en Ajustes para poder ver el PIN de tus tarjetas.'
      );
      return;
    }
    if (verifyingPin) return;
    setVerifyingPin(true);
    const res = await verifyBiometrics();
    setVerifyingPin(false);
    if (res.success) {
      setShowPin(true);
    } else {
      Alert.alert('Verificación fallida', res.error || 'No se pudo verificar Face ID.');
    }
  };

  const toggleFlip = () => {
    const toValue = flipped ? 0 : 1;
    if (flipped) setShowPin(false);
    Animated.spring(anim, {
      toValue,
      friction: 8,
      tension: 12,
      useNativeDriver: false,
    }).start();
    setFlipped(!flipped);
  };

  const frontRotate = anim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });

  const backRotate = anim.interpolate({
    inputRange: [0, 1],
    outputRange: ['180deg', '360deg'],
  });

  // Evita que en Web se trasluzca el dorso sobre el frente durante o antes del giro
  const frontOpacity = anim.interpolate({
    inputRange: [0, 0.49, 0.5, 1],
    outputRange: [1, 1, 0, 0],
  });

  const backOpacity = anim.interpolate({
    inputRange: [0, 0.49, 0.5, 1],
    outputRange: [0, 0, 1, 1],
  });

  const isTarjeta = tipo === 'Tarjeta';
  const isDark = theme.isDark;

  const nombreUpper = (nombre || '').toUpperCase();
  const isCabal = nombreUpper.includes('CABAL');
  const isVisa = nombreUpper.includes('VISA');
  const cardBrandLabel = isTarjeta
    ? isCabal
      ? 'CABAL CRÉDITO'
      : isVisa
      ? 'VISA CRÉDITO'
      : (banco || 'MASTERCARD').toUpperCase()
    : (banco || 'CUENTA BANCARIA').toUpperCase();

  const displayedSaldo = hidden ? (moneda === 'USD' ? 'US$ ••••' : 'Gs. ••••••') : saldoText;
  const displayedSubtitulo =
    hidden &&
    isTarjeta &&
    (subtitulo?.includes('Disp:') ||
      subtitulo?.includes('Deuda:') ||
      subtitulo?.includes('Límite:'))
      ? subtitulo?.includes('Límite:')
        ? 'Límite: ••••••'
        : subtitulo?.includes('Deuda:')
        ? 'Deuda: ••••••'
        : 'Disponible: ••••••'
      : subtitulo;
  const displayedDeudaDorso =
    hidden && deudaDorsoText ? 'Deuda: ••••••' : deudaDorsoText;

  // Paleta adaptada a Modo Claro (Blanco) y Modo Oscuro
  // - Cuenta Bancaria en Modo Claro: Superficie blanca limpia con borde azul cobalto suave y textos navy/ink de alto contraste
  // - Tarjeta de Crédito en Modo Claro: Azul Cobalto Real (#1E40AF) con chip dorado y textos blancos nítidos
  const cardBg = isTarjeta
    ? isDark
      ? '#1E293B'
      : theme.colors.primaryDeep
    : theme.colors.surface;

  const cardBorder = isTarjeta
    ? theme.colors.primary
    : isDark
    ? theme.colors.line
    : theme.colors.lineSubtle;

  const isLightTarjetaText = theme.colors.primaryText === '#FFFFFF';

  const brandColor = isTarjeta
    ? isLightTarjetaText
      ? 'rgba(255, 255, 255, 0.8)'
      : 'rgba(15, 23, 42, 0.72)'
    : isDark
    ? theme.colors.inkMuted
    : theme.colors.primary;

  const saldoColor = isTarjeta
    ? theme.colors.primaryText
    : theme.colors.ink;

  const nameColor = isTarjeta
    ? theme.colors.primaryText
    : theme.colors.ink;

  const subColor = isTarjeta
    ? isLightTarjetaText
      ? 'rgba(255, 255, 255, 0.8)'
      : 'rgba(15, 23, 42, 0.72)'
    : theme.colors.inkSoft;

  const badgeBg = isTarjeta
    ? isLightTarjetaText
      ? 'rgba(255, 255, 255, 0.16)'
      : 'rgba(15, 23, 42, 0.12)'
    : theme.colors.surfaceSubtle;

  const badgeBorder = isTarjeta
    ? isLightTarjetaText
      ? 'rgba(255, 255, 255, 0.3)'
      : 'rgba(15, 23, 42, 0.25)'
    : theme.colors.lineSubtle;

  const badgeText = isTarjeta
    ? theme.colors.primaryText
    : theme.colors.primary;

  return (
    <Pressable onPress={toggleFlip} style={styles.wrapper}>
      <View style={styles.cardContainer}>
        {/* FRENTE */}
        <Animated.View
          pointerEvents={flipped ? 'none' : 'auto'}
          style={[
            styles.face,
            {
              backgroundColor: cardBg,
              borderColor: cardBorder,
              opacity: frontOpacity,
              transform: [{ perspective: 1000 }, { rotateY: frontRotate }],
              ...theme.shadows.card,
            },
          ]}
        >
          <View style={styles.topRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
              {isTarjeta ? (
                <CreditCard size={14} color={brandColor} />
              ) : (
                <Landmark size={14} color={brandColor} />
              )}
              <Text style={[styles.brandLabel, { color: brandColor }]} numberOfLines={1}>
                {cardBrandLabel}
              </Text>
            </View>
            {isTarjeta && typeof usoPct === 'number' ? (
              <View style={[styles.usoPill, { backgroundColor: badgeBg, borderColor: badgeBorder }]}>
                <Text style={[styles.usoPillText, { color: badgeText }]}>{usoPct}% uso</Text>
              </View>
            ) : isTarjeta ? (
              <Wifi size={15} color={brandColor} style={{ transform: [{ rotate: '90deg' }] }} />
            ) : (
              <RotateCw size={13} color={subColor} />
            )}
          </View>

          <View style={styles.middleRow}>
            {isTarjeta ? (
              <View style={styles.chip}>
                <View style={styles.chipLine} />
              </View>
            ) : (
              <View
                style={[
                  styles.currencyBadge,
                  { backgroundColor: badgeBg, borderColor: badgeBorder },
                ]}
              >
                <Text style={[styles.currencyText, { color: badgeText }]}>{moneda}</Text>
              </View>
            )}
            <View style={{ alignItems: 'flex-end', flex: 1 }}>
              <Text style={[styles.amountMicroLabel, { color: subColor }]}>
                {isTarjeta ? 'CRÉDITO DISPONIBLE' : 'SALDO DISPONIBLE'}
              </Text>
              <Text style={[styles.saldoText, { color: saldoColor }]} numberOfLines={1}>
                {displayedSaldo}
              </Text>
            </View>
          </View>

          <View style={styles.bottomRow}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={[styles.cardName, { color: nameColor }]} numberOfLines={1}>
                {nombre}
              </Text>
              {displayedSubtitulo ? (
                <Text style={[styles.cardSub, { color: subColor }]} numberOfLines={1}>
                  {displayedSubtitulo}
                </Text>
              ) : null}
            </View>
            {isTarjeta && !isCabal && !isVisa && (
              <View style={styles.mcLogo}>
                <View style={[styles.mcCircle, { backgroundColor: '#EF4444', left: 0 }]} />
                <View style={[styles.mcCircle, { backgroundColor: '#F59E0B', left: 10, opacity: 0.92 }]} />
              </View>
            )}
            {isTarjeta && (isCabal || isVisa) && (
              <View style={[styles.currencyBadge, { backgroundColor: badgeBg, borderColor: badgeBorder }]}>
                <Text style={[styles.currencyText, { color: badgeText, fontSize: 10 }]}>
                  {isCabal ? 'CABAL' : 'VISA'}
                </Text>
              </View>
            )}
          </View>
        </Animated.View>

        {/* DORSO */}
        <Animated.View
          pointerEvents={flipped ? 'auto' : 'none'}
          style={[
            styles.face,
            styles.backFace,
            {
              backgroundColor: cardBg,
              borderColor: cardBorder,
              opacity: backOpacity,
              transform: [{ perspective: 1000 }, { rotateY: backRotate }],
              ...theme.shadows.card,
            },
          ]}
        >
          <View
            style={[
              styles.magStrip,
              { backgroundColor: isTarjeta ? '#0F172A' : isDark ? '#090D16' : theme.colors.primaryDeep },
            ]}
          />
          <View style={styles.sigRow}>
            <View
              style={[
                styles.sigStrip,
                { backgroundColor: isTarjeta || isDark ? '#E2E8F0' : theme.colors.surfaceSubtle },
              ]}
            >
              <Text style={styles.sigText} numberOfLines={1}>
                {nombre}
              </Text>
            </View>
            {cardPin ? (
              <Pressable
                onPress={handleTogglePin}
                style={[
                  styles.cvvBox,
                  {
                    backgroundColor: isTarjeta || isDark ? '#FFFFFF' : theme.colors.lineSubtle,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                    paddingHorizontal: 8,
                  },
                ]}
              >
                <KeyRound size={11} color="#0F172A" />
                <Text style={styles.cvvText}>
                  {verifyingPin ? '...' : showPin && !hidden ? cardPin : '••••'}
                </Text>
                {showPin && !hidden ? (
                  <EyeOff size={11} color="#0F172A" />
                ) : (
                  <Eye size={11} color="#0F172A" />
                )}
              </Pressable>
            ) : (
              <View
                style={[
                  styles.cvvBox,
                  {
                    backgroundColor: isTarjeta || isDark ? '#FFFFFF' : theme.colors.lineSubtle,
                  },
                ]}
              >
                <Text style={styles.cvvText}>{isTarjeta ? '•••' : moneda}</Text>
              </View>
            )}
          </View>
          <View style={styles.backFooter}>
            <View style={{ flex: 1, marginRight: 8 }}>
              {displayedDeudaDorso ? (
                <Text style={[styles.backDebtText, { color: '#FFFFFF' }]} numberOfLines={1}>
                  {displayedDeudaDorso}
                </Text>
              ) : null}
              <Text style={[styles.backExtra, { color: subColor }]} numberOfLines={2}>
                {extraDorso || 'Tocá para volver'}
              </Text>
            </View>
            {onPressDetail && (
              <Pressable
                onPress={onPressDetail}
                style={[
                  styles.detailBtn,
                  { backgroundColor: badgeBg, borderColor: badgeBorder, borderWidth: 1 },
                ]}
              >
                <Text style={[styles.detailBtnText, { color: badgeText }]}>Detalle</Text>
                <ArrowUpRight size={13} color={badgeText} />
              </Pressable>
            )}
          </View>
        </Animated.View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: 252,
    height: 156,
    marginRight: 12,
    marginVertical: 4,
  },
  cardContainer: {
    flex: 1,
    position: 'relative',
  },
  face: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    borderRadius: 18,
    padding: 15,
    justifyContent: 'space-between',
    backfaceVisibility: 'hidden',
    borderWidth: 1.5,
  },
  backFace: {
    paddingHorizontal: 0,
    paddingVertical: 14,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brandLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  middleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  chip: {
    width: 32,
    height: 22,
    borderRadius: 5,
    backgroundColor: '#FACC15',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  chipLine: {
    height: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  currencyBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  currencyText: {
    fontSize: 11,
    fontWeight: '800',
  },
  saldoText: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.4,
    flexShrink: 1,
  },
  amountMicroLabel: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginBottom: 1,
  },
  usoPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
  },
  usoPillText: {
    fontSize: 10,
    fontWeight: '700',
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  cardName: {
    fontSize: 13,
    fontWeight: '700',
  },
  cardSub: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  mcLogo: {
    width: 28,
    height: 18,
    position: 'relative',
  },
  mcCircle: {
    position: 'absolute',
    width: 18,
    height: 18,
    borderRadius: 9,
  },
  magStrip: {
    height: 26,
    width: '100%',
  },
  sigRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 8,
  },
  sigStrip: {
    flex: 1,
    height: 24,
    borderRadius: 4,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  sigText: {
    color: '#1E293B',
    fontSize: 10,
    fontWeight: '700',
  },
  cvvBox: {
    width: 44,
    height: 24,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cvvText: {
    color: '#0F172A',
    fontSize: 10,
    fontWeight: '800',
  },
  backFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
  },
  backDebtText: {
    fontSize: 12.5,
    fontWeight: '800',
    marginBottom: 2,
  },
  backExtra: {
    fontSize: 10.5,
    fontWeight: '600',
    lineHeight: 14,
  },
  detailBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  detailBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
});
