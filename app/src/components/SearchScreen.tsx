import { Ionicons } from '@expo/vector-icons';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Keyboard, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text, TextInput } from './AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fetchSuggestions, fetchTrending, searchStories } from '../lib/api';
import { readAt, useReadVersion } from '../lib/readStories';
import { followKey } from '../lib/companyKey';
import { TOPIC_TERMS, suggest, type Suggestion } from '../lib/suggest';
import { useRecentSearches } from '../lib/recentSearches';
import { TimeAgo } from './TimeAgo';
import type { Story } from '../lib/types';
import { BRAND, categoryMeta, useTheme, type Theme } from '../theme';
import { FOLLOWING_TAB, TABS } from './FilterBar';
import { FollowButton } from './FollowButton';
import { StoryViewer } from './StoryViewer';
import { SwipeToClose } from './SwipeToClose';

const POPULAR = ['Nifty', 'Sensex', 'RBI', 'Gold', 'Crude oil', 'Rupee', 'IPO', 'Results', 'Fed', 'Inflation'];

/** Search & Discover: search box, recent and popular searches, trending companies, topics. */
export function SearchScreen({ visible, onClose, onOpenTab, initialQuery }: { visible: boolean; onClose: () => void; onOpenTab: (tabId: string | null) => void; initialQuery?: { q: string; n: number } }) {
  const t = useTheme();
  const st = styles(t);
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [viewer, setViewer] = useState<{ start: number } | null>(null);
  // True while the person is typing: shows suggestions under the search box.
  const [typing, setTyping] = useState(false);
  const recent = useRecentSearches();
  const readVersion = useReadVersion();

  // Opened from a company tag: search for it straight away (and close any open card).
  useEffect(() => {
    if (!initialQuery?.q) return;
    setText(initialQuery.q);
    setQ(initialQuery.q);
    setViewer(null);
    recent.add(initialQuery.q);
  }, [initialQuery]); // eslint-disable-line react-hooks/exhaustive-deps

  // Search as you type, after a short pause.
  useEffect(() => {
    const id = setTimeout(() => setQ(text.trim()), 350);
    return () => clearTimeout(id);
  }, [text]);

  const companies = useQuery({ queryKey: ['suggest'], queryFn: ({ signal }) => fetchSuggestions(signal), enabled: visible, staleTime: 30 * 60_000 });
  const suggestions = useMemo(
    () => (typing ? suggest(text, companies.data ?? [], recent.recent) : []),
    [typing, text, companies.data, recent.recent],
  );

  const trending = useQuery({ queryKey: ['trending', 2], queryFn: ({ signal }) => fetchTrending(signal), enabled: visible, staleTime: 5 * 60_000 });

  const results = useInfiniteQuery({
    queryKey: ['search', q],
    enabled: visible && q.length >= 2,
    initialPageParam: null as string | number | null,
    queryFn: ({ pageParam, signal }) => searchStories({ q, before: pageParam, signal }),
    getNextPageParam: (last) => last.nextBefore,
    staleTime: 60_000,
  });
  const items: Story[] = useMemo(() => results.data?.pages.flatMap((p) => p.items) ?? [], [results.data]);

  const runSearch = (v: string) => {
    setTyping(false);
    setText(v);
    setQ(v.trim());
    recent.add(v);
    Keyboard.dismiss();
  };

  const close = () => {
    setTyping(false);
    setText('');
    setQ('');
    onClose();
  };

  const Chip = ({ label, icon, onPress, onRemove }: { label: string; icon?: keyof typeof Ionicons.glyphMap; onPress: () => void; onRemove?: () => void }) => (
    <Pressable onPress={onPress} style={({ pressed }) => [st.chip, pressed && { opacity: 0.7 }]}>
      {icon && <Ionicons name={icon} size={14} color={t.textMuted} />}
      <Text style={st.chipText}>{label}</Text>
      {onRemove && (
        <Pressable onPress={onRemove} hitSlop={8} accessibilityLabel={`Remove ${label}`}>
          <Ionicons name="close" size={14} color={t.textMuted} />
        </Pressable>
      )}
    </Pressable>
  );

  const searching = q.length >= 2;
  // Searching for a company: offer to follow it. Uses the full name from the news when there is a match
  // (e.g. "paras" → "Paras Defence and Space Technologies"), else what was typed.
  const company = useMemo(() => {
    if (!searching) return null;
    const k = q.toLowerCase();
    const key = followKey(q);
    if (!key || TOPIC_TERMS.some((tt) => tt.toLowerCase() === k)) return null;
    const known = [...(companies.data ?? []), ...(trending.data?.companies ?? []).map((c) => ({ label: c.name, symbol: c.symbol ?? null }))];
    const hit = known.find((c) => c.label.toLowerCase() === k || (c.symbol ?? '').toLowerCase() === k || followKey(c.label) === key);
    if (hit) return { name: hit.label, symbol: hit.symbol };
    const tally = new Map<string, { name: string; symbol: string | null; n: number }>();
    for (const it of items) {
      for (const c of it.companies ?? []) {
        const ck = followKey(c.name);
        if (ck === key || ck.startsWith(`${key} `) || ck.split(' ')[0] === key || (c.symbol ?? '').toLowerCase() === k) {
          const prev = tally.get(ck);
          tally.set(ck, { name: prev && prev.name.length >= c.name.length ? prev.name : c.name, symbol: c.symbol ?? prev?.symbol ?? null, n: (prev?.n ?? 0) + 1 });
        }
      }
    }
    const best = [...tally.values()].sort((a, b) => b.n - a.n)[0];
    if (best) return { name: best.name, symbol: best.symbol };
    // Not in the news yet: follow the name as typed; its news will appear once it is reported.
    return q.length >= 3 ? { name: q.replace(/\b\p{L}/gu, (ch) => ch.toUpperCase()), symbol: null } : null;
  }, [searching, q, companies.data, trending.data, items]);

  return (
    <Modal visible={visible} animationType="slide" transparent statusBarTranslucent onRequestClose={close}>
      <SwipeToClose visible={visible} onClose={close}>
      <View style={[st.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <View style={st.header}>
          <View style={st.inputWrap}>
            <Ionicons name="search" size={18} color={t.textMuted} />
            <TextInput
              value={text}
              onChangeText={(v) => { setText(v); setTyping(true); }}
              onSubmitEditing={() => runSearch(text)}
              placeholder="Search news, companies, topics"
              placeholderTextColor={t.textMuted}
              style={st.input}
              returnKeyType="search"
              autoCorrect={false}
              autoCapitalize="none"
              clearButtonMode="never"
            />
            {text.length > 0 && (
              <Pressable onPress={() => { setText(''); setQ(''); setTyping(false); }} hitSlop={8} accessibilityLabel="Clear search">
                <Ionicons name="close-circle" size={18} color={t.textMuted} />
              </Pressable>
            )}
          </View>
          <Pressable onPress={close} hitSlop={10}>
            <Text style={st.cancel}>Cancel</Text>
          </Pressable>
        </View>

        {suggestions.length > 0 && (
          <View style={st.suggestBox}>
            {suggestions.map((sg, i) => (
              <SuggestionRow key={sg.label} sg={sg} typed={text} last={i === suggestions.length - 1} t={t} onPress={() => runSearch(sg.label)} onFill={() => setText(`${sg.label} `)} />
            ))}
          </View>
        )}

        {searching ? (
          <FlatList
            onScrollBeginDrag={() => { setTyping(false); Keyboard.dismiss(); }}
            data={items}
            keyExtractor={(x) => x.id}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: 16, gap: 10, flexGrow: 1 }}
            onEndReached={() => { if (results.hasNextPage && !results.isFetchingNextPage) results.fetchNextPage(); }}
            ListHeaderComponent={
              <>
                {company && (
                  <View style={st.companyCard}>
                    <View style={{ flex: 1 }}>
                      <Text style={st.companyCardName} numberOfLines={1}>{company.name}</Text>
                      <Text style={st.companyCardSub}>{company.symbol ? `${company.symbol} · ` : ''}Get its news in ⭐ Following and alerts</Text>
                    </View>
                    <FollowButton company={company} />
                  </View>
                )}
                {items.length ? <Text style={st.resultCount}>Latest news for “{q}”</Text> : null}
              </>
            }
            ListEmptyComponent={
              results.isFetching ? (
                <View style={st.center}><ActivityIndicator color={t.isDark ? BRAND.lime : BRAND.navy} /></View>
              ) : results.isError ? (
                <View style={st.center}><Text style={st.emptyText}>Couldn't search right now. Check your connection.</Text></View>
              ) : (
                <View style={st.center}>
                  <Ionicons name="search-outline" size={44} color={t.textMuted} />
                  <Text style={st.emptyTitle}>No news found for “{q}”</Text>
                  <Text style={st.emptyText}>Try a company name, a ticker or a topic like “RBI” or “gold”.</Text>
                </View>
              )
            }
            ListFooterComponent={results.isFetchingNextPage ? <ActivityIndicator style={{ marginTop: 8 }} /> : undefined}
            extraData={readVersion}
            renderItem={({ item, index }) => {
              const cat = categoryMeta(item.category);
              return (
                <Pressable
                  onPress={() => { recent.add(q); setViewer({ start: index }); }}
                  style={({ pressed }) => [st.row, pressed && { opacity: 0.85 }]}
                >
                  <Thumb story={item} style={st.thumb} />
                  <View style={{ flex: 1 }}>
                    <Text style={[st.rowTitle, readAt(item.id) !== undefined && { color: t.textMuted, fontWeight: '600' }]} numberOfLines={3}>{item.title}</Text>
                    <Text style={st.rowMeta}>{cat.label} · {item.source} · <TimeAgo ms={item.publishedAt} />{readAt(item.id) !== undefined ? '  ·  ✓ Read' : ''}</Text>
                  </View>
                </Pressable>
              );
            }}
          />
        ) : (
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 22 }}>
            {(trending.data?.topics.length ?? 0) > 0 && (
              <View>
                <Text style={st.sectionTitle}>🔥 Trending now</Text>
                <View style={st.chips}>
                  {trending.data!.topics.map((tp, i) => (
                    <Pressable
                      key={tp.label}
                      onPress={() => runSearch(tp.label)}
                      style={({ pressed }) => [st.topic, i < 2 && st.topicHot, pressed && { opacity: 0.7 }]}
                      accessibilityRole="button"
                      accessibilityLabel={`Search ${tp.label}, ${tp.count} stories`}
                    >
                      <Text style={[st.topicText, i < 2 && st.topicTextHot]} numberOfLines={1}>{tp.label}</Text>
                      <Text style={[st.topicCount, i < 2 && st.topicCountHot]}>{tp.count}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}

            {recent.recent.length > 0 && (
              <View>
                <View style={st.sectionHead}>
                  <Text style={st.sectionTitle}>Recent searches</Text>
                  <Pressable onPress={recent.clear} hitSlop={8}><Text style={st.link}>Clear</Text></Pressable>
                </View>
                <View style={st.chips}>
                  {recent.recent.map((r) => <Chip key={r} label={r} icon="time-outline" onPress={() => runSearch(r)} onRemove={() => recent.remove(r)} />)}
                </View>
              </View>
            )}

            {(trending.data?.companies.length ?? 0) > 0 && (
              <View>
                <Text style={st.sectionTitle}>🏢 Trending companies</Text>
                <View style={st.chips}>
                  {trending.data!.companies.map((c) => (
                    <Pressable key={c.name} onPress={() => runSearch(c.name)} style={({ pressed }) => [st.company, pressed && { opacity: 0.7 }]}>
                      <Text style={st.companyName} numberOfLines={1}>{c.name}</Text>
                      {c.symbol ? <Text style={st.companySym}>{c.symbol}</Text> : null}
                    </Pressable>
                  ))}
                </View>
              </View>
            )}

            <View>
              <Text style={st.sectionTitle}>Popular searches</Text>
              <View style={st.chips}>
                {POPULAR.map((p) => <Chip key={p} label={p} icon="trending-up" onPress={() => runSearch(p)} />)}
              </View>
            </View>

            <View>
              <Text style={st.sectionTitle}>Topics</Text>
              <View style={st.grid}>
                {TABS.map((tab, i) => {
                  if (tab.id === FOLLOWING_TAB) return null;
                  const meta = tab.id ? categoryMeta(tab.id) : { label: 'Top stories', icon: 'flash' as const, colors: [BRAND.blue, BRAND.navy] as [string, string] };
                  return (
                    <Pressable key={tab.id ?? 'top'} style={({ pressed }) => [st.tile, pressed && { transform: [{ scale: 0.97 }] }]} onPress={() => { close(); onOpenTab(tab.id); }}>
                      <LinearGradient colors={meta.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.tileBg}>
                        <Ionicons name={meta.icon} size={22} color="#fff" />
                        <Text style={st.tileText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{tab.label}</Text>
                      </LinearGradient>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </ScrollView>
        )}
      </View>

      </SwipeToClose>
      <StoryViewer stories={viewer ? items : null} start={viewer?.start ?? 0} title={`“${q}”`} onClose={() => setViewer(null)} />
    </Modal>
  );
}

/** Search result thumbnail: the card photo, or the category colours if there is none or it fails to load. */
function Thumb({ story, style }: { story: Story; style: object }) {
  const [failed, setFailed] = useState(false);
  const cat = categoryMeta(story.category);
  if (story.image && !failed) {
    return <Image source={{ uri: story.image.url }} style={style} contentFit="cover" cachePolicy="memory-disk" onError={() => setFailed(true)} />;
  }
  return (
    <View style={[style, { backgroundColor: cat.colors[0], alignItems: 'center', justifyContent: 'center' }]}>
      <Ionicons name={cat.icon} size={22} color="#fff" />
    </View>
  );
}

const KIND_ICON: Record<Suggestion['kind'], keyof typeof Ionicons.glyphMap> = { recent: 'time-outline', company: 'business-outline', topic: 'trending-up' };

/** One suggestion: the typed part in normal weight, the rest in bold (like most search apps). */
function SuggestionRow({ sg, typed, last, t, onPress, onFill }: { sg: Suggestion; typed: string; last: boolean; t: Theme; onPress: () => void; onFill: () => void }) {
  const q = typed.trim().toLowerCase();
  const lower = sg.label.toLowerCase();
  let at = lower.startsWith(q) ? 0 : lower.indexOf(` ${q}`) + 1;
  if (at <= 0 && !lower.startsWith(q)) at = -1;
  const parts = at >= 0 ? [sg.label.slice(0, at), sg.label.slice(at, at + q.length), sg.label.slice(at + q.length)] : ['', '', sg.label];
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [sug.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.border }, pressed && { backgroundColor: t.chip }]} accessibilityRole="button" accessibilityLabel={`Search ${sg.label}`}>
      <Ionicons name={KIND_ICON[sg.kind]} size={17} color={t.textMuted} />
      <Text style={[sug.text, { color: t.text }]} numberOfLines={1}>
        <Text style={{ fontWeight: '800' }}>{parts[0]}</Text>
        <Text style={{ fontWeight: '500' }}>{parts[1]}</Text>
        <Text style={{ fontWeight: '800' }}>{parts[2]}</Text>
      </Text>
      {sg.symbol ? <Text style={[sug.sym, { color: t.textMuted }]}>{sg.symbol}</Text> : null}
      <Pressable onPress={onFill} hitSlop={10} accessibilityLabel={`Use ${sg.label} in the search box`}>
        <Ionicons name="arrow-up-outline" size={17} color={t.textMuted} style={{ transform: [{ rotate: '-45deg' }] }} />
      </Pressable>
    </Pressable>
  );
}

const sug = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  text: { flex: 1, fontSize: 15.5 },
  sym: { fontSize: 11.5, fontWeight: '700' },
});

const styles = (t: Theme) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: t.bg },
    suggestBox: { marginHorizontal: 14, marginBottom: 6, backgroundColor: t.card, borderRadius: 14, borderWidth: 1, borderColor: t.border, overflow: 'hidden' },
    header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 8 },
    inputWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: t.card, borderRadius: 12, paddingHorizontal: 12, height: 44, borderWidth: 1, borderColor: t.border },
    input: { flex: 1, color: t.text, fontSize: 16 },
    cancel: { color: t.isDark ? BRAND.lime : BRAND.navy, fontWeight: '600', fontSize: 15 },
    sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    sectionTitle: { color: t.text, fontWeight: '800', fontSize: 16, marginBottom: 10 },
    link: { color: t.textMuted, fontWeight: '600', marginBottom: 10 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: t.card, borderWidth: 1, borderColor: t.border, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 18 },
    chipText: { color: t.text, fontWeight: '600', fontSize: 13.5 },
    company: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: t.chip, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, maxWidth: '100%' },
    companyName: { color: t.chipText, fontWeight: '700', fontSize: 13.5, flexShrink: 1 },
    topic: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: t.card, borderWidth: StyleSheet.hairlineWidth, borderColor: t.border, paddingHorizontal: 13, paddingVertical: 8, borderRadius: 18, maxWidth: '100%' },
    topicHot: { backgroundColor: BRAND.navy, borderColor: BRAND.navy },
    topicText: { color: t.text, fontWeight: '700', fontSize: 14, flexShrink: 1 },
    topicTextHot: { color: '#fff' },
    topicCount: { color: t.textMuted, fontWeight: '700', fontSize: 11.5 },
    topicCountHot: { color: '#bfd3ff' },
    companySym: { color: t.textMuted, fontSize: 11, fontWeight: '700' },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    tile: { width: '31%', flexGrow: 1 },
    tileBg: { height: 78, borderRadius: 14, padding: 12, justifyContent: 'space-between' },
    tileText: { color: '#fff', fontWeight: '800', fontSize: 13.5 },
    companyCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, backgroundColor: t.card, borderWidth: 1, borderColor: t.border, marginBottom: 6 },
    companyCardName: { color: t.text, fontWeight: '900', fontSize: 17 },
    companyCardSub: { color: t.textMuted, fontSize: 12.5, marginTop: 2 },
    resultCount: { color: t.textMuted, fontWeight: '600', marginBottom: 2 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 14, backgroundColor: t.card, borderWidth: 1, borderColor: t.border },
    thumb: { width: 72, height: 72, borderRadius: 10 },
    rowTitle: { color: t.text, fontSize: 14.5, fontWeight: '700', lineHeight: 19 },
    rowMeta: { color: t.textMuted, fontSize: 12, marginTop: 4 },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 24, paddingBottom: 80 },
    emptyTitle: { color: t.text, fontWeight: '700', fontSize: 16, textAlign: 'center' },
    emptyText: { color: t.textMuted, fontSize: 14, textAlign: 'center' },
  });
