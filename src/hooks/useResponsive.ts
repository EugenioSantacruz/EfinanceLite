import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';

export function useResponsive() {
  const { width, height } = useWindowDimensions();

  return useMemo(() => {
    const isMobile = width < 640;
    const isTablet = width >= 640 && width < 1024;
    const isDesktop = width >= 1024;
    const isWide = width >= 640;

    return {
      width,
      height,
      isMobile,
      isTablet,
      isDesktop,
      isWide,
      contentMaxWidth: isDesktop ? 1080 : isTablet ? 780 : 460,
      formMaxWidth: isDesktop ? 620 : isTablet ? 560 : 460,
      modalMaxWidth: isWide ? 480 : 380,
      sheetMaxWidth: isWide ? 520 : undefined,
      tabBarMaxWidth: isDesktop ? 560 : isTablet ? 520 : 432,
      horizontalPadding: isDesktop ? 28 : isTablet ? 22 : 16,
      pillarCardWidth: (isWide ? '23.6%' : '48%') as any,
    };
  }, [width, height]);
}
