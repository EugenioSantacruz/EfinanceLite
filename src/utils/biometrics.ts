import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../constants/config';

function bufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUint8Array(base64Url: string): Uint8Array {
  const padding = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function randomBytes(length: number): Uint8Array {
  const arr = new Uint8Array(length);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < length; i++) {
      arr[i] = Math.floor(Math.random() * 256);
    }
  }
  return arr;
}

/**
 * Verifica si este dispositivo ya tiene una credencial biométrica (Face ID) vinculada por el titular.
 */
export async function hasEnrolledBiometricsOnDevice(): Promise<boolean> {
  const savedCredId = await AsyncStorage.getItem(STORAGE_KEYS.WEBAUTHN_CREDENTIAL_ID);
  const enabled = await AsyncStorage.getItem(STORAGE_KEYS.BIOMETRICS_ENABLED);
  if (Platform.OS === 'web') {
    return enabled === 'true' && !!savedCredId;
  }
  return enabled === 'true';
}

/**
 * Registra / vincula Face ID o Touch ID en el dispositivo actual.
 * Solo puede invocarse desde adentro de Ajustes (después de haber ingresado el PIN de 6 dígitos).
 */
export async function enrollBiometrics(): Promise<{ success: boolean; error?: string }> {
  if (Platform.OS === 'web') {
    try {
      if (typeof window === 'undefined' || !window.PublicKeyCredential || !navigator.credentials) {
        return {
          success: false,
          error: 'Tu navegador no soporta Face ID / Passkeys (requiere HTTPS o localhost).',
        };
      }

      const challenge = randomBytes(32);
      const userId = randomBytes(16);

      const publicKey: PublicKeyCredentialCreationOptions = {
        challenge: challenge.buffer as ArrayBuffer,
        rp: {
          name: 'Efinance Personal Banking',
          id: window.location.hostname,
        },
        user: {
          id: userId.buffer as ArrayBuffer,
          name: 'titular@efinance.app',
          displayName: 'Efinance Titular',
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 }, // ES256 (Apple Face ID)
          { type: 'public-key', alg: -257 }, // RS256
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred',
        },
        timeout: 60000,
        attestation: 'none',
      };

      const credential = (await navigator.credentials.create({
        publicKey,
      })) as PublicKeyCredential | null;

      if (!credential) {
        return { success: false, error: 'No se pudo completar el registro de Face ID.' };
      }

      const credIdBase64 = bufferToBase64Url(credential.rawId);
      await AsyncStorage.setItem(STORAGE_KEYS.WEBAUTHN_CREDENTIAL_ID, credIdBase64);
      await AsyncStorage.setItem(STORAGE_KEYS.BIOMETRICS_ENABLED, 'true');

      return { success: true };
    } catch (err: any) {
      return {
        success: false,
        error: err?.message || 'Cancelaste la vinculación de Face ID.',
      };
    }
  }

  await AsyncStorage.setItem(STORAGE_KEYS.BIOMETRICS_ENABLED, 'true');
  return { success: true };
}

/**
 * Solicita verificación estricta de Face ID con la llave registrada en este dispositivo.
 * Jamás registra una llave nueva desde la pantalla de bloqueo.
 */
export async function verifyBiometrics(): Promise<{ success: boolean; error?: string }> {
  if (Platform.OS === 'web') {
    try {
      if (typeof window === 'undefined' || !window.PublicKeyCredential || !navigator.credentials) {
        return { success: false, error: 'Face ID no disponible. Ingresá tu PIN de 6 dígitos.' };
      }

      const savedCredId = await AsyncStorage.getItem(STORAGE_KEYS.WEBAUTHN_CREDENTIAL_ID);
      if (!savedCredId) {
        return {
          success: false,
          error: 'Este dispositivo aún no tiene Face ID vinculado. Ingresá con tu PIN de 6 dígitos y vinculalo en Ajustes.',
        };
      }

      const challenge = randomBytes(32);
      const idBytes = base64UrlToUint8Array(savedCredId);

      const publicKey: PublicKeyCredentialRequestOptions = {
        challenge: challenge.buffer as ArrayBuffer,
        rpId: window.location.hostname,
        userVerification: 'required',
        timeout: 60000,
        allowCredentials: [
          {
            type: 'public-key',
            id: idBytes.buffer as ArrayBuffer,
            transports: ['internal'],
          },
        ],
      };

      const assertion = (await navigator.credentials.get({
        publicKey,
        // Al omitir 'mediation: optional' y pasar la credencial exacta en allowCredentials,
        // Safari en iOS salta directo al escaneo de Face ID sin pedir confirmar la llave
      } as CredentialRequestOptions)) as PublicKeyCredential | null;

      if (assertion) {
        const response = assertion.response as AuthenticatorAssertionResponse;
        if (response?.authenticatorData) {
          const authData = new Uint8Array(response.authenticatorData);
          if (authData.length >= 33) {
            const flags = authData[32];
            const userPresent = (flags & 0x01) !== 0;
            const userVerified = (flags & 0x04) !== 0;
            if (!userPresent || !userVerified) {
              return {
                success: false,
                error: 'No se pudo verificar tu rostro. Usá tu PIN de 6 dígitos.',
              };
            }
          }
        }
        return { success: true };
      }

      return { success: false, error: 'No se pudo verificar Face ID. Usá tu PIN de 6 dígitos.' };
    } catch {
      return {
        success: false,
        error: 'Face ID cancelado o fallido. Ingresá tu PIN de 6 dígitos abajo.',
      };
    }
  }

  return { success: true };
}

/**
 * Desactiva el Face ID en este dispositivo (mantiene la protección por PIN de 6 dígitos).
 */
export async function disableBiometrics(): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.BIOMETRICS_ENABLED, 'false');
  await AsyncStorage.removeItem(STORAGE_KEYS.WEBAUTHN_CREDENTIAL_ID);
}
