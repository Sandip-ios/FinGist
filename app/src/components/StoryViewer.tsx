import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Animated, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Text } from './AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Story } from '../lib/types';
import { useTheme } from '../theme';
import { NewsCard } from './NewsCard';
import { useMarkReadAfter } from '../lib/readStories';
import { StackedCard } from './StackedCard';
import { StackedCell } from './StackedCell';
import { SwipeToClose } from './SwipeToClose';

/** Full-screen swipeable cards for a list of stories (search results, saved), starting at `start`. */
export function StoryViewer({ stories, start, title, onClose }: { stories: Story[] | null; start: number; title: string; onClose: () => void }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [h, setH] = useState(0);
  const scrollY = useRef(new Animated.Value(0)).current;
  const [index, setIndex] = useState(start);
  useEffect(() => setIndex(start), [start, stories]);
  useMarkReadAfter(stories && h > 0 ? stories[Math.min(index, stories.length - 1)]?.id : undefined);
  // Opening at a later story jumps there without a scroll event: start the card animation at that spot.
  useEffect(() => {
    if (stories && h > 0) scrollY.setValue(Math.min(start, stories.length - 1) * h);
  }, [stories, start, h, scrollY]);
  // Tablet rotated: stay on the same card at the new height.
  const list = useRef<{ scrollToOffset: (o: { offset: number; animated: boolean }) => void } | null>(null);
  const lastH = useRef(h);
  useEffect(() => {
    if (!h || !stories || h === lastH.current) return;
    const first = lastH.current === 0;
    lastH.current = h;
    if (first) return; // the first layout uses initialScrollIndex
    const i = Math.min(index, stories.length - 1);
    requestAnimationFrame(() => { list.current?.scrollToOffset({ offset: i * h, animated: false }); scrollY.setValue(i * h); });
  }, [h]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Modal visible={!!stories} animationType="slide" transparent statusBarTranslucent onRequestClose={onClose}>
      <SwipeToClose visible={!!stories} onClose={onClose}>
      <View style={[s.root, { backgroundColor: t.bg, paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <View style={s.header}>
          <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Back">
            <Ionicons name="chevron-back" size={28} color={t.text} />
          </Pressable>
          <Text style={[s.title, { color: t.text }]} numberOfLines={1}>{title}</Text>
          <View style={{ width: 28 }} />
        </View>
        <View style={{ flex: 1 }} onLayout={(e) => { const v = Math.round(e.nativeEvent.layout.height); if (v > 0) setH(v); }}>
          {stories && h > 0 && (
            <Animated.FlatList
              ref={list as never}
              data={stories}
              keyExtractor={(x: Story) => x.id}
              renderItem={({ item, index: i }: { item: Story; index: number }) => (
                <StackedCard index={i} height={h} scrollY={scrollY} last={i === stories.length - 1}>
                  <NewsCard story={item} active={i === Math.min(index, stories.length - 1)} />
                </StackedCard>
              )}
              getItemLayout={(_: unknown, i: number) => ({ length: h, offset: h * i, index: i })}
              initialScrollIndex={Math.min(start, stories.length - 1)}
              snapToInterval={h}
              snapToAlignment="start"
              decelerationRate="fast"
              disableIntervalMomentum
              showsVerticalScrollIndicator={false}
              onMomentumScrollEnd={(e) => { if (h) setIndex(Math.round(e.nativeEvent.contentOffset.y / h)); }}
              onScrollEndDrag={(e) => { if (h && Math.abs(e.nativeEvent.velocity?.y ?? 0) < 0.05) setIndex(Math.round(e.nativeEvent.contentOffset.y / h)); }}
              onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: Platform.OS !== 'web' })}
              scrollEventThrottle={16}
              removeClippedSubviews={false}
              CellRendererComponent={StackedCell}
              windowSize={5}
              extraData={index}
            />
          )}
        </View>
      </View>
      </SwipeToClose>
    </Modal>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 8 },
  title: { fontSize: 17, fontWeight: '700', flex: 1, textAlign: 'center' },
});
