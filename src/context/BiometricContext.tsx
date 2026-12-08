import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, AppState, AppStateStatus } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_CONFIG, STORAGE_KEYS } from '../constants/config';
import {
  enrollBiometrics,
  verifyBiometrics,
  disableBiometrics,
  hasEnrolledBiometricsOnDevice,
} from '../utils/biometrics';
import { useTheme } from './ThemeContext';
import { BankingText, Card } from '../components/ui';
import { ScanFace, ShieldCheck, Delete, KeyRound } from 'lucide-react-native';

interface BiometricContextType {
  biometricsEnabled: boolean;
  isLocked: boolean;
  masterPin: string;
  enableAndEnroll: () => Promise<{ success: boolean; error?: string }>;
  disableLock: () => Promise<void>;
  updateMasterPin: (currentPin: string, newPin: string) => Promise<{ success: boolean; error?: string }>;
  unlockWithFaceId: () => Promise<void>;
  lockNow: () => void;
}

const BiometricContext = createContext<BiometricContextType>({
  biometricsEnabled: false,
  isLocked: true,
  masterPin: API_CONFIG.DEFAULT_MASTER_PIN,
  enableAndEnroll: async () => ({ success: false }),
  disableLock: async () => {},
  updateMasterPin: async () => ({ success: false }),
  unlockWithFaceId: async () => {},
  lockNow: () => {},
});

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

interface LockScreenOverlayProps {
  biometricsEnabled: boolean;
  masterPin: string;
  primaryDeepColor: string;
  onUnlocked: () => void;
}

/**
 * Overlay aislado: mantiene `enteredPin` localmente para que cada dígito pulsado
 * NO provoque un re-render del árbol completo de la aplicación montada debajo.
 */
const LockScreenOverlay = React.memo<LockScreenOverlayProps>(
  ({ biometricsEnabled, masterPin, primaryDeepColor, onUnlocked }) => {
    const [enteredPin, setEnteredPin] = useState('');
    const [isAuthenticating, setIsAuthenticating] = useState(false);
    const [authError, setAuthError] = useState<string | null>(null);

    useEffect(() => {
      if (enteredPin.length === 6) {
        if (enteredPin === masterPin) {
          setAuthError(null);
          setEnteredPin('');
          onUnlocked();
        } else {
          setAuthError('PIN de 6 dígitos incorrecto. Intentá de nuevo.');
          setEnteredPin('');
        }
      }
    }, [enteredPin, masterPin, onUnlocked]);

    const handleDigitPress = useCallback((digit: string) => {
      setAuthError(null);
      setEnteredPin((prev) => (prev.length < 6 ? prev + digit : prev));
    }, []);

    const handleBackspace = useCallback(() => {
      setEnteredPin((prev) => prev.slice(0, -1));
    }, []);

    const handleFaceId = useCallback(async () => {
      setIsAuthenticating(true);
      setAuthError(null);
      const res = await verifyBiometrics();
      setIsAuthenticating(false);
      if (res.success) {
        setEnteredPin('');
        onUnlocked();
      } else {
        setAuthError(res.error || 'No se pudo validar Face ID. Ingresá tu PIN de 6 dígitos.');
      }
    }, [onUnlocked]);

    return (
      <View style={[styles.lockOverlay, { backgroundColor: primaryDeepColor }]}>
        <View style={styles.lockContent}>
          <View style={[styles.iconCircle, { backgroundColor: 'rgba(255,255,255,0.14)' }]}>
            <KeyRound size={32} color="#FFFFFF" strokeWidth={2} />
          </View>

          <BankingText
            variant="title"
            style={{ color: '#FFFFFF', textAlign: 'center', marginTop: 14 }}
          >
            Acceso Exclusivo Efinance
          </BankingText>
          <BankingText
            variant="caption"
            style={{
              color: 'rgba(255,255,255,0.78)',
              textAlign: 'center',
              marginTop: 4,
            }}
          >
            Ingresá tu PIN de 6 dígitos{biometricsEnabled ? ' o usá Face ID' : ''}
          </BankingText>

          <View style={styles.dotsRow}>
            {[0, 1, 2, 3, 4, 5].map((i) => {
              const filled = i < enteredPin.length;
              return (
                <View
                  key={i}
                  style={[
                    styles.pinDot,
                    filled ? styles.pinDotFilled : styles.pinDotEmpty,
                  ]}
                />
              );
            })}
          </View>

          {authError && (
            <Card
              variant="surface"
              style={{
                marginBottom: 14,
                backgroundColor: 'rgba(239, 68, 68, 0.22)',
                borderColor: 'rgba(239, 68, 68, 0.5)',
                borderWidth: 1,
                paddingVertical: 8,
                paddingHorizontal: 12,
                width: '100%',
                maxWidth: 320,
              }}
            >
              <BankingText
                variant="captionMedium"
                style={{ color: '#FFFFFF', textAlign: 'center' }}
              >
                {authError}
              </BankingText>
            </Card>
          )}

          <View style={styles.keypadGrid}>
            {DIGITS.map((d) => (
              <TouchableOpacity
                key={d}
                activeOpacity={0.7}
                onPress={() => handleDigitPress(d)}
                style={styles.keyButton}
              >
                <BankingText variant="amountCard" style={{ color: '#FFFFFF' }}>
                  {d}
                </BankingText>
              </TouchableOpacity>
            ))}

            <TouchableOpacity
              activeOpacity={0.75}
              onPress={handleFaceId}
              disabled={isAuthenticating}
              style={[
                styles.keyButton,
                biometricsEnabled && {
                  backgroundColor: 'rgba(16, 185, 129, 0.25)',
                  borderColor: 'rgba(16, 185, 129, 0.5)',
                },
              ]}
            >
              <ScanFace size={26} color="#FFFFFF" />
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => handleDigitPress('0')}
              style={styles.keyButton}
            >
              <BankingText variant="amountCard" style={{ color: '#FFFFFF' }}>
                0
              </BankingText>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={handleBackspace}
              style={styles.keyButton}
            >
              <Delete size={24} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          {biometricsEnabled && (
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleFaceId}
              disabled={isAuthenticating}
              style={styles.faceIdPrimaryBtn}
            >
              <ScanFace size={19} color={primaryDeepColor} style={{ marginRight: 8 }} />
              <BankingText variant="bodySemibold" style={{ color: primaryDeepColor }}>
                {isAuthenticating ? 'Verificando Face ID...' : 'Desbloquear con Face ID'}
              </BankingText>
            </TouchableOpacity>
          )}

          <View style={styles.securityFooter}>
            <ShieldCheck size={14} color="rgba(255,255,255,0.65)" style={{ marginRight: 6 }} />
            <BankingText variant="caption" style={{ color: 'rgba(255,255,255,0.65)', textAlign: 'center' }}>
              Protegido con PIN Maestro & Face ID
            </BankingText>
          </View>
        </View>
      </View>
    );
  }
);

export const BiometricProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { theme } = useTheme();
  const [biometricsEnabled, setBiometricsEnabled] = useState(false);
  const [isLocked, setIsLocked] = useState(true);
  const [isInitializing, setIsInitializing] = useState(true);
  const [masterPin, setMasterPin] = useState(API_CONFIG.DEFAULT_MASTER_PIN);

  useEffect(() => {
    Promise.all([
      hasEnrolledBiometricsOnDevice(),
      AsyncStorage.getItem(STORAGE_KEYS.CUSTOM_MASTER_PIN),
    ])
      .then(([hasBio, customPin]) => {
        setBiometricsEnabled(hasBio);
        if (customPin && /^\d{6}$/.test(customPin)) {
          setMasterPin(customPin);
        }
      })
      .finally(() => {
        setIsInitializing(false);
      });
  }, []);

  useEffect(() => {
    const handleAppStateChange = (nextState: AppStateStatus) => {
      if (nextState === 'background') {
        setIsLocked(true);
      }
    };
    const sub = AppState.addEventListener('change', handleAppStateChange);
    return () => sub.remove();
  }, []);

  const handleUnlocked = useCallback(() => {
    setIsLocked(false);
  }, []);

  const unlockWithFaceId = useCallback(async () => {
    const res = await verifyBiometrics();
    if (res.success) {
      setIsLocked(false);
    }
  }, []);

  const enableAndEnroll = useCallback(async () => {
    const res = await enrollBiometrics();
    if (res.success) {
      setBiometricsEnabled(true);
    }
    return res;
  }, []);

  const disableLock = useCallback(async () => {
    await disableBiometrics();
    setBiometricsEnabled(false);
  }, []);

  const updateMasterPin = useCallback(
    async (currentPin: string, newPin: string) => {
      if (currentPin !== masterPin) {
        return { success: false, error: 'El PIN actual ingresado no es correcto.' };
      }
      if (!/^\d{6}$/.test(newPin)) {
        return { success: false, error: 'El nuevo PIN debe tener exactamente 6 dígitos numéricos.' };
      }
      await AsyncStorage.setItem(STORAGE_KEYS.CUSTOM_MASTER_PIN, newPin);
      setMasterPin(newPin);
      return { success: true };
    },
    [masterPin]
  );

  const lockNow = useCallback(() => {
    setIsLocked(true);
  }, []);

  const contextValue = useMemo(
    () => ({
      biometricsEnabled,
      isLocked,
      masterPin,
      enableAndEnroll,
      disableLock,
      updateMasterPin,
      unlockWithFaceId,
      lockNow,
    }),
    [
      biometricsEnabled,
      isLocked,
      masterPin,
      enableAndEnroll,
      disableLock,
      updateMasterPin,
      unlockWithFaceId,
      lockNow,
    ]
  );

  return (
    <BiometricContext.Provider value={contextValue}>
      {children}

      {isLocked &&
        (isInitializing ? (
          <View style={[styles.lockOverlay, { backgroundColor: theme.colors.primaryDeep }]} />
        ) : (
          <LockScreenOverlay
            biometricsEnabled={biometricsEnabled}
            masterPin={masterPin}
            primaryDeepColor={theme.colors.primaryDeep}
            onUnlocked={handleUnlocked}
          />
        ))}
    </BiometricContext.Provider>
  );
};

export const useBiometrics = () => useContext(BiometricContext);

const styles = StyleSheet.create({
  lockOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 9999,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  lockContent: {
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 14,
    marginVertical: 20,
  },
  pinDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  pinDotEmpty: {
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.45)',
    backgroundColor: 'transparent',
  },
  pinDotFilled: {
    backgroundColor: '#FFFFFF',
  },
  keypadGrid: {
    width: '100%',
    maxWidth: 280,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
    marginBottom: 18,
  },
  keyButton: {
    width: 78,
    height: 62,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  faceIdPrimaryBtn: {
    width: '100%',
    maxWidth: 280,
    height: 50,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  securityFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 20,
  },
});
