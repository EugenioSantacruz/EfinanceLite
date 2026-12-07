import { Stack } from 'expo-router';

export default function ModalsLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        presentation: 'modal',
      }}
    >
      <Stack.Screen name="registrar" />
      <Stack.Screen name="transferir" />
      <Stack.Screen name="pagar-tarjeta" />
      <Stack.Screen name="ajustar-saldo" />
      <Stack.Screen name="editar-movimiento" />
      <Stack.Screen name="cotizacion" />
      <Stack.Screen name="comprobante" />
      <Stack.Screen name="accion-rapida" />
    </Stack>
  );
}
