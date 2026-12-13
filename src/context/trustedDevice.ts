// Whether this device is trusted, as the provider in TrustedDeviceContext.tsx
// probes it. Split out so that file exports a component alone.
import { createContext, useContext } from 'react';

interface TrustedDeviceContextType {
  trusted: boolean;
  loading: boolean;
}

export const TrustedDeviceContext = createContext<TrustedDeviceContextType | undefined>(undefined);

export const useTrustedDevice = () => {
  const context = useContext(TrustedDeviceContext);
  if (!context) {
    throw new Error('useTrustedDevice must be used within TrustedDeviceProvider');
  }
  return context;
};
