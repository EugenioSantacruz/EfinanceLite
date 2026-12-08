export type ThemeMode = 'light' | 'dark';

export type AccentColorId =
  | 'cobalt'
  | 'pink'
  | 'lavender'
  | 'mint'
  | 'coral'
  | 'emerald'
  | 'amber'
  | 'slate';

export interface AccentPreset {
  id: AccentColorId;
  label: string;
  light: string;
  deepLight: string;
  dark: string;
  deepDark: string;
  subtleLight: string;
  lineSubtleLight: string;
}

export const ACCENT_PRESETS: Record<AccentColorId, AccentPreset> = {
  cobalt: {
    id: 'cobalt',
    label: 'Cobalto',
    light: '#2563EB',
    deepLight: '#1E40AF',
    dark: '#3B82F6',
    deepDark: '#1D4ED8',
    subtleLight: '#EFF6FF',
    lineSubtleLight: '#EEF2FF',
  },
  pink: {
    id: 'pink',
    label: 'Rosa Chic',
    light: '#EC4899',
    deepLight: '#BE185D',
    dark: '#F472B6',
    deepDark: '#DB2777',
    subtleLight: '#FDF2F8',
    lineSubtleLight: '#FCE7F3',
  },
  lavender: {
    id: 'lavender',
    label: 'Lavanda',
    light: '#9333EA',
    deepLight: '#6B21A8',
    dark: '#A855F7',
    deepDark: '#7E22CE',
    subtleLight: '#FAF5FF',
    lineSubtleLight: '#F3E8FF',
  },
  mint: {
    id: 'mint',
    label: 'Menta',
    light: '#0D9488',
    deepLight: '#115E59',
    dark: '#14B8A6',
    deepDark: '#0F766E',
    subtleLight: '#F0FDFA',
    lineSubtleLight: '#CCFBF1',
  },
  coral: {
    id: 'coral',
    label: 'Coral',
    light: '#E11D48',
    deepLight: '#9F1239',
    dark: '#FB7185',
    deepDark: '#E11D48',
    subtleLight: '#FFF1F2',
    lineSubtleLight: '#FFE4E6',
  },
  emerald: {
    id: 'emerald',
    label: 'Esmeralda',
    light: '#059669',
    deepLight: '#047857',
    dark: '#10B981',
    deepDark: '#059669',
    subtleLight: '#ECFDF5',
    lineSubtleLight: '#D1FAE5',
  },
  amber: {
    id: 'amber',
    label: 'Ámbar',
    light: '#D97706',
    deepLight: '#B45309',
    dark: '#F59E0B',
    deepDark: '#D97706',
    subtleLight: '#FFFBEB',
    lineSubtleLight: '#FEF3C7',
  },
  slate: {
    id: 'slate',
    label: 'Grafito',
    light: '#334155',
    deepLight: '#0F172A',
    dark: '#64748B',
    deepDark: '#475569',
    subtleLight: '#F1F5F9',
    lineSubtleLight: '#E2E8F0',
  },
};

export const ACCENT_PRESET_LIST: AccentPreset[] = Object.values(ACCENT_PRESETS);

export function isValidHexColor(value: string): boolean {
  return /^#[0-9A-Fa-f]{6}$/.test(value.trim());
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function mixHex(hex1: string, hex2: string, weight2: number): string {
  const c1 = hexToRgb(hex1);
  const c2 = hexToRgb(hex2);
  const w1 = 1 - weight2;
  return rgbToHex(c1.r * w1 + c2.r * weight2, c1.g * w1 + c2.g * weight2, c1.b * w1 + c2.b * weight2);
}

function hexToRgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function getContrastTextColor(hex: string): string {
  const { r, g, b } = hexToRgb(hex);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.65 ? '#0F172A' : '#FFFFFF';
}

export function resolveAccentTokens(accentValue: string = 'cobalt'): {
  id: string;
  label: string;
  light: string;
  deepLight: string;
  dark: string;
  deepDark: string;
  subtleLight: string;
  lineSubtleLight: string;
} {
  if (accentValue in ACCENT_PRESETS) {
    return ACCENT_PRESETS[accentValue as AccentColorId];
  }
  if (isValidHexColor(accentValue)) {
    const hex = accentValue.trim().toUpperCase();
    return {
      id: hex,
      label: hex,
      light: hex,
      deepLight: mixHex(hex, '#000000', 0.25),
      dark: mixHex(hex, '#FFFFFF', 0.18),
      deepDark: hex,
      subtleLight: mixHex(hex, '#FFFFFF', 0.9),
      lineSubtleLight: mixHex(hex, '#FFFFFF', 0.82),
    };
  }
  return ACCENT_PRESETS.cobalt;
}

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

export interface CustomThemeColors {
  primary?: string;
  canvas?: string;
  surface?: string;
  secondary?: string;
}

function isLightColor(hex: string): boolean {
  const { r, g, b } = hexToRgb(hex);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.55;
}

export const createTheme = (
  mode: ThemeMode = 'light',
  accentValue: string = 'cobalt',
  customColors?: CustomThemeColors
) => {
  const isDark = mode === 'dark';
  const accent = resolveAccentTokens(customColors?.primary || accentValue);
  const primary = isDark ? accent.dark : accent.light;

  const canvas =
    customColors?.canvas && isValidHexColor(customColors.canvas)
      ? customColors.canvas.toUpperCase()
      : isDark
      ? palette.canvasDark
      : palette.canvasLight;

  const surface =
    customColors?.surface && isValidHexColor(customColors.surface)
      ? customColors.surface.toUpperCase()
      : isDark
      ? palette.surfaceDark
      : palette.surfaceLight;

  const surfaceIsLight = isLightColor(surface);
  const secondary =
    customColors?.secondary && isValidHexColor(customColors.secondary)
      ? customColors.secondary.toUpperCase()
      : palette.emerald;

  return {
    isDark,
    accentId: accent.id,
    colors: {
      canvas,
      surface,
      surfaceSubtle: isDark ? palette.surfaceSubtleDark : accent.subtleLight,
      line: surfaceIsLight ? palette.lineLight : palette.lineDark,
      lineSubtle: isDark ? palette.lineSubtleDark : accent.lineSubtleLight,

      ink: surfaceIsLight ? palette.inkLight : palette.inkDark,
      inkSoft: surfaceIsLight ? palette.inkSoftLight : palette.inkSoftDark,
      inkMuted: surfaceIsLight ? palette.inkMutedLight : palette.inkMutedDark,

      primary,
      primaryDeep: isDark ? accent.deepDark : accent.deepLight,
      primaryGlass: hexToRgba(primary, 0.9),
      primaryText: getContrastTextColor(primary),

      navy: primary,
      emerald: secondary,
      emeraldSoft: isDark ? mixHex(secondary, '#000000', 0.72) : mixHex(secondary, '#FFFFFF', 0.85),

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
