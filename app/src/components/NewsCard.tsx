import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import * as WebBrowser from 'expo-web-browser';
import { useLayout } from '../lib/layout';
import { memo, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type HostInstance, type LayoutChangeEvent } from 'react-native';
import { Text } from './AppText';
import { useBookmarks } from '../lib/bookmarks';
import { useOpenSearch } from '../lib/openSearch';
import { useTour } from '../lib/tour';
import { TimeAgo } from './TimeAgo';
import { RELATED_HEAD_H, RELATED_MORE_H, RELATED_ROW_H, RelatedList } from './RelatedList';
import { markSeen } from '../lib/seenStories';
import { markRead, useReadAt } from '../lib/readStories';
import { useSeenWhenHidden, useTipUnseen, markTipSeen } from '../lib/oneTimeTips';
import { useShareStory } from '../lib/shareStory';
import type { Story } from '../lib/types';
import { BRAND, categoryMeta, RELEVANCE, SENTIMENT, sourceColor, useTheme, type Theme } from '../theme';

interface Props {
  story: Story;
  /** Category label on the photo; only needed in "Top stories" (category tabs already show it). */
  showCategory?: boolean;
  /** The first card of Top stories is used by the first-launch tour. */
  tourAnchor?: boolean;
  /** This card is the one on screen (lists pass it; a single card is always active). */
  active?: boolean;
  /** false while the card's tab is loaded in the background (not on screen). */
  tabVisible?: boolean;
}

function NewsCardImpl({ story, showCategory = true, tourAnchor = false, active = true, tabVisible = true }: Props) {
  const tour = useTour();
  const anchor = (id: 'card' | 'readMore' | 'actions' | 'cardActions') => (tourAnchor ? (r: HostInstance | null) => tour.register(id, r) : undefined);
  const t = useTheme();
  const s = styles(t);
  const bookmarks = useBookmarks();
  const openSearch = useOpenSearch();
  const saved = bookmarks.isSaved(story.id);
  const cat = categoryMeta(story.category);
  const sentiment = story.sentiment ? SENTIMENT[story.sentiment] : null;
  const relevance = story.relevance ? RELEVANCE[story.relevance] : null;
  const { height: screenH, width: screenW } = useWindowDimensions();
  const related = story.related ?? [];
  const hasRelated = related.length > 0;
  // Photo scales with the screen so the text still fits on small phones; a bit shorter when related headlines are listed.
  // Tablets: a wider column gets a taller photo and slightly larger text (see layout.ts).
  const { tablet, wide, columnW } = useLayout();
  const bigText = tablet && (screenH >= 900 || wide); // tall portrait tablet, or landscape where the text has its own half
  const fullPhotoH = Math.round(Math.min(tablet ? Math.max(250, Math.min(360, columnW * 0.5)) : 250, Math.max(150, screenH * 0.27)));
  // Landscape tablet: the photo sits beside the story (full card height), so it takes no height from the text.
  const basePhotoH = wide ? 0 : story.image ? (hasRelated ? Math.max(120, Math.round(fullPhotoH * 0.7)) : fullPhotoH) : hasRelated ? 120 : 140;

  // "More on this story": show as many headlines (up to 3) as fit under the summary; the rest open inside the card.
  const [expanded, setExpanded] = useState(false);
  // Height of photo + body together (does not change when the photo is resized), and of headline + summary + labels.
  const [stackH, setStackH] = useState(0);
  const [topH, setTopH] = useState(0);
  const [seenAt, setSeenAt] = useState<number | undefined>(undefined);
  useEffect(() => { setExpanded(false); }, [story.id]);
  const groupKey = story.group ?? story.id;
  useEffect(() => {
    if (!hasRelated) return;
    let live = true;
    markSeen(groupKey).then((t0) => { if (live) setSeenAt(t0); }).catch(() => {});
    return () => { live = false; };
  }, [groupKey, hasRelated]);
  const measured = stackH > 0 && topH > 0;
  // Space left under the headline, summary and labels for a given photo height (body top padding 14, list top 21).
  const roomFor = (ph: number) => stackH - ph - 14 - topH - 21;
  // Phones list up to 3 headlines; tablets have room for more before "Show more" is needed.
  const maxRows = tablet ? 6 : 3;
  const wanted = Math.min(related.length, maxRows);
  const rowsFor = (ph: number) => {
    if (!hasRelated || !measured) return 0;
    const fit = (withMore: boolean) => Math.floor((roomFor(ph) - RELATED_HEAD_H - (withMore ? RELATED_MORE_H : 0)) / RELATED_ROW_H);
    if (wanted === related.length && fit(false) >= wanted) return wanted;
    return Math.max(0, Math.min(maxRows, fit(true)));
  };
  // Every grouped card shows the list: if not even one headline fits, the photo gets shorter (down to MIN_PHOTO_H).
  let photoH = basePhotoH;
  if (!wide && hasRelated && measured && rowsFor(photoH) === 0) {
    const need = RELATED_HEAD_H + RELATED_ROW_H + (related.length > 1 ? RELATED_MORE_H : 0);
    photoH = Math.max(MIN_PHOTO_H, Math.min(basePhotoH, basePhotoH - (need - roomFor(basePhotoH))));
  }
  const showRows = rowsFor(photoH);
  const listFits = hasRelated && showRows > 0;
  // Last resort (very long story on a small phone): a slim bar above the buttons opens the list instead.
  const compactBar = hasRelated && !expanded && measured && !listFits;
  const bannerH = expanded || wide ? 0 : photoH;
  const layoutRef = useRef({ bannerH, compactBar });
  layoutRef.current = { bannerH, compactBar };
  const onBodyLayout = (e: LayoutChangeEvent) => {
    if (expanded) return;
    const { bannerH: b, compactBar: bar } = layoutRef.current;
    const h = Math.round(e.nativeEvent.layout.height + b + (bar ? COMPACT_BAR_H : 0));
    setStackH((prev) => (Math.abs(prev - h) > 1 ? h : prev));
  };
  const total = Math.max(story.relatedCount ?? 0, related.length);
  // One-time tip on the first grouped card someone sees (mainly for people who did the tour before grouping existed).
  const tipUnseen = useTipUnseen('grouping');
  const showTip = tipUnseen && active && !tour.active && hasRelated && listFits && !expanded;
  useSeenWhenHidden('grouping', showTip);
  const bookmarkScale = useRef(new Animated.Value(1)).current;

  // "✓ Read" for stories read on an earlier visit to this card. While the card is on screen, reading it now does not
  // change it; swipe away and come back (or reopen the app) and it shows.
  const readTime = useReadAt(story.id);
  const [visitStart, setVisitStart] = useState(() => Date.now());
  useEffect(() => { if (active) setVisitStart(Date.now()); }, [active]);
  const wasRead = readTime !== undefined && (!active || readTime < visitStart);
  const openArticle = async () => {
    Haptics.selectionAsync().catch(() => {});
    markRead(story.id);
    await WebBrowser.openBrowserAsync(story.url, {
      controlsColor: BRAND.navy,
      toolbarColor: t.isDark ? '#0b1222' : '#ffffff',
      presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
      // Android: Chrome Custom Tab with the page title, its bar hides while reading.
      showTitle: true,
      enableBarCollapsing: true,
    }).catch(() => {});
  };

  const sharing = useShareStory(story);
  const share = () => {
    Haptics.selectionAsync().catch(() => {});
    void sharing.share();
  };


  const toggleBookmark = () => {
    Animated.sequence([
      Animated.spring(bookmarkScale, { toValue: 1.25, useNativeDriver: true, speed: 40, bounciness: 12 }),
      Animated.spring(bookmarkScale, { toValue: 1, useNativeDriver: true, speed: 30 }),
    ]).start();
    bookmarks.toggle(story);
  };

  // If the photo cannot load (offline, blocked), show the category design instead of an empty box.
  const [photoFailed, setPhotoFailed] = useState(false);
  useEffect(() => setPhotoFailed(false), [story.id]);
  // Android: a photo that finished loading while its whole tab was off screen can stay blank when the tab is
  // shown. Only for that case, draw the photo once more when the card comes on screen (from the phone's cache).
  // Cards further down a visible tab also load early, but they draw fine and must not be redrawn (it flickered).
  const tabVisibleRef = useRef(tabVisible);
  tabVisibleRef.current = tabVisible;
  const loadedHidden = useRef(false);
  const [photoTry, setPhotoTry] = useState(0);
  useEffect(() => { loadedHidden.current = false; setPhotoTry(0); }, [story.id]);
  useEffect(() => {
    if (active && loadedHidden.current) { loadedHidden.current = false; setPhotoTry((n) => n + 1); }
  }, [active]);
  const regionLabel = story.region === 'india' ? '🇮🇳 India' : story.region === 'global' ? '🌐 Global' : '🇮🇳 India · 🌐 Global';
  const official = story.kind === 'regulator' || story.kind === 'filing';

  return (
    <View style={[s.page, { backgroundColor: t.bg }]}>
      {sharing.hiddenImage}
      <View style={[s.card, wide && s.cardWide]} ref={anchor('card')} collapsable={false}>
        {/* Photo (or category colours) with labels on top; hidden while the full list of updates is open */}
        {(wide || !expanded) && <View style={[s.banner, wide ? s.bannerWide : { height: photoH }]}>
          {story.image && !photoFailed ? (
            <>
              <Image
                source={{ uri: story.image.url }}
                style={[StyleSheet.absoluteFill, { backgroundColor: story.image.color ?? cat.colors[1] }]}
                contentFit="cover"
                transition={photoTry ? 0 : 250}
                cachePolicy="memory-disk"
                accessible={false}
                key={photoTry}
                onLoad={() => { if (!tabVisibleRef.current) loadedHidden.current = true; }}
                onError={() => setPhotoFailed(true)}
              />
              <LinearGradient colors={['rgba(0,0,0,0.30)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.70)']} locations={[0, 0.4, 1]} style={StyleSheet.absoluteFill} />
            </>
          ) : (
            <LinearGradient colors={cat.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill}>
              <Ionicons name={cat.icon} size={110} color="rgba(255,255,255,0.08)" style={s.bannerBgIcon} />
            </LinearGradient>
          )}
          <View style={s.bannerTop}>
            {showCategory ? (
              <View style={s.glass}>
                <Ionicons name={cat.icon} size={13} color="#fff" />
                <Text style={s.glassText}>{cat.label}</Text>
              </View>
            ) : (
              <View />
            )}
            <View style={s.glass}>
              <Text style={s.glassText}>{regionLabel}</Text>
            </View>
          </View>
          <View style={s.bannerBottom}>
            <View style={[s.avatar, { backgroundColor: sourceColor(story.source) }]}>
              {official ? <Ionicons name="business" size={12} color="#fff" /> : <Text style={s.avatarText}>{story.source.charAt(0)}</Text>}
            </View>
            <Text style={s.source} numberOfLines={1}>{story.source}</Text>
            <Text style={s.dot}>•</Text>
            <Text style={s.time} numberOfLines={1}><TimeAgo ms={story.publishedAt} /></Text>
            {wasRead || (story.updated && hasRelated) ? (
              <View style={s.bannerTags}>
                {wasRead ? (
                  <View style={s.readTag} accessibilityLabel="You have read this story">
                    <Ionicons name="checkmark-done" size={13} color="#fff" />
                    {story.updated && hasRelated && screenW < 360 ? null : <Text style={s.readTagText}>Read</Text>}
                  </View>
                ) : null}
                {story.updated && hasRelated ? (
                  <View style={s.updated} accessibilityLabel="Updated with a new development">
                    <Text style={s.updatedText}>UPDATED</Text>
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        </View>}

        <View style={{ flex: 1 }}>
        {/* Headline, summary and labels; with the list of updates open, the card scrolls */}
        <BodyFrame expanded={expanded} style={s.body} onLayout={onBodyLayout}>
          <View onLayout={(e) => setTopH(e.nativeEvent.layout.height)}>
          {expanded && (
            <Text style={s.expandedMeta} numberOfLines={1}>
              {story.source} · <TimeAgo ms={story.publishedAt} />{story.updated ? '  ·  UPDATED' : ''}{wasRead ? '  ·  ✓ Read' : ''}
            </Text>
          )}
          <Text style={[s.title, bigText && s.titleBig]} accessibilityRole="header" numberOfLines={5}>{story.title}</Text>
          {story.summary ? (
            <Text style={[s.summary, bigText && s.summaryBig]}>{story.summary}</Text>
          ) : (
            <Text style={s.noSummary}>Summary not available for this story. Tap “Read full story” for the article.</Text>
          )}
          <View style={s.pills}>
            {sentiment && (
              <View style={[s.pill, { backgroundColor: t.isDark ? sentiment.bgDark : sentiment.bg }]}>
                <Ionicons name={sentiment.icon} size={13} color={sentiment.color} />
                <Text style={[s.pillText, { color: t.isDark ? '#e2e8f0' : sentiment.color }]}>{sentiment.label}</Text>
              </View>
            )}
            {relevance && (
              <View style={[s.pill, { backgroundColor: t.tabIdle }]}>
                <View style={s.dots}>
                  {[1, 2, 3].map((d) => (
                    <View key={d} style={[s.dotBar, { height: 4 + d * 3, backgroundColor: d <= relevance.dots ? (t.isDark ? BRAND.lime : BRAND.navy) : t.border }]} />
                  ))}
                </View>
                <Text style={[s.pillText, { color: t.textMuted }]}>{relevance.label}</Text>
              </View>
            )}
            {story.companies.map((c) => (
              <Pressable
                key={c.name}
                onPress={() => { Haptics.selectionAsync().catch(() => {}); openSearch(c.name); }}
                style={({ pressed }) => [s.pill, s.ticker, pressed && { opacity: 0.7 }]}
                accessibilityRole="button"
                accessibilityLabel={`More news about ${c.name}`}
              >
                <Text style={s.tickerText} numberOfLines={1}>{c.symbol ?? c.name}</Text>
                {c.symbol && c.exchange ? <Text style={s.tickerEx}>{c.exchange}</Text> : null}
                <Ionicons name="chevron-forward" size={12} color={t.chipText} />
              </Pressable>
            ))}
          </View>
          </View>
          {hasRelated && (expanded || listFits) && (
            <RelatedList items={related} total={total} show={showRows} expanded={expanded} onToggle={() => setExpanded((v) => !v)} seenAt={seenAt} tip={showTip ? () => markTipSeen('grouping') : undefined} />
          )}
        </BodyFrame>

        {compactBar && (
          <Pressable
            onPress={() => { Haptics.selectionAsync().catch(() => {}); setExpanded(true); }}
            style={({ pressed }) => [s.moreBar, pressed && { opacity: 0.7 }]}
            accessibilityRole="button"
            accessibilityLabel={`${total} more ${total === 1 ? 'update' : 'updates'} on this story`}
          >
            <Ionicons name="layers-outline" size={16} color={t.chipText} />
            <Text style={s.moreBarText} numberOfLines={1}>
              +{total} more {total === 1 ? 'update' : 'updates'}
              <Text style={s.moreBarSources}>  ·  {[...new Set(related.map((r) => r.source))].slice(0, 3).join(', ')}</Text>
            </Text>
            <Ionicons name="chevron-forward" size={16} color={t.chipText} />
          </Pressable>
        )}

        {/* Actions */}
        <View style={s.footer} ref={anchor('cardActions')} collapsable={false}>
          <Pressable ref={anchor('readMore')} onPress={openArticle} style={({ pressed }) => [s.readMore, pressed && { transform: [{ scale: 0.98 }], opacity: 0.92 }]} accessibilityRole="link" accessibilityLabel={`Read full story at ${story.source}`}>
            <Text style={s.readMoreText} numberOfLines={1}>Read full story</Text>
            <Ionicons name="arrow-forward" size={18} color="#fff" />
          </Pressable>
          <View ref={anchor('actions')} collapsable={false} style={s.actions}>
          <Pressable onPress={toggleBookmark} hitSlop={8} style={({ pressed }) => [s.iconBtn, pressed && { opacity: 0.7 }]} accessibilityLabel={saved ? 'Remove bookmark' : 'Bookmark story'}>
            <Animated.View style={{ transform: [{ scale: bookmarkScale }] }}>
              <Ionicons name={saved ? 'bookmark' : 'bookmark-outline'} size={21} color={saved ? (t.isDark ? BRAND.lime : BRAND.navy) : t.text} />
            </Animated.View>
          </Pressable>
          <Pressable onPress={share} hitSlop={8} style={({ pressed }) => [s.iconBtn, pressed && { opacity: 0.7 }]} accessibilityLabel="Share story">
            {sharing.busy ? <ActivityIndicator color={t.text} /> : <Ionicons name="share-social-outline" size={21} color={t.text} />}
          </Pressable>
          </View>
        </View>
        </View>
      </View>

      <View style={s.below}>
        <Text style={s.belowText} numberOfLines={1}>Summary by FinGist · Source: {story.source} · Not investment advice</Text>
        {story.image && !photoFailed && (
          <Pressable onPress={() => WebBrowser.openBrowserAsync(story.image!.photographerUrl).catch(() => {})} hitSlop={6} accessibilityRole="link">
            <Text style={s.belowText} numberOfLines={1}>Representative image · Photo: {story.image.photographer} / {story.image.providerName}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

export const NewsCard = memo(NewsCardImpl);

/** Shortest photo on a card with related headlines (still shows the source and time). */
const MIN_PHOTO_H = 96;
/** The slim "+N more updates" bar with its top margin. */
const COMPACT_BAR_H = 44;

/** The card body: a plain box normally, a scroll view while the full list of updates is open. */
function BodyFrame({ expanded, style, onLayout, children }: { expanded: boolean; style: object; onLayout: (e: LayoutChangeEvent) => void; children: React.ReactNode }) {
  if (!expanded) return <View style={style} onLayout={onLayout}>{children}</View>;
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={[style, { flex: undefined, paddingBottom: 12 }]} nestedScrollEnabled showsVerticalScrollIndicator={false}>
      {children}
    </ScrollView>
  );
}

const styles = (t: Theme) =>
  StyleSheet.create({
    page: { flex: 1, paddingHorizontal: 12, paddingTop: 4, paddingBottom: 4 },
    card: {
      flex: 1,
      backgroundColor: t.card,
      borderRadius: 26,
      overflow: 'hidden',
      shadowColor: '#0b1530',
      shadowOpacity: t.isDark ? 0 : 0.07,
      shadowRadius: 20,
      shadowOffset: { width: 0, height: 8 },
      elevation: 2,
      borderWidth: t.isDark ? 1 : 0,
      borderColor: t.border,
    },
    banner: { padding: 14, justifyContent: 'space-between', overflow: 'hidden' },
    bannerBgIcon: { position: 'absolute', right: -14, bottom: -24 },
    bannerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    glass: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(15,23,42,0.45)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.25)' },
    glassText: { color: '#fff', fontWeight: '700', fontSize: 12 },
    bannerBottom: { flexDirection: 'row', alignItems: 'center', gap: 7 },
    avatar: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.85)' },
    avatarText: { color: '#fff', fontWeight: '800', fontSize: 11 },
    source: { color: '#fff', fontSize: 14, fontWeight: '700', flexShrink: 1, textShadowColor: 'rgba(0,0,0,0.4)', textShadowRadius: 4 },
    dot: { color: 'rgba(255,255,255,0.7)', fontSize: 12 },
    time: { color: 'rgba(255,255,255,0.9)', fontSize: 13, fontWeight: '500' , flexShrink: 0},
    body: { flex: 1, paddingHorizontal: 18, paddingTop: 14, overflow: 'hidden' },
    title: { color: t.text, fontSize: 20.5, lineHeight: 27, fontWeight: '800', letterSpacing: -0.3 },
    summary: { color: t.textBody, fontSize: 16, lineHeight: 25, marginTop: 10, letterSpacing: 0.05 },
    cardWide: { flexDirection: 'row' },
    bannerWide: { width: '44%' },
    titleBig: { fontSize: 24, lineHeight: 31 },
    summaryBig: { fontSize: 18.5, lineHeight: 29 },
    noSummary: { color: t.textMuted, fontSize: 15, lineHeight: 22, marginTop: 10, fontStyle: 'italic' },
    pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 14 },
    pill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14, maxWidth: '70%' },
    pillText: { fontSize: 12.5, fontWeight: '700' },
    dots: { flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
    dotBar: { width: 3, borderRadius: 1.5 },
    ticker: { backgroundColor: t.chip },
    tickerText: { color: t.chipText, fontWeight: '800', fontSize: 12.5, flexShrink: 1 },
    tickerEx: { color: t.textMuted, fontSize: 10, fontWeight: '700' },
    moreBar: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 14, marginTop: 6, paddingHorizontal: 12, height: COMPACT_BAR_H - 6, borderRadius: 12, backgroundColor: t.chip },
    moreBarText: { flex: 1, color: t.chipText, fontSize: 13.5, fontWeight: '800' },
    moreBarSources: { color: t.textMuted, fontWeight: '600', fontSize: 12.5 },
    // "Read" and "UPDATED" sit together at the right edge of the photo, same height, side by side.
    bannerTags: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 8, flexShrink: 0 },
    readTag: { height: 22, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(15,23,42,0.55)', paddingHorizontal: 8, borderRadius: 11, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.3)' },
    readTagText: { color: '#fff', fontSize: 11, fontWeight: '800', includeFontPadding: false },
    updated: { height: 22, justifyContent: 'center', backgroundColor: BRAND.lime, paddingHorizontal: 8, borderRadius: 11 },
    updatedText: { color: '#0b1530', fontSize: 10.5, fontWeight: '800', letterSpacing: 0.3, includeFontPadding: false },
    expandedMeta: { color: t.textMuted, fontSize: 12.5, fontWeight: '700', marginBottom: 6 },
    footer: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingTop: 8, paddingBottom: 14 },
    readMore: { flex: 1, height: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: BRAND.navy, borderRadius: 25 },
    readMoreText: { color: '#fff', fontWeight: '700', fontSize: 15.5 },
    actions: { flexDirection: 'row', gap: 10 },
    iconBtn: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: t.tabIdle },
    below: { alignItems: 'center', paddingTop: 5, gap: 1 },
    belowText: { color: t.textMuted, fontSize: 10.5, textAlign: 'center' },
  });
