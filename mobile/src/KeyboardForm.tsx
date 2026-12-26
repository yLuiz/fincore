import {
  createContext,
  useContext,
  useLayoutEffect,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  View,
  type ScrollViewProps,
  type StyleProp,
  type ViewStyle,
  type TextInput,
} from 'react-native';

// Only the topmost keyboard window should respond to the IME.
const CoverContext = createContext<((covered: boolean) => void) | null>(null);

// Measure the outer window, never the padded child. adjustResize may have
// already consumed all or part of the IME, independently for each Modal.
export function KeyboardWindow({
  children,
  style,
}: {
  children: ReactNode;
  style: StyleProp<ViewStyle>;
}) {
  const coverParent = useContext(CoverContext);
  const [covered, setCovered] = useState(false);
  useLayoutEffect(() => {
    coverParent?.(true);
    return () => coverParent?.(false);
  }, [coverParent]);
  const content = (
    <CoverContext.Provider value={setCovered}>{children}</CoverContext.Provider>
  );
  const frame = useRef<React.ComponentRef<typeof View>>(null);
  const [overlap, setOverlap] = useState(0);
  const update = useCallback(() => {
    if (Platform.OS !== 'android') return;
    frame.current?.measureInWindow((_x, y, _width, height) => {
      const ime = Keyboard.metrics();
      setOverlap(ime ? Math.max(0, y + height - ime.screenY) : 0);
    });
  }, []);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', update);
    const hide = Keyboard.addListener('keyboardDidHide', () => setOverlap(0));
    update();
    return () => {
      show.remove();
      hide.remove();
    };
  }, [update]);
  if (Platform.OS === 'ios')
    return (
      <KeyboardAvoidingView style={style} enabled={!covered} behavior="padding">
        {content}
      </KeyboardAvoidingView>
    );
  return (
    <View ref={frame} collapsable={false} style={{ flex: 1 }} onLayout={update}>
      <View style={[style, { marginBottom: covered ? 0 : overlap }]}>
        {content}
      </View>
    </View>
  );
}

export const FocusContext = createContext<
  (input: React.ComponentRef<typeof TextInput>) => void
>(() => {});

// A sheet owns its own scroll position, even when opened inside a form.
export function FormScroll({ children, ...props }: ScrollViewProps) {
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const active = useRef<React.ComponentRef<typeof TextInput> | null>(null);
  const offset = useRef(0);
  const pending = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const reveal = useCallback(() => {
    const field = active.current;
    const view = scroll.current;
    if (!field?.isFocused() || !view) return;
    view.measureInWindow((_x, top, _w, height) => {
      field.measureInWindow((_fx, y, _fw, h) => {
        if (!height || !h || !field.isFocused() || active.current !== field)
          return;
        const bottom = y + h + 16 - (top + height);
        const delta = bottom > 0 ? bottom : Math.min(0, y - top - 12);
        if (Math.abs(delta) > 1)
          view.scrollTo({
            y: Math.max(0, offset.current + delta),
            animated: false,
          });
      });
    });
  }, []);
  // Android can scroll the caret after layout, clipping multiline fields.
  // Recheck once after the native focus/IME animation has settled.
  const scheduleReveal = useCallback(() => {
    clearTimeout(pending.current);
    pending.current = setTimeout(reveal, 300);
  }, [reveal]);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', scheduleReveal);
    return () => {
      show.remove();
      clearTimeout(pending.current);
    };
  }, [scheduleReveal]);
  return (
    <FocusContext.Provider
      value={(input) => {
        active.current = input;
        scheduleReveal();
      }}
    >
      <ScrollView
        {...props}
        ref={scroll}
        scrollEventThrottle={16}
        onScroll={(e) => {
          offset.current = e.nativeEvent.contentOffset.y;
          props.onScroll?.(e);
        }}
        onLayout={scheduleReveal}
        onContentSizeChange={scheduleReveal}
        onScrollBeginDrag={() => clearTimeout(pending.current)}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
    </FocusContext.Provider>
  );
}
