import React, { useEffect } from 'react';
import { Platform, View, ActivityIndicator, StyleSheet } from 'react-native';
import { useTheme } from '../../context/ThemeContext';

const EFINANCE_LOADER_CSS = `
.efinance-loader {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.efinance-loader .loader-wave {
  animation: efinanceFillEmptyLoop 2.4s cubic-bezier(0.65, 0, 0.35, 1) infinite;
}

@keyframes efinanceFillEmptyLoop {
  0% {
    transform: translateY(165px);
  }
  45%, 55% {
    transform: translateY(0px);
  }
  100% {
    transform: translateY(-165px);
  }
}

.efinance-loader .efinance-text {
  font-family: 'Exo 2', system-ui, -apple-system, sans-serif;
  font-weight: 600;
  font-size: 28px;
  letter-spacing: 0.12em;
  color: #0F49A6;
  user-select: none;
  margin-top: 12px;
  line-height: 1;
}

@media (prefers-reduced-motion: reduce) {
  .efinance-loader .loader-wave {
    animation: none;
    transform: translateY(0px);
  }
}
`;

export interface EfinanceLoaderProps {
  /**
   * Ancho del isotipo en px (por defecto 180px).
   */
  width?: number;
  /**
   * Mostrar el texto "EFINANCE" debajo del isotipo (por defecto true).
   */
  showText?: boolean;
}

export const EfinanceLoader: React.FC<EfinanceLoaderProps> = ({
  width = 180,
  showText = true,
}) => {
  const { theme } = useTheme();
  const height = Math.round((width * 150) / 180);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const fontId = 'efinance-exo2-font';
      if (!document.getElementById(fontId)) {
        const linkEl = document.createElement('link');
        linkEl.id = fontId;
        linkEl.rel = 'stylesheet';
        linkEl.href =
          'https://fonts.googleapis.com/css2?family=Exo+2:wght@600;700;800&display=swap';
        document.head.appendChild(linkEl);
      }

      const styleId = 'efinance-loader-css';
      if (!document.getElementById(styleId)) {
        const styleEl = document.createElement('style');
        styleEl.id = styleId;
        styleEl.textContent = EFINANCE_LOADER_CSS;
        document.head.appendChild(styleEl);
      }
    }
  }, []);

  if (Platform.OS === 'web') {
    const Div = 'div' as any;
    const Svg = 'svg' as any;
    const Defs = 'defs' as any;
    const G = 'g' as any;
    const Path = 'path' as any;
    const ClipPath = 'clipPath' as any;
    const Rect = 'rect' as any;
    const Use = 'use' as any;

    return (
      <Div className="efinance-loader" role="status" aria-label="Cargando EFINANCE">
        <Svg
          width={width}
          height={height}
          viewBox="0 0 240 190"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <Defs>
            <G id="efinance-mark-svg">
              <Path
                fillRule="evenodd"
                clipRule="evenodd"
                d="M 107.9 20.0 L 204.0 20.0 L 205.0 21.5 L 182.9 58.5 L 129.5 58.5 L 128.5 59.6 L 119.2 76.0 L 171.6 76.0 L 167.5 85.2 L 149.5 114.5 L 96.6 114.0 L 71.5 156.6 L 173.2 156.6 L 166.5 144.8 L 86.9 144.8 L 86.4 142.8 L 93.0 131.5 L 173.7 131.5 L 195.3 166.4 L 195.8 170.0 L 48.9 169.5 L 63.2 144.8 L 35.5 144.8 L 35.0 142.8 Z M 115.1 33.4 L 57.1 131.5 L 71.5 131.5 L 89.4 101.2 L 142.3 101.2 L 143.4 100.1 L 149.0 88.8 L 97.1 88.3 L 121.8 45.7 L 175.2 45.7 L 181.9 35.4 L 182.4 33.4 Z"
              />
            </G>
            <ClipPath id="efinance-clip-svg">
              <Rect className="loader-wave" x="0" y="0" width="240" height="190" />
            </ClipPath>
          </Defs>

          <Use href="#efinance-mark-svg" fill="#DCE7F7" />
          <Use
            href="#efinance-mark-svg"
            fill="#0F49A6"
            clipPath="url(#efinance-clip-svg)"
          />
        </Svg>
        {showText && <Div className="efinance-text">EFINANCE</Div>}
      </Div>
    );
  }

  return (
    <View style={styles.nativeFallback}>
      <ActivityIndicator size="large" color={theme.colors.navy} />
    </View>
  );
};

const styles = StyleSheet.create({
  nativeFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
});
