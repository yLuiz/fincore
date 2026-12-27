import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Keyboard, ScrollView, View } from 'react-native';

export function SwipePages<T extends string>({
  pages,
  selected,
  onChange,
  hidden = false,
  children,
}: {
  pages: readonly T[];
  selected: T;
  onChange: (value: T) => void;
  hidden?: boolean;
  children: (value: T) => ReactNode;
}) {
  const pager = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [width, setWidth] = useState(0);
  const index = pages.indexOf(selected);
  const alignPage = useCallback(() => {
    if (width && index >= 0)
      pager.current?.scrollTo({ x: index * width, animated: false });
  }, [index, width]);
  useLayoutEffect(() => {
    const frame = requestAnimationFrame(alignPage);
    return () => cancelAnimationFrame(frame);
  }, [alignPage]);
  return (
    <View
      style={hidden ? { display: 'none' } : { flex: 1 }}
      onLayout={(e) => {
        const w = e.nativeEvent.layout.width;
        if (w) setWidth(w);
      }}
    >
      {/* Mount with a known page width so Android can apply the initial offset. */}
      {width > 0 && (
        <ScrollView
          horizontal
          ref={pager}
          pagingEnabled
          directionalLockEnabled
          style={{ flex: 1 }}
          scrollEnabled={pages.length > 1}
          showsHorizontalScrollIndicator={false}
          contentOffset={{ x: Math.max(index, 0) * width, y: 0 }}
          onScrollBeginDrag={Keyboard.dismiss}
          onMomentumScrollEnd={(e) => {
            const next =
              pages[Math.round(e.nativeEvent.contentOffset.x / width)];
            if (next && next !== selected) onChange(next);
          }}
        >
          {pages.map((value) => (
            <View
              key={value}
              style={{ width }}
              accessibilityElementsHidden={value !== selected}
              importantForAccessibility={
                value === selected ? 'auto' : 'no-hide-descendants'
              }
            >
              {children(value)}
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}
