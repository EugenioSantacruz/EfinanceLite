import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Platform,
  LayoutChangeEvent,
  GestureResponderEvent,
} from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Rect } from 'react-native-svg';
import { Check } from 'lucide-react-native';
import { BankingText } from './BankingText';
import { useTheme } from '../../context/ThemeContext';
import {
  ACCENT_PRESET_LIST,
  isValidHexColor,
  resolveAccentTokens,
} from '../../constants/theme';

function hsvToHex(h: number, s: number, v: number): string {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0;
  let g = 0;
  let b = 0;

  if (h < 60) {
    r = c;
    g = x;
  } else if (h < 120) {
    r = x;
    g = c;
  } else if (h < 180) {
    g = c;
    b = x;
  } else if (h < 240) {
    g = x;
    b = c;
  } else if (h < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }

  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round((n + m) * 255)))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function hexToHsv(hex: string): { h: number; s: number; v: number } {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }

  const s = max === 0 ? 0 : d / max;
  const v = max;
  return { h, s, v };
}

export interface ColorMapPickerProps {
  value: string;
  onChange: (colorOrId: string) => void;
  compact?: boolean;
}

export const ColorMapPicker: React.FC<ColorMapPickerProps> = ({
  value,
  onChange,
  compact = false,
}) => {
  const { theme, mode } = useTheme();
  const resolved = resolveAccentTokens(value);
  const activeHex = mode === 'dark' ? resolved.dark : resolved.light;

  const [hsv, setHsv] = useState(() => hexToHsv(resolved.light));
  const [hexInput, setHexInput] = useState(resolved.light);
  const isDraggingRef = useRef(false);

  const [mapSize, setMapSize] = useState({ width: 260, height: compact ? 130 : 165 });
  const [hueWidth, setHueWidth] = useState(260);

  useEffect(() => {
    if (!isDraggingRef.current) {
      const nextTokens = resolveAccentTokens(value);
      setHsv(hexToHsv(nextTokens.light));
      setHexInput(nextTokens.light);
    }
  }, [value]);

  const emitHsv = (nextH: number, nextS: number, nextV: number) => {
    setHsv({ h: nextH, s: nextS, v: nextV });
    const hex = hsvToHex(nextH, nextS, nextV);
    setHexInput(hex);
    onChange(hex);
  };

  const handleMapTouch = (e: GestureResponderEvent) => {
    const { locationX, locationY } = e.nativeEvent;
    const w = Math.max(1, mapSize.width);
    const h = Math.max(1, mapSize.height);
    const s = Math.max(0, Math.min(1, locationX / w));
    const v = Math.max(0, Math.min(1, 1 - locationY / h));
    emitHsv(hsv.h, s, v);
  };

  const handleHueTouch = (e: GestureResponderEvent) => {
    const { locationX } = e.nativeEvent;
    const w = Math.max(1, hueWidth);
    const nextH = Math.max(0, Math.min(359, (locationX / w) * 360));
    emitHsv(nextH, hsv.s, hsv.v);
  };

  const hueColor = hsvToHex(hsv.h, 1, 1);
  const pointerLeft = hsv.s * mapSize.width;
  const pointerTop = (1 - hsv.v) * mapSize.height;
  const huePointerLeft = (hsv.h / 360) * hueWidth;

  return (
    <View style={styles.container}>
      {/* Mapa de color 2D (Saturación x Brillo) */}
      <View
        onLayout={(e: LayoutChangeEvent) => {
          const { width, height } = e.nativeEvent.layout;
          if (width > 0 && height > 0) setMapSize({ width, height });
        }}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={(e) => {
          isDraggingRef.current = true;
          handleMapTouch(e);
        }}
        onResponderMove={handleMapTouch}
        onResponderRelease={() => {
          isDraggingRef.current = false;
        }}
        onResponderTerminate={() => {
          isDraggingRef.current = false;
        }}
        style={[
          styles.colorMap,
          {
            height: compact ? 130 : 165,
            borderColor: theme.colors.line,
            backgroundColor: hueColor,
          },
        ]}
      >
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id="satGrad" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor="#FFFFFF" stopOpacity="1" />
                <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
              </LinearGradient>
              <LinearGradient id="valGrad" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#000000" stopOpacity="0" />
                <Stop offset="1" stopColor="#000000" stopOpacity="1" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#satGrad)" />
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#valGrad)" />
          </Svg>
        </View>

        <View
          pointerEvents="none"
          style={[
            styles.mapThumb,
            {
              left: Math.max(0, Math.min(mapSize.width, pointerLeft)) - 9,
              top: Math.max(0, Math.min(mapSize.height, pointerTop)) - 9,
              backgroundColor: activeHex,
            },
          ]}
        />
      </View>

      {/* Barra de espectro (Tono / Hue) */}
      <View
        onLayout={(e: LayoutChangeEvent) => {
          const { width } = e.nativeEvent.layout;
          if (width > 0) setHueWidth(width);
        }}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={(e) => {
          isDraggingRef.current = true;
          handleHueTouch(e);
        }}
        onResponderMove={handleHueTouch}
        onResponderRelease={() => {
          isDraggingRef.current = false;
        }}
        onResponderTerminate={() => {
          isDraggingRef.current = false;
        }}
        style={[styles.hueBar, { borderColor: theme.colors.line }]}
      >
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id="hueGrad" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor="#FF0000" />
                <Stop offset="0.17" stopColor="#FFFF00" />
                <Stop offset="0.33" stopColor="#00FF00" />
                <Stop offset="0.5" stopColor="#00FFFF" />
                <Stop offset="0.67" stopColor="#0000FF" />
                <Stop offset="0.83" stopColor="#FF00FF" />
                <Stop offset="1" stopColor="#FF0000" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#hueGrad)" />
          </Svg>
        </View>

        <View
          pointerEvents="none"
          style={[
            styles.hueThumb,
            {
              left: Math.max(0, Math.min(hueWidth, huePointerLeft)) - 8,
              backgroundColor: hueColor,
            },
          ]}
        />
      </View>

      {/* Preview + Código HEX + Selector nativo en Web */}
      <View style={styles.hexRow}>
        <View style={[styles.previewDot, { backgroundColor: activeHex, borderColor: theme.colors.line }]} />
        <TextInput
          value={hexInput}
          onChangeText={(txt) => {
            const formatted = txt.startsWith('#') ? txt.toUpperCase() : `#${txt.toUpperCase()}`;
            setHexInput(formatted.slice(0, 7));
            if (isValidHexColor(formatted)) {
              setHsv(hexToHsv(formatted));
              onChange(formatted);
            }
          }}
          placeholder="#EC4899"
          placeholderTextColor={theme.colors.inkMuted}
          maxLength={7}
          autoCapitalize="characters"
          style={[
            styles.hexInput,
            {
              color: theme.colors.ink,
              backgroundColor: theme.colors.surfaceSubtle,
              borderColor: theme.colors.line,
            },
          ]}
        />
        {Platform.OS === 'web' && (
          <View style={[styles.nativePickerWrap, { borderColor: theme.colors.line }]}>
            {React.createElement('input', {
              type: 'color',
              value: resolved.light,
              'aria-label': 'Selector de color del navegador',
              onChange: (e: any) => {
                const val = String(e?.target?.value || '').toUpperCase();
                if (isValidHexColor(val)) {
                  setHexInput(val);
                  setHsv(hexToHsv(val));
                  onChange(val);
                }
              },
              style: {
                width: 34,
                height: 34,
                padding: 0,
                border: 'none',
                backgroundColor: 'transparent',
                cursor: 'pointer',
              },
            })}
          </View>
        )}
      </View>

      {/* Atajos rápidos */}
      <View style={styles.presetsRow}>
        {ACCENT_PRESET_LIST.map((preset) => {
          const swatch = mode === 'dark' ? preset.dark : preset.light;
          const isSelected = value === preset.id;
          return (
            <TouchableOpacity
              key={preset.id}
              accessibilityLabel={`Color ${preset.label}`}
              onPress={() => onChange(preset.id)}
              style={[
                styles.presetDot,
                {
                  backgroundColor: swatch,
                  borderWidth: isSelected ? 2.5 : 0,
                  borderColor: theme.colors.ink,
                },
              ]}
            >
              {isSelected && <Check size={12} color="#FFFFFF" strokeWidth={3} />}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  colorMap: {
    width: '100%',
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    position: 'relative',
  },
  mapThumb: {
    position: 'absolute',
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 3,
  },
  hueBar: {
    width: '100%',
    height: 22,
    borderRadius: 11,
    overflow: 'hidden',
    borderWidth: 1,
    marginTop: 10,
    position: 'relative',
    justifyContent: 'center',
  },
  hueThumb: {
    position: 'absolute',
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 3,
  },
  hexRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    gap: 8,
  },
  previewDot: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
  },
  hexInput: {
    flex: 1,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    fontSize: 13,
    fontWeight: '600',
  },
  nativePickerWrap: {
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
    height: 34,
    width: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  presetDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
