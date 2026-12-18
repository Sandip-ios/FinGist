import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';
import { Text } from './AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBookmarks } from '../lib/bookmarks';
import { OpenSearchContext } from '../lib/openSearch';
import { noteActiveDay } from '../lib/ratePrompt';
import { useTour, useTourRef } from '../lib/tour';
import type { RegionFilter } from '../lib/types';
import { BRAND, useTheme } from '../theme';
import { fetchStory } from '../lib/api';
import { useAlerts, useAlertTaps } from '../lib/alerts';
import type { Story } from '../lib/types';
import { MoreSheet } from './MoreSheet';
import { StoryViewer } from './StoryViewer';
import { TourOverlay } from './TourOverlay';
import { UpdatePrompts } from './UpdatePrompts';
import { markBreak } from '../lib/readingPlace';
import { CategoryFeed } from './CategoryFeed';
import { FilterBar, visibleTabs } from './FilterBar';
import { useFollows } from '../lib/follows';
import { Pager, type PagerHandle } from './Pager';
import { SavedSheet } from './SavedSheet';
import { SearchScreen } from './SearchScreen';

export function FeedScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [region, setRegion] = useState<RegionFilter>('all');
  const follows = useFollows();
  const hasFollows = follows.list.length > 0;
  const tabs = useMemo(() => visibleTabs(hasFollows), [hasFollows]);
  // The open tab is kept by id, so it stays the same when the Following tab appears or disappears.
  const [tabId, setTabId] = useState<string | null>(null);
  const tab = Math.max(0, tabs.findIndex((c) => c.id === tabId));
  const setTab = useCallback((i: number) => setTabId(tabs[i]?.id ?? null), [tabs]);
  const [moreOpen, setMoreOpen] = useState(false);
  const [alertStory, setAlertStory] = useState<Story[] | null>(null);
  const [savedOpen, setSavedOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState<{ q: string; n: number } | undefined>(undefined);
  // Company tags on cards open Search for that company (also from alert and search cards).
  const openSearch = useCallback((q: string) => {
    const show = () => {
      setSearchQuery((prev) => ({ q, n: (prev?.n ?? 0) + 1 }));
      setSearchOpen(true);
    };
    // iOS cannot open one full-screen view while another is closing, so wait for the alert card to close.
    setAlertStory((open) => { if (open) setTimeout(show, 450); else show(); return null; });
  }, []);
  const pager = useRef<PagerHandle>(null);
  const { saved } = useBookmarks();
  // After the app has been in the background for a while, rebuild the news area and start from the
  // newest story. Long background periods can leave iOS pages undrawn (blank screen).
  const [resumeKey, setResumeKey] = useState(0);
  const backgroundAt = useRef<number | null>(null);
  useEffect(() => {
    void noteActiveDay();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void noteActiveDay();
      if (state === 'background') backgroundAt.current = Date.now();
      if (state === 'active' && backgroundAt.current && Date.now() - backgroundAt.current > 60_000) { markBreak(); setResumeKey((k) => k + 1); }
      if (state === 'active') backgroundAt.current = null;
    });
    return () => sub.remove();
  }, []);
  const tour = useTour();
  const alerts = useAlerts();
  // First launch: after the intro, ask for notification permission, then start the app tour.
  useEffect(() => {
    const id = setTimeout(() => {
      alerts.firstRunPermission().finally(() => tour.allowFirstRun());
    }, 2200);
    return () => clearTimeout(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const tourPending = useRef(false);
  const searchTourRef = useTourRef('search');
  const followTourRef = useTourRef('following');
  // Tour: with no companies followed yet, the "Follow your companies" tip points at Search.
  const searchRef = useCallback((n: Parameters<typeof searchTourRef>[0]) => { searchTourRef(n); if (!hasFollows) followTourRef(n); }, [searchTourRef, followTourRef, hasFollows]);
  const savedRef = useTourRef('saved');
  const searchSavedRef = useTourRef('searchSaved');
  const menuRef = useTourRef('menu');

  // Tapping a news alert opens that story.
  const openStory = useCallback((id: string) => {
    fetchStory(id).then((st) => { if (st) setAlertStory([st]); }).catch(() => {});
  }, []);
  useAlertTaps(openStory);

  // Tapping the tab you are already on (or the FinGist logo) goes back to the newest story and refreshes.
  const [topTap, setTopTap] = useState<{ tab: number; n: number }>({ tab: -1, n: 0 });
  const backToTop = (i: number) => setTopTap((p) => ({ tab: i, n: p.n + 1 }));
  const selectTab = (i: number) => {
    if (i === tab) { backToTop(i); return; }
    setTab(i);
    pager.current?.setPage(i);
  };
  const openTabById = (id: string | null) => selectTab(Math.max(0, tabs.findIndex((c) => c.id === id)));

  return (
    <OpenSearchContext.Provider value={openSearch}>
    <View style={[s.root, { backgroundColor: t.bg, paddingTop: insets.top }]}>
      <View style={s.header}>
        <Pressable onPress={() => backToTop(tab)} accessibilityRole="button" accessibilityLabel="Back to the latest news">
          <Text style={[s.logo, { color: t.isDark ? '#fff' : BRAND.navy }]}>
            Fin<Text style={{ color: t.isDark ? BRAND.lime : '#5fa80f' }}>Gist</Text>
          </Text>
          <Text style={[s.date, { color: t.textMuted }]}>{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</Text>
        </Pressable>
        <View style={s.headerIcons}>
          <View ref={searchSavedRef} collapsable={false} style={s.headerIcons}>
          <Pressable ref={searchRef} onPress={() => setSearchOpen(true)} hitSlop={10} accessibilityLabel="Search news">
            <Ionicons name="search" size={24} color={t.text} />
          </Pressable>
          <Pressable ref={savedRef} onPress={() => setSavedOpen(true)} hitSlop={10} accessibilityLabel={`Saved stories (${saved.length})`}>
            <Ionicons name={saved.length ? 'bookmarks' : 'bookmarks-outline'} size={23} color={t.text} />
            {saved.length > 0 && (
              <View style={[s.badge, { backgroundColor: t.isDark ? BRAND.lime : BRAND.navy }]}>
                <Text style={[s.badgeText, { color: t.isDark ? '#0b1222' : '#fff' }]}>{saved.length > 99 ? '99+' : saved.length}</Text>
              </View>
            )}
          </Pressable>
          </View>
          <Pressable ref={menuRef} onPress={() => setMoreOpen(true)} hitSlop={10} accessibilityLabel="More: alerts, share, feedback, terms, privacy">
            <Ionicons name="menu" size={27} color={t.text} />
          </Pressable>
        </View>
      </View>

      <FilterBar tabs={tabs} region={region} tab={tab} onRegion={setRegion} onTab={selectTab} />

      <View style={{ flex: 1, paddingBottom: insets.bottom }}>
        {/* Swipe left/right to change category; up/down for the next story. */}
        <Pager key={`${resumeKey}-${tabs.length}`} ref={pager} initialPage={tab} onPageSelected={setTab}>
          {tabs.map((c, i) => (
            <View key={c.id ?? 'top'} collapsable={false} style={{ flex: 1 }}>
              {Math.abs(i - tab) <= 1 ? <CategoryFeed key={`${region}-${resumeKey}`} region={region} category={c.id} topSignal={topTap.tab === i ? topTap.n : 0} visible={i === tab} /> : null}
            </View>
          ))}
        </Pager>

      </View>

      <MoreSheet
        visible={moreOpen}
        onClose={() => setMoreOpen(false)}
        onShowTour={() => {
          // Start only after the More sheet has fully closed: while it animates, iOS shows the
          // screen behind it shrunk, so positions measured then would be wrong.
          tourPending.current = true;
          setMoreOpen(false);
          selectTab(0);
          setTimeout(() => { if (tourPending.current) { tourPending.current = false; tour.start(); } }, 1200);
        }}
        onDismiss={() => { if (tourPending.current) { tourPending.current = false; setTimeout(tour.start, 250); } }}
      />
      <TourOverlay />
      <UpdatePrompts />
      <StoryViewer stories={alertStory} start={0} title="Breaking news" onClose={() => setAlertStory(null)} />
      <SavedSheet visible={savedOpen} onClose={() => setSavedOpen(false)} />
      <SearchScreen visible={searchOpen} onClose={() => { setSearchOpen(false); setSearchQuery(undefined); }} onOpenTab={openTabById} initialQuery={searchQuery} />
    </View>
    </OpenSearchContext.Provider>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 6, paddingBottom: 4 },
  date: { fontSize: 12, fontWeight: '600', marginTop: -2 },
  logo: { fontSize: 27, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.5 },
  headerIcons: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  badge: { position: 'absolute', top: -6, right: -9, minWidth: 17, height: 17, borderRadius: 9, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontSize: 10, fontWeight: '800' },
});
