export type ThemeMode = 'light' | 'dark';

export const palette = {
  // Nordic Cobalt — Light Canvas & Surface
  canvasLight: '#F8FAFC',
  surfaceLight: '#FFFFFF',
  surfaceSubtleLight: '#EFF6FF', // Ice Cobalt para cajas de íconos y chips suaves
  lineLight: '#E2E8F0',
  lineSubtleLight: '#EEF2FF',

  // Nordic Cobalt — Dark Canvas & Surface
  canvasDark: '#0B0F17',
  surfaceDark: '#131B2E',
  surfaceSubtleDark: '#1E293B',
  lineDark: '#1E293B',
  lineSubtleDark: '#182234',

  // Ink Typography
  inkLight: '#0F172A',
  inkSoftLight: '#334155',
  inkMutedLight: '#94A3B8',

  inkDark: '#F8FAFC',
  inkSoftDark: '#CBD5E1',
  inkMutedDark: '#64748B',

  // Brand / Nordic Cobalt Electric
  cobaltLight: '#2563EB',
  cobaltDeepLight: '#1E40AF',
  cobaltDark: '#3B82F6',
  cobaltDeepDark: '#1D4ED8',

  // Semantic Status
  emerald: '#10B981',
  emeraldSoftLight: '#D1FAE5',
  emeraldSoftDark: '#064E3B',

  danger: '#EF4444',
  dangerSoftLight: '#FEE2E2',
  dangerSoftDark: '#7F1D1D',

  warning: '#F59E0B',
  warningSoftLight: '#FEF3C7',
  warningSoftDark: '#78350F',
};

export const createTheme = (mode: ThemeMode = 'light') => {
  const isDark = mode === 'dark';

  return {
    isDark,
    colors: {
      canvas: isDark ? palette.canvasDark : palette.canvasLight,
      surface: isDark ? palette.surfaceDark : palette.surfaceLight,
      surfaceSubtle: isDark ? palette.surfaceSubtleDark : palette.surfaceSubtleLight,
      line: isDark ? palette.lineDark : palette.lineLight,
      lineSubtle: isDark ? palette.lineSubtleDark : palette.lineSubtleLight,

      ink: isDark ? palette.inkDark : palette.inkLight,
      inkSoft: isDark ? palette.inkSoftDark : palette.inkSoftLight,
      inkMuted: isDark ? palette.inkMutedDark : palette.inkMutedLight,

      primary: isDark ? palette.cobaltDark : palette.cobaltLight,
      primaryDeep: isDark ? palette.cobaltDeepDark : palette.cobaltDeepLight,
      primaryText: '#FFFFFF',

      navy: isDark ? palette.cobaltDark : palette.cobaltLight,
      emerald: palette.emerald,
      emeraldSoft: isDark ? palette.emeraldSoftDark : palette.emeraldSoftLight,

      danger: palette.danger,
      dangerSoft: isDark ? palette.dangerSoftDark : palette.dangerSoftLight,

      warning: palette.warning,
      warningSoft: isDark ? palette.warningSoftDark : palette.warningSoftLight,
    },
    radii: {
      control: 14,
      card: 20,
      pill: 9999,
    },
    spacing: {
      micro: 4,
      inner: 8,
      block: 16,
      screenMargin: 20,
      gutter: 24,
      section: 32,
    },
    typography: {
      amountHero: {
        fontSize: 38,
        fontWeight: '800' as const,
        letterSpacing: -1,
      },
      amountCard: {
        fontSize: 24,
        fontWeight: '700' as const,
        letterSpacing: -0.5,
      },
      amountKPI: {
        fontSize: 20,
        fontWeight: '800' as const,
        letterSpacing: -0.5,
      },
      amountList: {
        fontSize: 16,
        fontWeight: '700' as const,
        letterSpacing: -0.3,
      },
      title: {
        fontSize: 18,
        fontWeight: '700' as const,
        letterSpacing: -0.3,
      },
      body: {
        fontSize: 15,
        fontWeight: '400' as const,
        letterSpacing: 0,
      },
      bodyMedium: {
        fontSize: 15,
        fontWeight: '500' as const,
        letterSpacing: 0,
      },
      bodySemibold: {
        fontSize: 15,
        fontWeight: '600' as const,
        letterSpacing: 0,
      },
      caption: {
        fontSize: 12.5,
        fontWeight: '400' as const,
        letterSpacing: 0,
      },
      captionMedium: {
        fontSize: 12.5,
        fontWeight: '600' as const,
        letterSpacing: 0,
      },
      label: {
        fontSize: 11,
        fontWeight: '700' as const,
        letterSpacing: 0.8,
        textTransform: 'uppercase' as const,
      },
    },
    shadows: {
      card: isDark
        ? {
            shadowColor: '#000000',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.3,
            shadowRadius: 10,
            elevation: 2,
          }
        : {
            shadowColor: '#2563EB',
            shadowOffset: { width: 0, height: 6 },
            shadowOpacity: 0.07,
            shadowRadius: 20,
            elevation: 2,
          },
      floating: isDark
        ? {
            shadowColor: '#000000',
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: 0.5,
            shadowRadius: 16,
            elevation: 6,
          }
        : {
            shadowColor: '#2563EB',
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: 0.25,
            shadowRadius: 18,
            elevation: 5,
          },
    },
  };
};

export type Theme = ReturnType<typeof createTheme>;
