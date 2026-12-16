import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from './AppText';
import { fetchTrending } from '../lib/api';
import { useOpenSearch } from '../lib/openSearch';
import { BRAND, useTheme } from '../theme';
import { FollowButton } from './FollowButton';

/** Following tab before any company is followed: what it does, plus companies in the news to follow with one tap. */
export function FollowingEmpty() {
  const t = useTheme();
  const openSearch = useOpenSearch();
  const trending = useQuery({ queryKey: ['trending', 2], queryFn: ({ signal }) => fetchTrending(signal), staleTime: 5 * 60_000 });
  const accent = t.isDark ? BRAND.lime : BRAND.navy;
  return (
    <ScrollView contentContainerStyle={s.wrap}>
      <View style={[s.badge, { backgroundColor: t.chip }]}><Ionicons name="star" size={30} color={accent} /></View>
      <Text style={[s.title, { color: t.text }]}>Follow your companies</Text>
      <Text style={[s.sub, { color: t.textMuted }]}>Their news appears here, and you get an alert when something happens to them.</Text>

      {(trending.data?.companies.length ?? 0) > 0 && (
        <View style={[s.list, { backgroundColor: t.card, borderColor: t.border }]}>
          <Text style={[s.head, { color: t.textMuted }]}>🔥 In the news today</Text>
          {trending.data!.companies.slice(0, 8).map((c, i) => (
            <View key={c.name} style={[s.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={[s.name, { color: t.text }]} numberOfLines={1}>{c.name}</Text>
                {c.symbol ? <Text style={[s.sym, { color: t.textMuted }]}>{c.symbol}</Text> : null}
              </View>
              <FollowButton company={{ name: c.name, symbol: c.symbol ?? null }} small />
            </View>
          ))}
        </View>
      )}

      <Pressable onPress={() => openSearch('')} style={({ pressed }) => [s.search, { borderColor: accent }, pressed && { opacity: 0.8 }]}>
        <Ionicons name="search" size={16} color={accent} />
        <Text style={[s.searchText, { color: accent }]}>Find a company</Text>
      </Pressable>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  wrap: { padding: 20, paddingTop: 28, alignItems: 'center', gap: 10 },
  badge: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: '900', marginTop: 4 },
  sub: { fontSize: 14.5, textAlign: 'center', lineHeight: 20, maxWidth: 320 },
  list: { alignSelf: 'stretch', borderRadius: 16, borderWidth: 1, marginTop: 10, paddingHorizontal: 14, paddingVertical: 6 },
  head: { fontSize: 12.5, fontWeight: '800', paddingVertical: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  name: { fontSize: 15, fontWeight: '700' },
  sym: { fontSize: 11.5, fontWeight: '700', marginTop: 1 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1.5, borderRadius: 22, paddingHorizontal: 18, paddingVertical: 10, marginTop: 8 },
  searchText: { fontWeight: '800', fontSize: 14.5 },
});
