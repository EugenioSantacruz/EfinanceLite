import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const CARD_PINS_STORAGE_KEY = '@efinance_card_pins_v1';

export type CardPinsMap = Record<string, string>;

export function useCardPins() {
  const [pinsMap, setPinsMap] = useState<CardPinsMap>({});
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(CARD_PINS_STORAGE_KEY)
      .then((raw) => {
        if (!mounted || !raw) return;
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          setPinsMap(parsed);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setIsLoaded(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const saveCardPin = useCallback(async (cuentaId: string, pin: string) => {
    const cleanPin = pin.replace(/\D/g, '').slice(0, 8);
    setPinsMap((prev) => {
      const next = { ...prev };
      if (cleanPin) {
        next[cuentaId] = cleanPin;
      } else {
        delete next[cuentaId];
      }
      AsyncStorage.setItem(CARD_PINS_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const removeCardPin = useCallback(async (cuentaId: string) => {
    setPinsMap((prev) => {
      const next = { ...prev };
      delete next[cuentaId];
      AsyncStorage.setItem(CARD_PINS_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  return {
    pinsMap,
    isLoaded,
    getCardPin: (cuentaId?: string) => (cuentaId ? pinsMap[cuentaId] || '' : ''),
    saveCardPin,
    removeCardPin,
  };
}
