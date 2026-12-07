import { Stack } from 'expo-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '../src/context/ThemeContext';
import { PrivacyProvider } from '../src/context/PrivacyContext';
import { BiometricProvider } from '../src/context/BiometricContext';
import { AuthProvider } from '../src/context/AuthContext';
import { AuthGate } from '../src/components/AuthGate';
import { setupQueryPersistence } from '../src/services/queryPersistence';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 3,
      gcTime: 1000 * 60 * 60 * 24,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

setupQueryPersistence(queryClient);

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <PrivacyProvider>
          <BiometricProvider>
            <AuthProvider>
              <AuthGate>
                <Stack screenOptions={{ headerShown: false }}>
                  <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                  <Stack.Screen
                    name="(modals)"
                    options={{
                      presentation: 'modal',
                      headerShown: false,
                    }}
                  />
                  <Stack.Screen name="cuenta/[id]" options={{ headerShown: false }} />
                  <Stack.Screen name="prestamo/[id]" options={{ headerShown: false }} />
                  <Stack.Screen name="presupuesto/[macro]" options={{ headerShown: false }} />
                  <Stack.Screen name="desglose/[metrica]" options={{ headerShown: false }} />
                  <Stack.Screen name="v2/dashboard" options={{ headerShown: false }} />
                  <Stack.Screen name="v2/presupuesto" options={{ headerShown: false }} />
                  <Stack.Screen name="v2/simulador" options={{ headerShown: false }} />
                </Stack>
              </AuthGate>
            </AuthProvider>
          </BiometricProvider>
        </PrivacyProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
