import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  TouchableOpacity,
  FlatList,
  SectionList,
  StyleSheet,
  SafeAreaView,
} from 'react-native';
import { BankingText } from './BankingText';
import { ListRow } from './ListRow';
import { ArrowLeft, LucideIcon, X } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { useResponsive } from '../../hooks/useResponsive';

export interface PickerItem {
  id: string;
  title: string;
  subtitle?: string;
  lucideIcon?: LucideIcon;
  iconName?: string;
  rightSubtext?: string;
}

export interface PickerSection {
  id: string;
  title: string;
  subtitle?: string;
  lucideIcon?: LucideIcon;
  items: PickerItem[];
}

export interface BottomSheetPickerProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  items?: PickerItem[];
  sections?: PickerSection[];
  groupMode?: 'sections' | 'drilldown';
  selectedId?: string;
  onSelect: (item: PickerItem) => void;
}

export const BottomSheetPicker: React.FC<BottomSheetPickerProps> = ({
  visible,
  onClose,
  title,
  items = [],
  sections,
  groupMode = 'sections',
  selectedId,
  onSelect,
}) => {
  const { theme } = useTheme();
  const { isWide, sheetMaxWidth } = useResponsive();
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) {
      setActiveSectionId(null);
    }
  }, [visible]);

  const activeSection =
    sections && activeSectionId
      ? sections.find((s) => s.id === activeSectionId) || null
      : null;

  const handleSelectItem = (item: PickerItem) => {
    onSelect(item);
    onClose();
  };

  const renderItemRow = (item: PickerItem) => {
    const isSelected = item.id === selectedId;
    return (
      <ListRow
        title={item.title}
        subtitle={item.subtitle}
        rightSubtext={item.rightSubtext}
        lucideIcon={item.lucideIcon}
        iconTone={isSelected ? 'cobalt' : 'muted'}
        onPress={() => handleSelectItem(item)}
      />
    );
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType={isWide ? 'fade' : 'slide'}
      onRequestClose={onClose}
    >
      <View style={[styles.overlay, isWide && { justifyContent: 'center', alignItems: 'center', padding: 20 }]}>
        <TouchableOpacity
          style={[styles.backdrop, isWide && { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }]}
          activeOpacity={1}
          onPress={onClose}
        />

        <SafeAreaView
          style={[
            styles.sheet,
            { backgroundColor: theme.colors.surface },
            isWide && {
              width: '100%',
              maxWidth: sheetMaxWidth,
              borderRadius: 20,
              maxHeight: '75%',
            },
          ]}
        >
          <View style={[styles.header, { borderBottomColor: theme.colors.line }]}>
            <View style={styles.headerTitleWrap}>
              {groupMode === 'drilldown' && activeSection && (
                <TouchableOpacity
                  onPress={() => setActiveSectionId(null)}
                  style={styles.backBtn}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <ArrowLeft size={20} color={theme.colors.primary} />
                </TouchableOpacity>
              )}
              <BankingText variant="title" tone="ink" numberOfLines={1}>
                {groupMode === 'drilldown' && activeSection ? activeSection.title : title}
              </BankingText>
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <X size={22} color={theme.colors.inkSoft} />
            </TouchableOpacity>
          </View>

          {sections && sections.length > 0 ? (
            groupMode === 'drilldown' ? (
              activeSection ? (
                <FlatList
                  data={activeSection.items}
                  keyExtractor={(item) => item.id}
                  contentContainerStyle={styles.listContent}
                  renderItem={({ item }) => renderItemRow(item)}
                />
              ) : (
                <FlatList
                  data={sections}
                  keyExtractor={(sec) => sec.id}
                  contentContainerStyle={styles.listContent}
                  renderItem={({ item: sec }) => {
                    const hasSingle = sec.items.length === 1;
                    const singleItem = hasSingle ? sec.items[0] : undefined;
                    const isAnySelected = sec.items.some((i) => i.id === selectedId);
                    return (
                      <ListRow
                        title={sec.title}
                        subtitle={
                          hasSingle && singleItem && singleItem.title !== sec.title
                            ? singleItem.title
                            : sec.subtitle
                        }
                        lucideIcon={sec.lucideIcon || sec.items[0]?.lucideIcon}
                        iconTone={isAnySelected ? 'cobalt' : 'muted'}
                        showChevron={!hasSingle}
                        onPress={() => {
                          if (hasSingle && singleItem) {
                            handleSelectItem(singleItem);
                          } else {
                            setActiveSectionId(sec.id);
                          }
                        }}
                      />
                    );
                  }}
                />
              )
            ) : (
              <SectionList
                sections={sections.map((s) => ({ ...s, data: s.items }))}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.listContent}
                stickySectionHeadersEnabled={false}
                renderSectionHeader={({ section }) => (
                  <View
                    style={[
                      styles.sectionHeader,
                      {
                        backgroundColor: theme.colors.canvas,
                        borderColor: theme.colors.line,
                      },
                    ]}
                  >
                    <BankingText variant="label" tone="soft">
                      {section.title.toUpperCase()}
                    </BankingText>
                    {section.subtitle ? (
                      <BankingText variant="caption" tone="muted">
                        {section.subtitle}
                      </BankingText>
                    ) : null}
                  </View>
                )}
                renderItem={({ item }) => renderItemRow(item)}
              />
            )
          ) : (
            <FlatList
              data={items}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.listContent}
              renderItem={({ item }) => renderItemRow(item)}
            />
          )}
        </SafeAreaView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  backdrop: {
    flex: 1,
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '80%',
    paddingBottom: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  headerTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 12,
  },
  backBtn: {
    marginRight: 10,
    padding: 2,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 10,
    marginBottom: 4,
    borderRadius: 10,
    borderWidth: 1,
  },
});
