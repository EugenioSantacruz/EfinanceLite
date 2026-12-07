import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../constants/config';

interface PrivacyContextType {
  hidden: boolean;
  togglePrivacy: () => void;
  setHidden: (val: boolean) => void;
}

const PrivacyContext = createContext<PrivacyContextType>({
  hidden: false,
  togglePrivacy: () => {},
  setHidden: () => {},
});

export const PrivacyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [hidden, setHiddenState] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEYS.PRIVACY_MODE)
      .then((val) => {
        if (val !== null) {
          setHiddenState(val === 'true');
        }
      })
      .catch(() => {});
  }, []);

  const setHidden = useCallback((val: boolean) => {
    setHiddenState(val);
    AsyncStorage.setItem(STORAGE_KEYS.PRIVACY_MODE, String(val)).catch(() => {});
  }, []);

  const togglePrivacy = useCallback(() => {
    setHiddenState((prev) => {
      const next = !prev;
      AsyncStorage.setItem(STORAGE_KEYS.PRIVACY_MODE, String(next)).catch(() => {});
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ hidden, togglePrivacy, setHidden }),
    [hidden, togglePrivacy, setHidden]
  );

  return <PrivacyContext.Provider value={value}>{children}</PrivacyContext.Provider>;
};

export const usePrivacy = () => useContext(PrivacyContext);
