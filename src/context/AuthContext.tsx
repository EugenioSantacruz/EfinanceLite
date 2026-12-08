import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { GOOGLE_CONFIG, STORAGE_KEYS } from '../constants/config';
import { findOrCreateUserSpreadsheet } from '../services/googleSheetsSetup';

export interface GoogleUserProfile {
  email: string;
  name: string;
  picture?: string;
}

export interface GoogleAuthSession {
  accessToken: string;
  expiresAt: number;
  user: GoogleUserProfile;
  spreadsheetId: string;
  demoMode?: boolean;
}

interface AuthContextValue {
  session: GoogleAuthSession | null;
  isLoading: boolean;
  isProvisioningSheet: boolean;
  provisioningStatus: string;
  authError: string | null;
  hasGoogleClientId: boolean;
  signInWithGoogle: () => Promise<void>;
  enterDemoMode: () => Promise<void>;
  signOut: () => Promise<void>;
  handleUnauthorized: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// Snapshot accesible desde servicios fuera de React (api.ts)
let currentAuthSession: GoogleAuthSession | null = null;
let onUnauthorizedCallback: (() => void) | null = null;

export function getActiveAuthSession(): GoogleAuthSession | null {
  return currentAuthSession;
}

export function notifyAuthUnauthorized(): void {
  if (onUnauthorizedCallback) onUnauthorizedCallback();
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (resp: { access_token?: string; expires_in?: number; error?: string }) => void;
            error_callback?: (err: { type?: string; message?: string }) => void;
          }) => {
            requestAccessToken: (opts?: { prompt?: string }) => void;
          };
          revoke?: (token: string, done: () => void) => void;
        };
      };
    };
  }
}

let gsiScriptPromise: Promise<void> | null = null;

function loadGsiScript(): Promise<void> {
  if (Platform.OS !== 'web' || typeof document === 'undefined') {
    return Promise.reject(new Error('Google OAuth web solo está disponible en el navegador.'));
  }
  if (window.google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  if (gsiScriptPromise) return gsiScriptPromise;

  gsiScriptPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gsiScriptPromise = null;
      reject(new Error('No se pudo cargar Google Identity Services.'));
    };
    document.head.appendChild(script);
  });

  return gsiScriptPromise;
}

async function fetchGoogleUserProfile(accessToken: string): Promise<GoogleUserProfile> {
  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error('No se pudo obtener tu perfil de Google.');
  }
  const data = await res.json();
  return {
    email: String(data.email || ''),
    name: String(data.name || data.email || 'Usuario'),
    picture: data.picture ? String(data.picture) : undefined,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<GoogleAuthSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isProvisioningSheet, setIsProvisioningSheet] = useState(false);
  const [provisioningStatus, setProvisioningStatus] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  const hasGoogleClientId = Boolean(GOOGLE_CONFIG.CLIENT_ID);

  const persistSession = useCallback(async (next: GoogleAuthSession | null) => {
    currentAuthSession = next;
    setSession(next);
    if (next) {
      await AsyncStorage.setItem(STORAGE_KEYS.GOOGLE_AUTH_SESSION, JSON.stringify(next));
      if (next.spreadsheetId) {
        await AsyncStorage.setItem(STORAGE_KEYS.USER_SPREADSHEET_ID, next.spreadsheetId);
      }
    } else {
      await AsyncStorage.removeItem(STORAGE_KEYS.GOOGLE_AUTH_SESSION);
    }
  }, []);

  const signOut = useCallback(async () => {
    const token = currentAuthSession?.accessToken;
    if (Platform.OS === 'web' && token && !currentAuthSession?.demoMode) {
      try {
        window.google?.accounts?.oauth2?.revoke?.(token, () => {});
      } catch {
        // Ignorar error de revocación
      }
    }
    setAuthError(null);
    await persistSession(null);
  }, [persistSession]);

  const handleUnauthorized = useCallback(async () => {
    setAuthError('Tu sesión de Google expiró. Volvé a ingresar para continuar.');
    await persistSession(null);
  }, [persistSession]);

  useEffect(() => {
    onUnauthorizedCallback = () => {
      void handleUnauthorized();
    };
    return () => {
      onUnauthorizedCallback = null;
    };
  }, [handleUnauthorized]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEYS.GOOGLE_AUTH_SESSION);
        if (raw && mounted) {
          const parsed = JSON.parse(raw) as GoogleAuthSession;
          const notExpired = parsed.demoMode || Date.now() < (parsed.expiresAt || 0) - 60_000;
          if (notExpired && parsed.spreadsheetId) {
            currentAuthSession = parsed;
            setSession(parsed);
          } else {
            await AsyncStorage.removeItem(STORAGE_KEYS.GOOGLE_AUTH_SESSION);
          }
        }
      } catch {
        // Ignorar sesión corrupta
      } finally {
        if (mounted) setIsLoading(false);
      }
    })();

    if (Platform.OS === 'web' && hasGoogleClientId) {
      loadGsiScript().catch(() => {});
    }
    return () => {
      mounted = false;
    };
  }, [hasGoogleClientId]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    if (!GOOGLE_CONFIG.CLIENT_ID) {
      setAuthError(
        'Falta configurar EXPO_PUBLIC_GOOGLE_CLIENT_ID en las variables de entorno.'
      );
      return;
    }

    try {
      if (!window.google?.accounts?.oauth2) {
        await loadGsiScript();
      }
      const oauth2 = window.google?.accounts?.oauth2;
      if (!oauth2) {
        throw new Error('Google Identity Services no está disponible.');
      }

      const tokenResp = await new Promise<{ access_token: string; expires_in: number }>(
        (resolve, reject) => {
          const client = oauth2.initTokenClient({
            client_id: GOOGLE_CONFIG.CLIENT_ID,
            scope: GOOGLE_CONFIG.SCOPES,
            callback: (resp) => {
              if (resp.error || !resp.access_token) {
                reject(new Error(resp.error || 'No se obtuvo autorización de Google.'));
                return;
              }
              resolve({
                access_token: resp.access_token,
                expires_in: Number(resp.expires_in || 3600),
              });
            },
            error_callback: (err) => {
              if (err?.type === 'popup_failed_to_open') {
                reject(
                  new Error(
                    'El navegador bloqueó la ventana de Google. Permití los popups e intentá de nuevo.'
                  )
                );
                return;
              }
              reject(new Error(err.message || 'Se canceló el inicio de sesión con Google.'));
            },
          });
          client.requestAccessToken({ prompt: 'consent' });
        }
      );

      setIsProvisioningSheet(true);
      setProvisioningStatus('Verificando tu cuenta de Google...');
      const user = await fetchGoogleUserProfile(tokenResp.access_token);

      setProvisioningStatus('Buscando o creando tu planilla en Google Drive...');
      const { spreadsheetId } = await findOrCreateUserSpreadsheet(tokenResp.access_token);

      const newSession: GoogleAuthSession = {
        accessToken: tokenResp.access_token,
        expiresAt: Date.now() + tokenResp.expires_in * 1000,
        user,
        spreadsheetId,
        demoMode: false,
      };
      await persistSession(newSession);
    } catch (err: any) {
      setAuthError(err?.message || 'Error al iniciar sesión con Google.');
    } finally {
      setIsProvisioningSheet(false);
      setProvisioningStatus('');
    }
  }, [persistSession]);

  const enterDemoMode = useCallback(async () => {
    setAuthError(null);
    const demoSession: GoogleAuthSession = {
      accessToken: 'DEMO_TOKEN',
      expiresAt: Date.now() + 1000 * 60 * 60 * 24 * 365,
      user: {
        email: 'demo@efinancelite.local',
        name: 'Modo Demo Local',
      },
      spreadsheetId: 'DEMO_LOCAL_SHEET',
      demoMode: true,
    };
    await persistSession(demoSession);
  }, [persistSession]);

  return (
    <AuthContext.Provider
      value={{
        session,
        isLoading,
        isProvisioningSheet,
        provisioningStatus,
        authError,
        hasGoogleClientId,
        signInWithGoogle,
        enterDemoMode,
        signOut,
        handleUnauthorized,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe usarse dentro de AuthProvider');
  }
  return ctx;
}
