import React from 'react';
import {
  View,
  ScrollView,
  RefreshControl,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
} from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { useResponsive } from '../hooks/useResponsive';
import { BankingText, Money, IconBadge, Skeleton, HamsterLoader } from '../components/ui';
import { LucideIcon, Eye, EyeOff, Sparkles, RefreshCw } from 'lucide-react-native';
import { usePrivacy } from '../context/PrivacyContext';

export interface ActionItem {
  id: string;
  label: string;
  lucideIcon?: LucideIcon;
  iconName?: string;
  tone?: 'cobalt' | 'emerald' | 'danger' | 'warning' | 'muted';
  badgeText?: string;
  onPress: () => void;
}

export interface BaseContainerTemplateProps {
  title?: string;
  balanceAmount?: number;
  balanceCurrency?: 'PYG' | 'USD';
  balanceSubtitle?: string;
  onPressHeroPrimary?: () => void;
  heroSecondaryLeftLabel?: string;
  heroSecondaryLeftValue?: number;
  heroSecondaryLeftColor?: string;
  onPressHeroSecondaryLeft?: () => void;
  heroSecondaryRightLabel?: string;
  heroSecondaryRightValue?: number;
  onPressHeroSecondaryRight?: () => void;
  showPrivacyToggle?: boolean;
  heroFooterSlot?: React.ReactNode;
  actions?: ActionItem[];
  headerRightSlot?: React.ReactNode;
  isLoadingHero?: boolean;
  isRefreshing?: boolean;
  onRefresh?: () => void;
  disableScroll?: boolean;
  children: React.ReactNode;
}

export const BaseContainerTemplate: React.FC<BaseContainerTemplateProps> = ({
  title,
  balanceAmount,
  balanceCurrency = 'PYG',
  balanceSubtitle,
  onPressHeroPrimary,
  heroSecondaryLeftLabel,
  heroSecondaryLeftValue,
  heroSecondaryLeftColor = '#34D399',
  onPressHeroSecondaryLeft,
  heroSecondaryRightLabel,
  heroSecondaryRightValue,
  onPressHeroSecondaryRight,
  showPrivacyToggle = true,
  heroFooterSlot,
  actions,
  headerRightSlot,
  isLoadingHero = false,
  isRefreshing = false,
  onRefresh,
  disableScroll = false,
  children,
}) => {
  const { theme } = useTheme();
  const { hidden, togglePrivacy } = usePrivacy();
  const { contentMaxWidth, horizontalPadding } = useResponsive();

  const headerAndBody = (
    <>
      {/* Top Header */}
        <View style={styles.topBar}>
          {title ? (
            <BankingText variant="title" tone="ink" style={{ fontSize: 20, fontWeight: '800' }}>
              {title}
            </BankingText>
          ) : (
            <View />
          )}

          <View style={styles.topRightActions}>
            {isRefreshing && (
              <View
                style={[
                  styles.syncPill,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.navy,
                    borderWidth: 1,
                  },
                ]}
              >
                <View style={{ marginRight: 6 }}>
                  <HamsterLoader sizeEmPx={3.2} />
                </View>
                <BankingText variant="captionMedium" tone="cobalt" style={{ fontWeight: '700' }}>
                  Sincronizando...
                </BankingText>
              </View>
            )}
            {headerRightSlot}
            {showPrivacyToggle && (
              <TouchableOpacity
                onPress={togglePrivacy}
                activeOpacity={0.75}
                style={[
                  styles.privacyPillBtn,
                  {
                    backgroundColor: hidden ? theme.colors.navy : theme.colors.surface,
                    borderColor: hidden ? theme.colors.navy : theme.colors.line,
                  },
                ]}
                accessibilityLabel="Ocultar o mostrar montos"
              >
                {hidden ? (
                  <EyeOff size={16} color="#FFFFFF" strokeWidth={2.3} />
                ) : (
                  <Eye size={16} color={theme.colors.navy} strokeWidth={2.3} />
                )}
                <BankingText
                  variant="captionMedium"
                  style={{
                    color: hidden ? '#FFFFFF' : theme.colors.navy,
                    fontWeight: '700',
                    marginLeft: 5,
                    fontSize: 11.5,
                  }}
                >
                  {hidden ? 'Oculto' : 'Visible'}
                </BankingText>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Hero Balance Card — Nordic Cobalt Electric */}
        {balanceAmount !== undefined && (
          <View
            style={[
              styles.heroCard,
              {
                backgroundColor: theme.colors.primaryDeep,
                borderRadius: theme.radii.card,
                ...theme.shadows.card,
              },
            ]}
          >
            <TouchableOpacity
              activeOpacity={onPressHeroPrimary ? 0.78 : 1}
              disabled={!onPressHeroPrimary}
              onPress={onPressHeroPrimary}
            >
              {balanceSubtitle && (
                <BankingText
                  variant="label"
                  style={{ color: '#BFDBFE', marginBottom: 6 }}
                >
                  {balanceSubtitle}
                </BankingText>
              )}
              {isLoadingHero ? (
                <Skeleton width={210} height={38} borderRadius={10} tone="light" style={{ marginVertical: 4 }} />
              ) : (
                <Money
                  value={balanceAmount}
                  currency={balanceCurrency}
                  variant="amountHero"
                  style={{ color: '#FFFFFF' }}
                />
              )}
            </TouchableOpacity>

            {(heroSecondaryLeftLabel || heroSecondaryRightLabel) && (
              <View style={styles.heroSubgrid}>
                {heroSecondaryLeftLabel && (
                  <TouchableOpacity
                    activeOpacity={onPressHeroSecondaryLeft ? 0.75 : 1}
                    disabled={!onPressHeroSecondaryLeft}
                    onPress={onPressHeroSecondaryLeft}
                    style={{ flex: 1 }}
                  >
                    <BankingText variant="caption" style={{ color: '#BFDBFE' }}>
                      {heroSecondaryLeftLabel}
                    </BankingText>
                    {isLoadingHero ? (
                      <Skeleton width={110} height={18} borderRadius={6} tone="light" style={{ marginTop: 6 }} />
                    ) : (
                      <Money
                        value={heroSecondaryLeftValue || 0}
                        currency="PYG"
                        variant="amountList"
                        style={{ color: heroSecondaryLeftColor, marginTop: 3 }}
                      />
                    )}
                  </TouchableOpacity>
                )}
                {heroSecondaryRightLabel && (
                  <TouchableOpacity
                    activeOpacity={onPressHeroSecondaryRight ? 0.75 : 1}
                    disabled={!onPressHeroSecondaryRight}
                    onPress={onPressHeroSecondaryRight}
                    style={{ flex: 1 }}
                  >
                    <BankingText variant="caption" style={{ color: '#BFDBFE' }}>
                      {heroSecondaryRightLabel}
                    </BankingText>
                    {isLoadingHero ? (
                      <Skeleton width={110} height={18} borderRadius={6} tone="light" style={{ marginTop: 6 }} />
                    ) : (
                      <Money
                        value={heroSecondaryRightValue || 0}
                        currency="PYG"
                        variant="amountList"
                        style={{ color: '#FCA5A5', marginTop: 3 }}
                      />
                    )}
                  </TouchableOpacity>
                )}
              </View>
            )}

            {heroFooterSlot}
          </View>
        )}

        {/* Action Grid (Los 4 botones principales debajo de la Card Hero) */}
        {actions && actions.length > 0 && (
          <View style={styles.actionsGrid}>
            {actions.map((act) => {
              const ActIcon = act.lucideIcon || Sparkles;
              return (
                <TouchableOpacity
                  key={act.id}
                  activeOpacity={0.75}
                  onPress={act.onPress}
                  style={[
                    styles.actionButton,
                    {
                      backgroundColor: theme.colors.surface,
                      borderColor: theme.colors.line,
                      borderRadius: theme.radii.control,
                    },
                  ]}
                >
                  <IconBadge icon={ActIcon} tone={act.tone || 'cobalt'} boxSize={36} size={18} />
                  <BankingText
                    variant="captionMedium"
                    tone="ink"
                    numberOfLines={1}
                    style={{ marginTop: 8, fontWeight: '700' }}
                  >
                    {act.label}
                  </BankingText>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Banner Elegante con HamsterLoader cuando se está conectando a Google Sheets */}
        {isLoadingHero && (
          <View style={styles.hamsterBanner}>
            <HamsterLoader sizeEmPx={9} />
            <BankingText variant="captionMedium" tone="soft" style={{ marginTop: 10 }}>
              Conectando con tu Google Sheet...
            </BankingText>
          </View>
        )}
        <View style={[styles.body, disableScroll && { flex: 1 }]}>{children}</View>
    </>
  );

  if (disableScroll) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.colors.canvas }]}>
        <View
          style={[
            styles.nonScrollContainer,
            { paddingHorizontal: horizontalPadding, maxWidth: contentMaxWidth },
          ]}
        >
          {headerAndBody}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.colors.canvas }]}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingHorizontal: horizontalPadding, maxWidth: contentMaxWidth },
        ]}
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={onRefresh}
              tintColor={theme.colors.navy}
            />
          ) : undefined
        }
        showsVerticalScrollIndicator={false}
      >
        {headerAndBody}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  nonScrollContainer: {
    flex: 1,
    paddingTop: 14,
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
  },
  scrollContent: {
    paddingVertical: 14,
    paddingBottom: 110,
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
    marginBottom: 8,
  },
  topRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  syncPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  privacyPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  heroCard: {
    padding: 20,
    marginVertical: 10,
  },
  heroSubgrid: {
    flexDirection: 'row',
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.16)',
  },
  actionsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 12,
    gap: 10,
  },
  actionButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 6,
    borderWidth: 1,
    minHeight: 78,
  },
  body: {
    marginTop: 4,
  },
  hamsterBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 18,
    borderWidth: 1,
    marginBottom: 14,
  },
});
