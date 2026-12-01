import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fetchTrending } from '../lib/api';
import { useOpenSearch } from '../lib/openSearch';
import { BRAND, useTheme } from '../theme';
import { FollowButton } from './FollowButton';

/** Short "follow companies" box: how it works, three companies in the news, and a link to Search. */
export function FollowSuggestions() {
  const t = useTheme();
  const openSearch = useOpenSearch();
  const trending = useQuery({ queryKey: ['trending'], queryFn: ({ signal }) => fetchTrending(signal), staleTime: 5 * 60_000 });
  const accent = t.isDark ? BRAND.lime : BRAND.navy;
  return (
    <View style={[s.box, { backgroundColor: t.card, borderColor: t.border }]}>
      <Text style={[s.title, { color: t.text }]}>⭐ Follow companies you care about</Text>
      <Text style={[s.sub, { color: t.textMuted }]}>Get their news in a Following tab and an alert when something happens.</Text>
      {(trending.data ?? []).slice(0, 3).map((c) => (
        <View key={c.name} style={[s.row, { borderTopColor: t.border }]}>
          <Text style={[s.name, { color: t.text }]} numberOfLines={1}>{c.name}</Text>
          <FollowButton company={{ name: c.name, symbol: c.symbol ?? null }} small />
        </View>
      ))}
      <Pressable onPress={() => openSearch('')} style={({ pressed }) => [s.find, pressed && { opacity: 0.7 }]} hitSlop={6}>
        <Ionicons name="search" size={15} color={accent} />
        <Text style={[s.findText, { color: accent }]}>Find another company</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  box: { alignSelf: 'stretch', borderRadius: 16, borderWidth: 1, padding: 14, marginTop: 22, gap: 2 },
  title: { fontSize: 15.5, fontWeight: '800' },
  sub: { fontSize: 13, lineHeight: 18, marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth },
  name: { flex: 1, fontSize: 14.5, fontWeight: '700' },
  find: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'center', paddingTop: 10 },
  findText: { fontWeight: '800', fontSize: 14 },
});
