import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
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
  useLayoutEffect(() => {
    if (width && index >= 0)
      pager.current?.scrollTo({ x: index * width, animated: false });
  }, [index, width]);
  return (
    <ScrollView
      horizontal
      ref={pager}
      pagingEnabled
      directionalLockEnabled
      style={hidden ? { display: 'none' } : { flex: 1 }}
      scrollEnabled={pages.length > 1}
      showsHorizontalScrollIndicator={false}
      onLayout={(e) => {
        const w = e.nativeEvent.layout.width;
        if (w) setWidth(w);
      }}
      onScrollBeginDrag={Keyboard.dismiss}
      onMomentumScrollEnd={(e) => {
        const next = pages[Math.round(e.nativeEvent.contentOffset.x / width)];
        if (next && next !== selected) onChange(next);
      }}
    >
      {width > 0 &&
        pages.map((value) => (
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
  );
}
