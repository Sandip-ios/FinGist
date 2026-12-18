import { useRef, type ReactNode } from 'react';
import { View } from 'react-native';
import { Pager } from './Pager';
import { useColumnStyle } from '../lib/layout';
import { useTheme } from '../theme';

/**
 * Swipe right anywhere to go back. Built on the same native pager as the category tabs: page 0 is
 * empty (the screen underneath shows through the transparent modal), page 1 is the content. Swiping
 * to page 0 closes the screen. Being native, it works on top of the vertical lists inside, just like
 * swiping between category tabs works on top of the cards.
 */
export function SwipeToClose({ onClose, children }: { onClose: () => void; visible?: boolean; children: ReactNode }) {
  const closed = useRef(false);
  const t = useTheme();
  const column = useColumnStyle();
  return (
    <Pager
      initialPage={1}
      onPageSelected={(p) => {
        if (p === 0 && !closed.current) {
          closed.current = true;
          onClose();
        }
      }}
    >
      <View key="behind" collapsable={false} style={{ flex: 1 }} />
      {/* Tablets: the screen keeps a full-width background with the content in the centred column. */}
      <View key="content" collapsable={false} style={{ flex: 1, backgroundColor: t.bg }}><View style={column}>{children}</View></View>
    </Pager>
  );
}
