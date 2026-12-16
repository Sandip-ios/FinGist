import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet } from 'react-native';
import { Text } from './AppText';
import { useFollows, type FollowedCompany } from '../lib/follows';
import { BRAND, useTheme } from '../theme';

/** "☆ Follow" / "★ Following" pill for a company. */
export function FollowButton({ company, small }: { company: FollowedCompany; small?: boolean }) {
  const t = useTheme();
  const follows = useFollows();
  const on = follows.isFollowing(company.name);
  const accent = t.isDark ? BRAND.lime : BRAND.navy;
  return (
    <Pressable
      onPress={() => follows.toggle(company)}
      hitSlop={6}
      style={({ pressed }) => [
        s.btn,
        small && s.small,
        on ? { backgroundColor: 'transparent', borderColor: accent } : { backgroundColor: accent, borderColor: accent },
        pressed && { opacity: 0.8 },
      ]}
      accessibilityRole="button"
      accessibilityLabel={on ? `Unfollow ${company.name}` : `Follow ${company.name}`}
    >
      <Ionicons name={on ? 'star' : 'star-outline'} size={small ? 13 : 15} color={on ? accent : t.isDark ? '#0b1222' : '#fff'} />
      <Text style={[s.text, small && { fontSize: 12.5 }, { color: on ? accent : t.isDark ? '#0b1222' : '#fff' }]}>{on ? 'Following' : 'Follow'}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  btn: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1.5, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 7 },
  small: { paddingHorizontal: 10, paddingVertical: 5 },
  text: { fontWeight: '800', fontSize: 13.5 },
});
