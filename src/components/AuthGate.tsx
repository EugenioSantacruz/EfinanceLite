import React from 'react';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import { ShieldCheck, FileSpreadsheet, LogIn, Sparkles } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { BankingText, Card, IconBadge, SecureButton } from './ui';

export function AuthGate({ children }: { children: React.ReactNode }) {
  const {
    session,
    isLoading,
    isProvisioningSheet,
    provisioningStatus,
    authError,
    hasGoogleClientId,
    signInWithGoogle,
    enterDemoMode,
  } = useAuth();
  const { theme } = useTheme();

  if (isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: theme.colors.canvas }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <BankingText variant="caption" tone="soft" style={{ marginTop: 12 }}>
          Cargando EfinanceLite...
        </BankingText>
      </View>
    );
  }

  if (session) {
    return <>{children}</>;
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.canvas }]}>
      <View style={styles.content}>
        <View style={styles.header}>
          <IconBadge
            icon={FileSpreadsheet}
            tone="cobalt"
            boxSize={56}
            size={28}
            style={{ marginBottom: 16 }}
          />
          <BankingText variant="title" tone="ink" style={{ textAlign: 'center', fontSize: 28 }}>
            EfinanceLite
          </BankingText>
          <BankingText
            variant="body"
            tone="soft"
            style={{ textAlign: 'center', marginTop: 8, maxWidth: 360 }}
          >
            Controlá tus cuentas, tarjetas, presupuestos y gastos en tu propia hoja de Google Sheets.
          </BankingText>
        </View>

        <Card variant="surface" style={styles.card}>
          <View style={styles.featureRow}>
            <IconBadge icon={ShieldCheck} tone="emerald" boxSize={36} size={18} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <BankingText variant="bodySemibold" tone="ink">
                100% Privado en tu Drive
              </BankingText>
              <BankingText variant="caption" tone="soft">
                Al ingresar, se crea una planilla nueva solo en tu cuenta de Google. Nadie más tiene acceso a tus datos.
              </BankingText>
            </View>
          </View>

          <View style={[styles.featureRow, { marginTop: 14, marginBottom: 18 }]}>
            <IconBadge icon={Sparkles} tone="cobalt" boxSize={36} size={18} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <BankingText variant="bodySemibold" tone="ink">
                Listo para usar al instante
              </BankingText>
              <BankingText variant="caption" tone="soft">
                Si es tu primera vez, creamos las pestañas y categorías iniciales automáticamente.
              </BankingText>
            </View>
          </View>

          {authError && (
            <View
              style={[
                styles.errorBox,
                {
                  backgroundColor: theme.colors.dangerSoft || 'rgba(239,68,68,0.12)',
                  borderColor: theme.colors.danger,
                },
              ]}
            >
              <BankingText variant="caption" tone="danger">
                {authError}
              </BankingText>
            </View>
          )}

          {isProvisioningSheet ? (
            <View style={styles.provisioningBox}>
              <ActivityIndicator size="small" color={theme.colors.primary} />
              <BankingText variant="captionMedium" tone="cobalt" style={{ marginLeft: 10 }}>
                {provisioningStatus || 'Preparando tu planilla en Google Drive...'}
              </BankingText>
            </View>
          ) : (
            <>
              <SecureButton
                title="Ingresar con Google"
                onPress={signInWithGoogle}
                variant="primary"
                disabled={!hasGoogleClientId}
                icon={<LogIn size={18} color="#FFFFFF" />}
              />

              {!hasGoogleClientId && (
                <BankingText
                  variant="caption"
                  tone="soft"
                  style={{ textAlign: 'center', marginTop: 10 }}
                >
                  Configurá EXPO_PUBLIC_GOOGLE_CLIENT_ID en .env para habilitar el login con Google.
                </BankingText>
              )}

              <SecureButton
                title="Probar en modo Demo local"
                onPress={enterDemoMode}
                variant="secondary"
                style={{ marginTop: 10 }}
              />
            </>
          )}
        </Card>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  content: {
    width: '100%',
    maxWidth: 440,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  card: {
    padding: 20,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  errorBox: {
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 14,
  },
  provisioningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
  },
});
