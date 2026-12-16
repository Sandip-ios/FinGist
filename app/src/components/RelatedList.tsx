import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as WebBrowser from 'expo-web-browser';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from './AppText';
import type { RelatedItem } from '../lib/types';
import { BRAND, useTheme, type Theme } from '../theme';
import { TimeAgo } from './TimeAgo';
import { markRead, useReadVersion, readAt } from '../lib/readStories';

/** Heights used to work out how many headlines fit under the summary (2-line headline + source line). */
export const RELATED_ROW_H = 58;
export const RELATED_HEAD_H = 28;
export const RELATED_MORE_H = 34;

interface Props {
  items: RelatedItem[];
  /** All related headlines on the server (the list may be shorter). */
  total: number;
  /** How many rows to show (the rest open with "Show more"). */
  show: number;
  expanded: boolean;
  onToggle: () => void;
  /** Headlines published after this time are marked NEW (undefined: first time this story is seen). */
  seenAt?: number;
  /** One-time "New" tip above the list; called when dismissed. */
  tip?: () => void;
}

/** "More on this story": other publishers' headlines and later updates, newest first. Each opens that article. */
export function RelatedList({ items, total, show, expanded, onToggle, seenAt, tip }: Props) {
  const t = useTheme();
  const s = styles(t);
  const rows = expanded ? items : items.slice(0, show);
  const hidden = items.length - rows.length;
  useReadVersion();
  const open = (url: string, id: string) => {
    Haptics.selectionAsync().catch(() => {});
    markRead(id);
    WebBrowser.openBrowserAsync(url, {
      controlsColor: BRAND.navy,
      toolbarColor: t.isDark ? '#0b1222' : '#ffffff',
      presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
    }).catch(() => {});
  };
  const toggle = () => {
    Haptics.selectionAsync().catch(() => {});
    onToggle();
  };

  return (
    <View style={s.wrap}>
      {tip && (
        <View style={s.tip} accessibilityRole="text">
          <Ionicons name="sparkles" size={15} color={BRAND.lime} />
          <Text style={s.tipText}>New: other publishers' headlines and updates on this story. Tap one to open it.</Text>
          <Pressable onPress={tip} hitSlop={10} accessibilityRole="button" accessibilityLabel="Got it">
            <Text style={s.tipOk}>Got it</Text>
          </Pressable>
          <View style={s.tipArrow} />
        </View>
      )}
      <View style={s.head}>
        <Text style={s.headText}>MORE ON THIS STORY</Text>
        <Text style={s.headCount}>{total} {total === 1 ? 'update' : 'updates'}</Text>
      </View>
      {rows.map((r, i) => {
        const isRead = readAt(r.id) !== undefined;
        const isNew = !isRead && seenAt !== undefined && r.publishedAt > seenAt;
        return (
          <Pressable
            key={r.id}
            onPress={() => open(r.url, r.id)}
            style={({ pressed }) => [s.row, i < rows.length - 1 && s.rowLine, pressed && { opacity: 0.6 }]}
            accessibilityRole="link"
            accessibilityLabel={`${isNew ? 'New: ' : ''}${r.title}. ${r.source}. Opens the article.`}
          >
            <View style={[s.dot, isNew && s.dotNew]} />
            <View style={{ flex: 1 }}>
              <Text style={[s.title, isRead && s.titleRead]} numberOfLines={2}>
                {r.title}
                {isNew ? <Text style={s.newTag}>  NEW</Text> : null}
              </Text>
              <Text style={s.meta} numberOfLines={1}>{r.source} · <TimeAgo ms={r.publishedAt} />{isRead ? '  ·  ✓ Read' : ''}</Text>
            </View>
            <Ionicons name="open-outline" size={14} color={t.textMuted} style={{ marginTop: 2 }} />
          </Pressable>
        );
      })}
      {(hidden > 0 || expanded) && items.length > show && (
        <Pressable onPress={toggle} hitSlop={6} style={({ pressed }) => [s.more, pressed && { opacity: 0.6 }]} accessibilityRole="button">
          <Text style={s.moreText}>{expanded ? 'Show less' : rows.length === 0 ? `Show ${hidden} ${hidden === 1 ? 'update' : 'updates'}` : `Show ${hidden} more`}</Text>
          <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={15} color={t.isDark ? BRAND.lime : BRAND.blue} />
        </Pressable>
      )}
    </View>
  );
}

const styles = (t: Theme) =>
  StyleSheet.create({
    tip: { position: 'absolute', left: 0, right: 0, bottom: '100%', marginBottom: 6, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: BRAND.navy, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, zIndex: 2, elevation: 4, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } },
    tipText: { flex: 1, color: '#fff', fontSize: 13, lineHeight: 18, fontWeight: '600' },
    tipOk: { color: BRAND.lime, fontSize: 13.5, fontWeight: '800' },
    tipArrow: { position: 'absolute', bottom: -6, left: 24, width: 12, height: 12, backgroundColor: BRAND.navy, transform: [{ rotate: '45deg' }] },
    wrap: { marginTop: 12, borderTopWidth: 1, borderTopColor: t.border, borderStyle: 'dashed', paddingTop: 8 },
    head: { height: RELATED_HEAD_H - 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    headText: { color: t.textMuted, fontSize: 11.5, fontWeight: '800', letterSpacing: 0.6 },
    headCount: { color: t.textMuted, fontSize: 11.5, fontWeight: '700' },
    row: { minHeight: RELATED_ROW_H, flexDirection: 'row', gap: 9, paddingVertical: 7 },
    rowLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.border },
    dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: t.border, marginTop: 6 },
    dotNew: { backgroundColor: BRAND.lime },
    title: { color: t.text, fontSize: 14, lineHeight: 19, fontWeight: '700' },
    titleRead: { color: t.textMuted, fontWeight: '600' },
    newTag: { color: t.isDark ? BRAND.lime : '#3f6212', fontSize: 10.5, fontWeight: '800' },
    meta: { color: t.textMuted, fontSize: 11.5, marginTop: 2 },
    more: { height: RELATED_MORE_H, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
    moreText: { color: t.isDark ? BRAND.lime : BRAND.blue, fontSize: 13.5, fontWeight: '700' },
  });
