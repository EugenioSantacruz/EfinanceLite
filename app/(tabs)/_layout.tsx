import { Tabs, useRouter } from 'expo-router';
import {
  LayoutGrid,
  History,
  PieChart,
  SlidersHorizontal,
  Plus,
} from 'lucide-react-native';
import { useTheme } from '../../src/context/ThemeContext';
import { useResponsive } from '../../src/hooks/useResponsive';
import { Platform, TouchableOpacity, StyleSheet, View } from 'react-native';

export default function TabsLayout() {
  const { theme } = useTheme();
  const router = useRouter();
  const { tabBarMaxWidth } = useResponsive();

  const isLightPrimaryText = theme.colors.primaryText === '#FFFFFF';

  const renderTabIcon = (
    IconComponent: any,
    color: any,
    size: number,
    focused: boolean
  ) => (
    <View
      style={[
        styles.iconPill,
        focused && {
          backgroundColor: isLightPrimaryText
            ? 'rgba(255, 255, 255, 0.22)'
            : 'rgba(15, 23, 42, 0.12)',
        },
      ]}
    >
      <IconComponent
        size={size - 3}
        color={color}
        strokeWidth={focused ? 2.5 : 2.1}
      />
    </View>
  );

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.primaryText,
        tabBarInactiveTintColor: isLightPrimaryText
          ? 'rgba(255, 255, 255, 0.68)'
          : 'rgba(15, 23, 42, 0.6)',
        tabBarActiveBackgroundColor: 'transparent',
        tabBarLabelPosition: 'below-icon',
        tabBarItemStyle: {
          flex: 1,
          borderRadius: 999,
          marginHorizontal: 1,
          paddingVertical: 4,
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
        },
        tabBarStyle: {
          position: 'absolute',
          bottom: Platform.OS === 'ios' ? 20 : 12,
          left: 14,
          right: 14,
          maxWidth: tabBarMaxWidth,
          alignSelf: 'center',
          backgroundColor: theme.colors.primaryGlass,
          borderTopWidth: 1,
          borderWidth: 1,
          borderColor: 'rgba(255, 255, 255, 0.28)',
          borderRadius: 999,
          height: 64,
          paddingHorizontal: 10,
          paddingVertical: 5,
          elevation: 10,
          shadowColor: '#000',
          shadowOpacity: 0.16,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 8 },
          ...(Platform.OS === 'web'
            ? ({
                backdropFilter: 'blur(16px) saturate(180%)',
                marginLeft: 'auto',
                marginRight: 'auto',
                width: 'calc(100% - 28px)',
              } as any)
            : {}),
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '700',
          marginTop: 1,
          marginLeft: 0,
          textAlign: 'center',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Inicio',
          tabBarIcon: ({ color, size, focused }) =>
            renderTabIcon(LayoutGrid, color, size, focused),
        }}
      />

      <Tabs.Screen
        name="historial"
        options={{
          title: 'Historial',
          tabBarIcon: ({ color, size, focused }) =>
            renderTabIcon(History, color, size, focused),
        }}
      />

      {/* Botón Central Flotante (+) con Alto Contraste Blanco & Azul Cobalto */}
      <Tabs.Screen
        name="registrar-tab"
        options={{
          title: '',
          tabBarButton: () => (
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => router.push('/(modals)/registrar')}
              style={[
                styles.floatingPlusBtn,
                {
                  backgroundColor: '#FFFFFF',
                  borderColor: theme.colors.primaryDeep,
                  ...theme.shadows.floating,
                },
              ]}
              accessibilityLabel="Registrar movimiento rápido"
            >
              <Plus size={27} color={theme.colors.primaryDeep} strokeWidth={3} />
            </TouchableOpacity>
          ),
        }}
      />

      <Tabs.Screen
        name="resumen"
        options={{
          title: 'Resumen',
          tabBarIcon: ({ color, size, focused }) =>
            renderTabIcon(PieChart, color, size, focused),
        }}
      />

      <Tabs.Screen
        name="ajustes"
        options={{
          title: 'Ajustes',
          tabBarIcon: ({ color, size, focused }) =>
            renderTabIcon(SlidersHorizontal, color, size, focused),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatingPlusBtn: {
    top: -14,
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 4,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.65)',
  },
});
