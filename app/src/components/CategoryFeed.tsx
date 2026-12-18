import { Ionicons } from '@expo/vector-icons';
import { useInfiniteQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, FlatList, Platform, Pressable, RefreshControl, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { Text } from './AppText';
import { fetchFeed, fetchFollowing } from '../lib/api';
import { useFollows } from '../lib/follows';
import { useMarkReadAfter } from '../lib/readStories';
import { dismissReadingPlaces, getReadingPlace, onReadingPlacesDismissed, saveReadingPlace, type ReadingPlace } from '../lib/readingPlace';
import { useTour } from '../lib/tour';
import type { RegionFilter, Story } from '../lib/types';
import { BRAND, useTheme } from '../theme';
import { FOLLOWING_TAB } from './FilterBar';
import { FollowingEmpty } from './FollowingEmpty';
import { FollowSuggestions } from './FollowSuggestions';
import { NewsCard } from './NewsCard';
import { StackedCard } from './StackedCard';
import { StackedCell } from './StackedCell';

const PAGE_SIZE = 30;

/** One category's stories as full-height cards that snap one at a time; pull down on the first card to refresh. */
/** `visible`: this tab is the one on screen (the tabs next to it are loaded in the background). */
export function CategoryFeed({ region, category, topSignal = 0, visible = true }: { region: RegionFilter; category: string | null; topSignal?: number; visible?: boolean }) {
  const t = useTheme();
  const [h, setH] = useState(0);
  const [index, setIndex] = useState(0);
  const [pulling, setPulling] = useState(false);
  const list = useRef<FlatList<Story>>(null);
  const scrollY = useRef(new Animated.Value(0)).current;
  const tour = useTour();
  const topSeenId = useRef<string | null>(null);
  const currentId = useRef<string | null>(null);
  // Stories the reader has reached or swiped past (everything at or above the card they settled on).
  // The feed is in publisher-time order, so a story that arrives late can land above the reader's card:
  // any story above them that is not in this set counts as new.
  const passed = useRef(new Set<string>());

  const follows = useFollows();
  const following = category === FOLLOWING_TAB;
  const names = useMemo(() => follows.list.map((c) => c.name), [follows.list]);

  const query = useInfiniteQuery({
    // The Following tab shows every followed company's news, whatever the region.
    queryKey: following ? ['following', names.join('|')] : ['feed', region, category],
    enabled: !following || names.length > 0,
    initialPageParam: null as string | number | null,
    queryFn: ({ pageParam, signal }) =>
      following
        ? fetchFollowing({ names, before: pageParam, limit: PAGE_SIZE, signal })
        : fetchFeed({ region, category, before: pageParam, limit: PAGE_SIZE, signal }),
    getNextPageParam: (last) => last.nextBefore,
    refetchInterval: 120_000,
  });

  // "Continue where you left off": the card the reader was on last time in this feed (from the phone).
  const feedKey = following ? 'following' : `${region}|${category ?? 'top'}`;
  const [place, setPlace] = useState<ReadingPlace | null>(null);
  const [placeDone, setPlaceDone] = useState(false);
  useEffect(() => {
    let live = true;
    getReadingPlace(feedKey).then((p) => { if (live) setPlace(p); }).catch(() => {});
    // ✕ in any tab hides the pill in every tab.
    const off = onReadingPlacesDismissed(() => setPlaceDone(true));
    return () => { live = false; off(); };
  }, [feedKey]);

  const items: Story[] = useMemo(() => {
    const seen = new Set<string>();
    const out: Story[] = [];
    for (const p of query.data?.pages ?? []) for (const s of p.items) if (!seen.has(s.id)) { seen.add(s.id); out.push(s); }
    return out;
  }, [query.data]);

  // Newest story the reader has seen; anything above it after a refresh counts as "new".
  // Set on first load; after that only when the reader goes to the top themselves (swipe, button, pull),
  // so stories arriving while they read show up as "N new stories" instead of replacing their card.
  useEffect(() => {
    if (items[0] && topSeenId.current === null) topSeenId.current = items[0].id;
  }, [items]);
  // Keep the reader on the story they were reading when the list changes (refresh, new stories).
  // If that story is gone, go back to the newest one, so the screen is never left on an empty spot.
  useEffect(() => {
    if (!h || items.length === 0) return;
    // Not swiped yet: the reader is on the first story they were shown.
    if (currentId.current === null && topSeenId.current !== null) currentId.current = topSeenId.current;
    const id = currentId.current;
    const idx = id ? items.findIndex((x) => x.id === id) : 0;
    const target = idx >= 0 ? idx : 0;
    if (target !== index || idx < 0) {
      list.current?.scrollToOffset({ offset: target * h, animated: false });
      // A jump without animation sends no scroll event, so tell the card animation where we are
      // (otherwise the card shows half-faded, as if stuck mid-swipe).
      scrollY.setValue(target * h);
      setIndex(target);
      currentId.current = items[target]?.id ?? null;
    }
  }, [items, h]); // eslint-disable-line react-hooks/exhaustive-deps

  // Start the first-launch tour once Top stories has a card on screen.
  useEffect(() => {
    if (category === null && h > 0 && items.length > 0) tour.startIfFirstTime();
  }, [category, h, items.length, tour]);

  // Staying on a card for a few seconds marks it read.
  // Only in the tab on screen: a tab loaded in the background must not mark its first story read.
  useMarkReadAfter(h > 0 && visible ? items[index]?.id : undefined);

  const placeIdx = place ? items.findIndex((x) => x.id === place.id) : -1;
  // Many new stories since the break: load older pages (up to 4) until the reader's card is in the list.
  useEffect(() => {
    if (!place || placeDone || placeIdx >= 0 || items.length === 0 || items.length >= PAGE_SIZE * 4) return;
    const oldest = items[items.length - 1]?.feedAt ?? items[items.length - 1]?.publishedAt ?? 0;
    if (oldest > place.feedAt && query.hasNextPage && !query.isFetchingNextPage) query.fetchNextPage();
  }, [place, placeDone, placeIdx, items, query]);
  // Offered only when there is something to skip (2+ newer stories) and the reader has not moved yet:
  // swiping to another card means they chose to read the new stories, so the pill goes away.
  const showContinue = !placeDone && placeIdx >= 2 && index < placeIdx;

  const remember = useCallback((s?: Story) => {
    if (s) saveReadingPlace(feedKey, { id: s.id, feedAt: s.feedAt ?? s.publishedAt, at: Date.now() });
  }, [feedKey]);

  const goToPlace = useCallback(() => {
    if (placeIdx < 0 || !h) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    // Newer stories above stay "new": the reader can still go back up to them.
    if (items[0]) topSeenId.current = items[0].id;
    list.current?.scrollToOffset({ offset: placeIdx * h, animated: false });
    scrollY.setValue(placeIdx * h);
    setIndex(placeIdx);
    currentId.current = items[placeIdx]?.id ?? null;
    markPassed(placeIdx);
    setPlaceDone(true);
  }, [placeIdx, h, items, scrollY]);

  const markPassed = useCallback((upTo: number) => {
    for (let k = 0; k <= upTo && k < items.length; k++) passed.current.add(items[k]!.id);
  }, [items]);
  // First card on screen counts as seen.
  useEffect(() => { if (items[0] && passed.current.size === 0) passed.current.add(items[0].id); }, [items]);
  let newCount = 0;
  for (let k = 0; k < index && k < items.length; k++) if (!passed.current.has(items[k]!.id)) newCount++;

  const latestItems = useRef(items);
  latestItems.current = items;
  // Going to the newest story ("N new stories", tab/logo tap, "Back to latest") answers the
  // "Continue where you left off" offer too: the reader chose the new stories.
  const goTop = useCallback(() => {
    setPlaceDone(true);
    list.current?.scrollToOffset({ offset: 0, animated: true });
    setIndex(0);
    currentId.current = items[0]?.id ?? null;
    if (items[0]) { topSeenId.current = items[0].id; passed.current.add(items[0].id); }
  }, [items]);

  // Pull to refresh happens on the first card, so the list is already at the top: no scroll animation
  // afterwards (it fought the spinner closing and made the card jump). The spinner stays at least a
  // moment so it doesn't flicker on a fast connection.
  const onRefresh = useCallback(async () => {
    setPulling(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const started = Date.now();
    await query.refetch().catch(() => {});
    const wait = 700 - (Date.now() - started);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    setPulling(false);
    setIndex(0);
    const top = latestItems.current[0]; // the refreshed list, not the one from before the pull
    currentId.current = top?.id ?? null;
    if (top) { topSeenId.current = top.id; passed.current.add(top.id); }
  }, [query]);

  // Rotation (tablets) or a split-screen resize changes the card height: snap back onto the same card.
  const lastH = useRef(h);
  useEffect(() => {
    if (!h || h === lastH.current) return;
    lastH.current = h;
    requestAnimationFrame(() => {
      list.current?.scrollToOffset({ offset: index * h, animated: false });
      scrollY.setValue(index * h);
    });
  }, [h]); // eslint-disable-line react-hooks/exhaustive-deps

  // Tab tapped again (or the logo): back to the newest story and check for new ones, like pull-to-refresh.
  const lastSignal = useRef(topSignal);
  useEffect(() => {
    if (topSignal === lastSignal.current) return;
    lastSignal.current = topSignal;
    Haptics.selectionAsync().catch(() => {});
    goTop();
    query.refetch().catch(() => {});
  }, [topSignal, goTop, query]);

  const onSettled = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!h) return;
    const i = Math.max(0, Math.min(items.length, Math.round(e.nativeEvent.contentOffset.y / h)));
    currentId.current = items[i]?.id ?? currentId.current;
    markPassed(i);
    remember(items[i]);
    // Reached the old spot, or swiped on to read the newer stories instead: either way the offer is answered.
    // (Also covers swiping before the old spot has loaded, so the pill never pops up mid-reading.)
    if ((place && i >= placeIdx && placeIdx >= 0) || i !== index) setPlaceDone(true);
    // Back at the top: the newest story has now been seen.
    if (i === 0 && items[0]) topSeenId.current = items[0].id;
    if (i !== index) {
      setIndex(i);
      Haptics.selectionAsync().catch(() => {});
    }
  };

  if (following && follows.loaded && names.length === 0) return <FollowingEmpty />;
  if (query.isPending) {
    return <Centered><ActivityIndicator size="large" color={t.isDark ? BRAND.lime : BRAND.navy} /><Text style={[s.msg, { color: t.textMuted }]}>Loading the latest market news…</Text></Centered>;
  }
  if (query.isError && items.length === 0) {
    return (
      <Centered>
        <Ionicons name="cloud-offline-outline" size={48} color={t.textMuted} />
        <Text style={[s.msg, { color: t.text }]}>Couldn't load news</Text>
        <Text style={[s.sub, { color: t.textMuted }]}>Check your internet connection and try again.</Text>
        <Pressable style={s.btn} onPress={() => query.refetch()}><Text style={s.btnText}>Try again</Text></Pressable>
      </Centered>
    );
  }

  return (
    <View style={{ flex: 1 }} onLayout={(e) => { const v = Math.round(e.nativeEvent.layout.height); if (v > 0) setH(v); }}>
      {query.isError && (
        <View style={[s.offline, { backgroundColor: t.tabIdle }]}>
          <Ionicons name="cloud-offline-outline" size={14} color={t.textMuted} />
          <Text style={[s.offlineText, { color: t.textMuted }]}>Offline · showing saved stories</Text>
        </View>
      )}
      {h === 0 && (
        <Centered><ActivityIndicator color={t.isDark ? BRAND.lime : BRAND.navy} /></Centered>
      )}
      {h > 0 && (
        <Animated.FlatList
          ref={list as unknown as React.Ref<FlatList<Story>>}
          data={items}
          keyExtractor={(s: Story) => s.id}
          extraData={`${index}-${visible}`}
          renderItem={({ item, index: i }: { item: Story; index: number }) => (
            <StackedCard index={i} height={h} scrollY={scrollY} last={i === items.length - 1}>
              <NewsCard story={item} showCategory={category === null || following} tourAnchor={category === null && i === 0} active={visible && i === index} tabVisible={visible} />
            </StackedCard>
          )}
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: Platform.OS !== 'web' })}
          scrollEventThrottle={16}
          removeClippedSubviews={false}
          CellRendererComponent={StackedCell}
          getItemLayout={(_: unknown, i: number) => ({ length: h, offset: h * i, index: i })}
          snapToInterval={h}
          snapToAlignment="start"
          decelerationRate="fast"
          disableIntervalMomentum
          showsVerticalScrollIndicator={false}
          onMomentumScrollEnd={onSettled}
          onScrollEndDrag={(e) => { if (Math.abs(e.nativeEvent.velocity?.y ?? 0) < 0.05) onSettled(e); }}
          refreshControl={<RefreshControl refreshing={pulling} onRefresh={onRefresh} tintColor={t.isDark ? BRAND.lime : BRAND.navy} colors={[BRAND.navy]} />}
          onEndReached={() => { if (query.hasNextPage && !query.isFetchingNextPage) query.fetchNextPage(); }}
          onEndReachedThreshold={3}
          initialNumToRender={3}
          maxToRenderPerBatch={3}
          windowSize={5}
          ListEmptyComponent={
            <View style={{ height: h, backgroundColor: t.bg }}>
              <Centered>
                <Ionicons name={following ? 'star-outline' : 'newspaper-outline'} size={48} color={t.textMuted} />
                <Text style={[s.msg, { color: t.text }]}>{following ? 'No recent news about your companies' : 'No stories here yet'}</Text>
                <Text style={[s.sub, { color: t.textMuted }]}>
                  {following ? `Following: ${names.slice(0, 5).join(', ')}${names.length > 5 ? '…' : ''}. We'll alert you when there is news.` : 'Pull down to refresh, or check back in a few minutes.'}
                </Text>
              </Centered>
            </View>
          }
          ListFooterComponent={
            items.length > 0 ? (
              <View style={{ height: h, backgroundColor: t.bg }}>
                <Centered>
                  {query.hasNextPage || query.isFetchingNextPage ? (
                    <ActivityIndicator size="large" color={t.isDark ? BRAND.lime : BRAND.navy} />
                  ) : (
                    <>
                      <Ionicons name="checkmark-done-circle" size={56} color={BRAND.lime} />
                      <Text style={[s.msg, { color: t.text }]}>You're all caught up!</Text>
                      <Text style={[s.sub, { color: t.textMuted }]}>New stories arrive every few minutes.</Text>
                      <Pressable style={s.btn} onPress={goTop}><Text style={s.btnText}>Back to latest</Text></Pressable>
                      {!following && <FollowSuggestions />}
                    </>
                  )}
                </Centered>
              </View>
            ) : undefined
          }
        />
      )}
      {showContinue && (
        <Pressable style={[s.continuePill, newCount > 0 && index > 0 && { top: 54 }]} onPress={goToPlace} accessibilityRole="button" accessibilityLabel="Continue where you left off">
          <Ionicons name="arrow-down" size={15} color={BRAND.navy} />
          <Text style={s.continueText}>Continue where you left off</Text>
          <Pressable onPress={() => dismissReadingPlaces()} hitSlop={10} accessibilityLabel="Dismiss">
            <Ionicons name="close" size={15} color={BRAND.navy} />
          </Pressable>
        </Pressable>
      )}
      {newCount > 0 && index > 0 && (
        <Pressable style={s.newPill} onPress={goTop}>
          <Ionicons name="arrow-up" size={14} color="#fff" />
          <Text style={s.newPillText}>{newCount === 1 ? '1 new story' : `${newCount} new stories`}</Text>
        </Pressable>
      )}
    </View>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <View style={s.centered}>{children}</View>;
}

const s = StyleSheet.create({
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 8 },
  msg: { fontSize: 17, fontWeight: '700', textAlign: 'center', marginTop: 8 },
  sub: { fontSize: 14, textAlign: 'center' },
  btn: { marginTop: 14, backgroundColor: BRAND.navy, paddingHorizontal: 22, paddingVertical: 12, borderRadius: 12 },
  btnText: { color: '#fff', fontWeight: '700' },
  offline: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginHorizontal: 14, borderRadius: 10, paddingVertical: 5 },
  offlineText: { fontSize: 12, fontWeight: '600' },
  newPill: { position: 'absolute', top: 8, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: BRAND.navy, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, elevation: 4, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } },
  newPillText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  continuePill: { position: 'absolute', top: 8, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: BRAND.lime, paddingLeft: 14, paddingRight: 12, paddingVertical: 9, borderRadius: 22, elevation: 5, shadowColor: '#000', shadowOpacity: 0.22, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
  continueText: { color: BRAND.navy, fontWeight: '800', fontSize: 13.5 },
});
