import { Ionicons } from '@expo/vector-icons';
import { MAX_COLUMN } from '../lib/layout';
import { Linking, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Text } from './AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppUpdate } from '../lib/appVersion';
import { storeUrl } from '../lib/config';
import { useTour } from '../lib/tour';
import { useWhatsNew } from '../lib/whatsNew';
import { BRAND, useTheme, type Theme } from '../theme';

const openStore = () => {
  const url = storeUrl();
  if (url) Linking.openURL(url).catch(() => {});
};

/**
 * After an update: a one-time "What's new" sheet. When a newer version is in the store: a small card at the
 * bottom (dismiss = not again for that version). If this version is no longer supported: a screen that asks
 * to update (only set on the server in an emergency). Nothing shows during the first-launch tour.
 */
export function UpdatePrompts() {
  const t = useTheme();
  const s = styles(t);
  const insets = useSafeAreaInsets();
  const tour = useTour();
  const { state, dismiss } = useAppUpdate();
  const whatsNew = useWhatsNew();
  if (tour.active) return null;

  if (state.kind === 'required') {
    return (
      <Modal visible animationType="fade" transparent={false} statusBarTranslucent onRequestClose={() => {}}>
        <View style={[s.required, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24 }]}>
          <View style={s.requiredIcon}><Ionicons name="arrow-up-circle" size={56} color={t.isDark ? BRAND.lime : BRAND.navy} /></View>
          <Text style={s.requiredTitle}>Please update FinGist</Text>
          <Text style={s.requiredText}>This version of the app no longer works with our news service. The update is free and takes a few seconds.</Text>
          <Pressable style={s.primary} onPress={openStore} accessibilityRole="button">
            <Text style={s.primaryText}>Update now</Text>
          </Pressable>
        </View>
      </Modal>
    );
  }

  if (whatsNew.items.length) {
    return (
      <Modal visible animationType="slide" transparent statusBarTranslucent onRequestClose={whatsNew.done}>
        <Pressable style={s.backdrop} onPress={whatsNew.done} accessibilityLabel="Close" />
        <View style={[s.sheet, { paddingBottom: insets.bottom + 20 }]}>
          <View style={s.handle} />
          <Text style={s.sheetTitle}>What's new in FinGist</Text>
          {whatsNew.items.map((it) => (
            <View key={it.title} style={s.item}>
              <View style={s.itemIcon}><Ionicons name={it.icon} size={22} color={t.isDark ? BRAND.lime : BRAND.navy} /></View>
              <View style={{ flex: 1 }}>
                <Text style={s.itemTitle}>{it.title}</Text>
                <Text style={s.itemText}>{it.text}</Text>
              </View>
            </View>
          ))}
          <Pressable style={s.primary} onPress={whatsNew.done} accessibilityRole="button">
            <Text style={s.primaryText}>Got it</Text>
          </Pressable>
        </View>
      </Modal>
    );
  }

  if (state.kind === 'available') {
    return (
      <View style={[s.card, { bottom: insets.bottom + 14 }]} accessibilityRole="alert">
        <Ionicons name="sparkles" size={18} color={BRAND.lime} />
        <Text style={s.cardText} numberOfLines={2}>A new version of FinGist is available</Text>
        <Pressable onPress={openStore} hitSlop={8} accessibilityRole="button" style={s.cardBtn}>
          <Text style={s.cardBtnText}>Update</Text>
        </Pressable>
        <Pressable onPress={dismiss} hitSlop={10} accessibilityRole="button" accessibilityLabel="Not now">
          <Ionicons name="close" size={20} color="rgba(255,255,255,0.8)" />
        </Pressable>
      </View>
    );
  }
  return null;
}

const styles = (t: Theme) =>
  StyleSheet.create({
    card: {
      position: 'absolute', left: 14, right: 14, flexDirection: 'row', alignItems: 'center', gap: 10,
      backgroundColor: BRAND.navy, borderRadius: 16, paddingLeft: 14, paddingRight: 12, paddingVertical: 11,
      shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 8,
    },
    cardText: { flex: 1, color: '#fff', fontSize: 14, fontWeight: '600', lineHeight: 19 },
    cardBtn: { backgroundColor: BRAND.lime, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 7 },
    cardBtnText: { color: '#0b1530', fontSize: 13.5, fontWeight: '800' },
    backdrop: { flex: 1, backgroundColor: 'rgba(2,6,23,0.45)' },
    sheet: { width: '100%', maxWidth: MAX_COLUMN, alignSelf: 'center', backgroundColor: t.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 22, paddingTop: 10 },
    handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: t.border, marginBottom: 16 },
    sheetTitle: { color: t.text, fontSize: 21, fontWeight: '800', marginBottom: 14 },
    item: { flexDirection: 'row', gap: 14, marginBottom: 16, alignItems: 'flex-start' },
    itemIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: t.chip, alignItems: 'center', justifyContent: 'center' },
    itemTitle: { color: t.text, fontSize: 15.5, fontWeight: '700', marginBottom: 3 },
    itemText: { color: t.textBody, fontSize: 14, lineHeight: 20 },
    primary: { backgroundColor: BRAND.navy, borderRadius: 16, paddingVertical: 15, alignItems: 'center', marginTop: 8, alignSelf: 'stretch' },
    primaryText: { color: '#fff', fontSize: 16, fontWeight: '800' },
    required: { flex: 1, backgroundColor: t.bg, paddingHorizontal: 28, alignItems: 'center', justifyContent: 'center' },
    requiredIcon: { marginBottom: 18 },
    requiredTitle: { color: t.text, fontSize: 24, fontWeight: '800', textAlign: 'center', marginBottom: 10 },
    requiredText: { color: t.textBody, fontSize: 15.5, lineHeight: 22, textAlign: 'center', marginBottom: 28 },
  });
