import { maskMoney } from './masks';
import { FormScroll, KeyboardWindow, FocusContext } from './KeyboardForm';
import {
  useContext,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  TouchableOpacity,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
  type DimensionValue,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

export const colors = {
  canvas: '#F4F7F3',
  white: '#FFFFFF',
  ink: '#162B23',
  muted: '#50645B',
  line: '#DCE5DD',
  field: '#F8FAF7',
  green: '#11664D',
  forest: '#103D31',
  mint: '#E6F4EB',
  bright: '#C7F0D6',
  pale: '#EDF3EF',
  coral: '#A13F35',
  blush: '#F9EBE6',
  amber: '#805A33',
  warm: '#F7EDE1',
} as const;

export const fonts = {
  medium: 'Manrope_500Medium',
  semibold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
  heavy: 'Manrope_800ExtraBold',
} as const;

export const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 17,
    padding: 14,
    gap: 11,
  },
  container: {
    paddingHorizontal: 18,
    paddingTop: 7,
    paddingBottom: 24,
    gap: 15,
  },
  heading: {
    fontFamily: fonts.heavy,
    fontSize: 28,
    letterSpacing: -1.2,
    color: colors.ink,
  },
  section: {
    fontFamily: fonts.heavy,
    fontSize: 17,
    letterSpacing: -0.4,
    color: colors.ink,
  },
  label: { fontFamily: fonts.bold, color: colors.ink, fontSize: 14 },
  text: { fontFamily: fonts.medium, color: colors.ink, fontSize: 14 },
  hint: {
    fontFamily: fonts.medium,
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
  },
  error: {
    fontFamily: fonts.semibold,
    color: colors.coral,
    fontSize: 13,
    lineHeight: 19,
  },
  number: {
    fontFamily: fonts.heavy,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.45,
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  between: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 9,
  },
  stack: { gap: 7 },
  divider: { borderBottomWidth: 1, borderColor: colors.line },
});

export type IconName = ComponentProps<typeof Ionicons>['name'];
type Tone = 'green' | 'muted' | 'amber' | 'coral';
const tones = {
  green: [colors.mint, colors.green],
  muted: [colors.pale, colors.muted],
  amber: [colors.warm, colors.amber],
  coral: [colors.blush, colors.coral],
} as const;

export function Icon({
  name,
  size = 20,
  color = colors.green,
}: {
  name: IconName;
  size?: number;
  color?: string;
}) {
  return <Ionicons name={name} size={size} color={color} accessible={false} />;
}

export function IconBadge({
  name,
  tone = 'green',
  size = 38,
}: {
  name: IconName;
  tone?: Tone;
  size?: number;
}) {
  const [backgroundColor, color] = tones[tone];
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.32,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor,
      }}
    >
      <Icon name={name} size={size * 0.47} color={color} />
    </View>
  );
}

export function Touch(props: ComponentProps<typeof TouchableOpacity>) {
  return <TouchableOpacity activeOpacity={0.72} {...props} />;
}

export function IconButton({
  icon,
  label,
  onPress,
  light = false,
  disabled = false,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  light?: boolean;
  disabled?: boolean;
}) {
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        control.iconButton,
        light && control.iconButtonLight,
        disabled && control.disabled,
      ]}
    >
      <Icon name={icon} size={19} color={light ? colors.white : colors.green} />
    </Touch>
  );
}

export function Field({
  label,
  icon,
  prefix,
  signed,
  prominent,
  amountTone,
  style,
  multiline,
  accessory,
  ...props
}: TextInputProps & {
  label: string;
  icon?: IconName;
  prefix?: string;
  signed?: boolean;
  prominent?: boolean;
  amountTone?: { field: string; text: string };
  accessory?: ReactNode;
}) {
  const currency = prefix === 'R$';
  const reveal = useContext(FocusContext);
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(false);
  const [edited, setEdited] = useState(false);
  const { fontScale } = useWindowDimensions();
  return (
    <View style={styles.stack}>
      {!prominent && <Text style={styles.label}>{label}</Text>}
      <View
        style={[
          control.inputFrame,
          prominent && control.prominent,
          amountTone && { backgroundColor: amountTone.field },
          focused && control.focused,
          multiline && control.multiline,
        ]}
      >
        {icon && <Icon name={icon} size={17} color={colors.muted} />}
        {prefix && (
          <Text
            style={[
              prominent ? control.amountPrefix : styles.label,
              amountTone && { color: amountTone.text },
            ]}
          >
            {prefix}
          </Text>
        )}
        <TextInput
          ref={input}
          accessibilityLabel={label}
          placeholderTextColor={amountTone?.text ?? colors.muted}
          selectionColor={amountTone?.text ?? colors.green}
          autoCorrect={false}
          multiline={multiline}
          selectTextOnFocus={
            !edited && Boolean(props.value ?? props.defaultValue)
          }
          placeholder={currency ? '0,00' : undefined}
          keyboardType={currency ? 'decimal-pad' : undefined}
          {...props}
          onChangeText={(text) => {
            setEdited(true);
            if (currency) {
              const masked = maskMoney(text, !!signed, false, props.value);
              if (masked !== null) props.onChangeText?.(masked);
            } else {
              props.onChangeText?.(
                props.keyboardType === 'numeric'
                  ? text.replace(/\D/g, '')
                  : text,
              );
            }
          }}
          style={[
            control.input,
            prominent && [
              control.amount,
              amountTone && { color: amountTone.text },
              {
                width:
                  Math.max(4, (props.value || props.placeholder || '').length) *
                  22 *
                  fontScale,
              },
            ],
            multiline && control.multilineInput,
            style,
          ]}
          onFocus={(event) => {
            setFocused(true);
            if (input.current) reveal(input.current);
            props.onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            if (currency && props.value && props.value !== '-') {
              props.onChangeText?.(
                maskMoney(props.value, !!signed, true) ?? props.value,
              );
            }
            props.onBlur?.(event);
          }}
        />
        {signed && (
          <IconButton
            label="Inverter sinal do saldo"
            icon={props.value?.startsWith('-') ? 'add' : 'remove'}
            onPress={() =>
              props.onChangeText?.(
                props.value?.startsWith('-')
                  ? props.value.slice(1)
                  : '-' + (props.value || ''),
              )
            }
          />
        )}
        {accessory}
      </View>
    </View>
  );
}

type Option<T extends string> = {
  value: T;
  label: string;
  caption?: string;
  selectedTone?: { background: string; text: string };
};
type Options<T extends string> = {
  label: string;
  value: T;
  options: readonly Option<T>[];
  onChange: (value: T) => void;
};

export function Choices<T extends string>({
  label,
  value,
  options,
  onChange,
  segmented = false,
}: Options<T> & { segmented?: boolean }) {
  return (
    <View style={styles.stack}>
      {!!label && <Text style={styles.label}>{label}</Text>}
      <View style={segmented ? control.segments : styles.row}>
        {options.map((option) => {
          const selected = value === option.value;
          return (
            <Touch
              key={option.value}
              accessibilityRole={segmented ? 'tab' : 'button'}
              accessibilityState={{ selected }}
              style={[
                segmented ? control.segment : control.choice,
                selected &&
                  (segmented ? control.segmentActive : control.chipActive),
                selected &&
                  option.selectedTone && {
                    backgroundColor: option.selectedTone.background,
                  },
              ]}
              onPress={() => onChange(option.value)}
            >
              <Text
                style={[
                  control.choiceText,
                  selected && control.activeText,
                  selected &&
                    option.selectedTone && { color: option.selectedTone.text },
                ]}
              >
                {option.label}
              </Text>
            </Touch>
          );
        })}
      </View>
    </View>
  );
}

export function optionsOf<T extends string>(
  labels: Record<T, string>,
): Option<T>[] {
  return (Object.keys(labels) as T[]).map((value) => ({
    value,
    label: labels[value],
  }));
}

export function Sheet({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode | ((dismiss: () => void) => ReactNode);
}) {
  const { bottom } = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const offset = useRef(new Animated.Value(height)).current;
  const panelHeight = useRef(new Animated.Value(0)).current;
  const [sizing, setSizing] = useState(false);
  const closing = useRef(false);
  const latestClose = useRef(close);
  latestClose.current = close;
  const expanded = useRef(false);
  const natural = useRef(0);
  const measured = useRef(0);
  const available = useRef(height);
  const start = useRef(0);

  const max = () => Math.round(available.current * 0.9);
  const slide = (toValue: number, duration: number) =>
    Animated.timing(offset, {
      toValue,
      duration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });

  function dismiss() {
    if (closing.current) return;
    closing.current = true;
    slide(measured.current || height, 230).start(() => latestClose.current());
  }

  function snap(full: boolean) {
    expanded.current = full;
    slide(0, 180).start();
    Animated.timing(panelHeight, {
      toValue: full ? max() : natural.current,
      duration: 200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start(({ finished }) => {
      if (finished && !full) setSizing(false);
    });
  }

  const origin = useRef(0);
  const dragging = useRef(false);
  function begin(y: number) {
    origin.current = y;
    start.current = measured.current;
    dragging.current = false;
  }
  function move(y: number) {
    const dy = y - origin.current;
    if (closing.current || (!dragging.current && Math.abs(dy) < 6)) return;
    if (!dragging.current) {
      dragging.current = true;
      offset.stopAnimation();
      panelHeight.stopAnimation();
      setSizing(true);
    }
    const next = start.current - dy;
    panelHeight.setValue(Math.max(natural.current, Math.min(max(), next)));
    offset.setValue(Math.max(0, natural.current - next));
  }
  function release(y: number) {
    if (!dragging.current) return;
    dragging.current = false;
    const dy = y - origin.current;
    if (
      natural.current - start.current + dy >
      Math.min(90, natural.current * 0.28)
    ) {
      dismiss();
    } else {
      snap(
        natural.current < max() - 2 &&
          (Math.abs(dy) < 30 ? expanded.current : dy < 0),
      );
    }
  }

  return (
    <Modal
      transparent
      animationType="none"
      onRequestClose={dismiss}
      onShow={() => {
        if (!closing.current) slide(0, 280).start();
      }}
    >
      <KeyboardWindow style={control.overlay}>
        <Pressable
          accessible={false}
          style={StyleSheet.absoluteFill}
          onLayout={(e) => {
            available.current = e.nativeEvent.layout.height;
            if (expanded.current) panelHeight.setValue(max());
          }}
          onPress={dismiss}
        />
        <Animated.View
          accessibilityViewIsModal
          onLayout={(e) => {
            measured.current = e.nativeEvent.layout.height;
            if (!sizing) natural.current = measured.current;
          }}
          style={[
            control.sheet,
            {
              paddingBottom: Math.max(10, bottom),
              transform: [{ translateY: offset }],
            },
            sizing && { height: panelHeight },
          ]}
        >
          <View
            onTouchStart={(e) => begin(e.nativeEvent.pageY)}
            onTouchMove={(e) => move(e.nativeEvent.pageY)}
            onTouchEnd={(e) => release(e.nativeEvent.pageY)}
            onTouchCancel={() => {
              if (dragging.current) snap(expanded.current);
              dragging.current = false;
            }}
          >
            <View style={control.grabber} />
            <View style={control.sheetHeader}>
              <Text
                accessibilityRole="header"
                style={[styles.section, { flex: 1 }]}
              >
                {title}
              </Text>
              <IconButton
                icon="close"
                label="Fechar painel"
                onPress={dismiss}
              />
            </View>
          </View>
          <FormScroll contentContainerStyle={control.sheetContent}>
            {typeof children === 'function' ? children(dismiss) : children}
          </FormScroll>
        </Animated.View>
      </KeyboardWindow>
    </Modal>
  );
}

export function ValueRow({
  label,
  value,
  icon,
  onPress,
}: {
  label: string;
  value: string;
  icon?: IconName;
  onPress: () => void;
}) {
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityValue={{ text: value }}
      onPress={onPress}
      style={[control.valueRow]}
    >
      {icon && <Icon name={icon} size={16} />}
      <Text style={[styles.label, control.valueLabel]}>{label}</Text>
      <Text style={[styles.hint, control.valueText]}>{value}</Text>
      <Icon name="chevron-down" size={15} color={colors.muted} />
    </Touch>
  );
}

export function SelectField<T extends string>({
  label,
  value,
  options,
  onChange,
  placeholder = 'Selecione',
  icon,
  searchable = false,
  row = false,
}: Options<T> & {
  placeholder?: string;
  icon?: IconName;
  searchable?: boolean;
  row?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const current = options.find((option) => option.value === value);
  const normalize = (text: string) =>
    text
      .trim()
      .toLocaleLowerCase('pt-BR')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  const term = normalize(query);
  const filtered =
    searchable && term
      ? options.filter((item) => normalize(item.label).includes(term))
      : options;
  const show = () => {
    setQuery('');
    setOpen(true);
  };
  const shown = current?.label ?? placeholder;
  return (
    <>
      {row ? (
        <ValueRow label={label} value={shown} icon={icon} onPress={show} />
      ) : (
        <View style={styles.stack}>
          <Text style={styles.label}>{label}</Text>
          <Touch
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityValue={{ text: shown }}
            onPress={show}
            style={[control.inputFrame]}
          >
            {icon && <Icon name={icon} size={17} color={colors.muted} />}
            <Text
              style={[
                styles.text,
                { flex: 1 },
                !current && { color: colors.muted },
              ]}
            >
              {shown}
            </Text>
            <Icon name="chevron-down" size={16} color={colors.muted} />
          </Touch>
        </View>
      )}
      {open && (
        <Sheet title={label} close={() => setOpen(false)}>
          {(dismiss) => (
            <>
              {searchable && (
                <Field
                  label="Buscar"
                  placeholder="Digite um nome"
                  value={query}
                  onChangeText={setQuery}
                  icon="search-outline"
                />
              )}
              {filtered.length === 0 && (
                <Text style={styles.hint}>
                  {term
                    ? 'Nenhum resultado para essa busca.'
                    : 'Nenhuma opção disponível.'}
                </Text>
              )}
              {filtered.map((option) => (
                <Touch
                  key={option.value}
                  accessibilityRole="button"
                  accessibilityState={{ selected: option.value === value }}
                  onPress={() => {
                    onChange(option.value);
                    dismiss();
                  }}
                  style={[
                    control.optionRow,
                    option.value === value && control.optionActive,
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.text}>{option.label}</Text>
                    {option.caption && (
                      <Text style={styles.hint}>{option.caption}</Text>
                    )}
                  </View>
                  {option.value === value && <Icon name="checkmark" />}
                </Touch>
              ))}
            </>
          )}
        </Sheet>
      )}
    </>
  );
}

export function Card({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionHeader({
  title,
  action,
  onAction,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.between}>
      <Text
        accessibilityRole="header"
        style={[styles.section, { flexShrink: 1 }]}
      >
        {title}
      </Text>
      {action && onAction && (
        <Button
          title={action}
          variant="quiet"
          size="small"
          onPress={onAction}
        />
      )}
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  onAction,
}: {
  icon: IconName;
  title: string;
  description?: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <Card style={control.empty}>
      <IconBadge name={icon} size={44} />
      <Text style={[styles.section, { textAlign: 'center' }]}>{title}</Text>
      {description && (
        <Text style={[styles.hint, { textAlign: 'center' }]}>
          {description}
        </Text>
      )}
      {action && onAction && (
        <Button title={action} onPress={onAction} icon="add" />
      )}
    </Card>
  );
}

type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger';
type ButtonLabel = {
  title: string;
  variant?: ButtonVariant;
  icon?: IconName;
  size?: 'normal' | 'small';
};
export function Button({
  title,
  onPress,
  disabled,
  busy,
  icon,
  variant = 'secondary',
  size = 'normal',
}: ButtonLabel & {
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
}) {
  const tint =
    variant === 'primary'
      ? colors.white
      : variant === 'danger'
        ? colors.coral
        : colors.green;
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!disabled, busy }}
      disabled={disabled}
      onPress={onPress}
      style={[
        control.button,
        control[variant],
        size === 'small' && control.small,
        disabled && !busy && control.disabled,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={tint} size="small" />
      ) : (
        icon && <Icon name={icon} color={tint} size={17} />
      )}
      <Text style={[control.buttonText, { color: tint }]}>{title}</Text>
    </Touch>
  );
}

export function ErrorText({ error }: { error: string }) {
  return error ? (
    <View style={control.errorBox}>
      <Icon name="alert-circle-outline" color={colors.coral} size={18} />
      <Text accessibilityRole="alert" style={[styles.error, { flex: 1 }]}>
        {error}
      </Text>
    </View>
  ) : null;
}

export function Loading({ label = 'Carregando…' }: { label?: string }) {
  return (
    <View style={control.loading}>
      <ActivityIndicator color={colors.green} />
      <Text style={styles.hint}>{label}</Text>
    </View>
  );
}

export function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Não foi possível concluir a operação.';
}

export function Submit({
  submit,
  variant = 'primary',
  ...props
}: ButtonLabel & { submit: () => Promise<void> }) {
  const locked = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <View style={styles.stack}>
      <Button
        {...props}
        disabled={busy}
        busy={busy}
        variant={variant}
        onPress={async () => {
          if (locked.current) return;
          locked.current = true;
          setBusy(true);
          setError('');
          try {
            await submit();
          } catch (failure) {
            setError(errorMessage(failure));
          } finally {
            locked.current = false;
            setBusy(false);
          }
        }}
      />
      <ErrorText error={error} />
    </View>
  );
}

export function ProgressBar({
  percent,
  tone = 'green',
}: {
  percent: number;
  tone?: 'green' | 'coral';
}) {
  const value = Math.max(0, Math.min(100, percent));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: value }}
      style={[
        control.track,
        tone === 'coral' && { backgroundColor: colors.blush },
      ]}
    >
      <View
        style={{
          width: (value + '%') as DimensionValue,
          height: '100%',
          borderRadius: 5,
          backgroundColor: tone === 'green' ? colors.green : colors.coral,
        }}
      />
    </View>
  );
}

const control = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 45,
    paddingHorizontal: 13,
    paddingVertical: 8,
    gap: 7,
    borderRadius: 12,
  },
  buttonText: {
    fontFamily: fonts.heavy,
    fontSize: 13,
    textAlign: 'center',
    flexShrink: 1,
  },
  primary: { backgroundColor: colors.green },
  secondary: { backgroundColor: colors.mint },
  quiet: { backgroundColor: 'transparent' },
  danger: { backgroundColor: colors.blush },
  small: { minHeight: 40, paddingHorizontal: 5 },
  disabled: { opacity: 0.4 },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
  },
  iconButtonLight: { backgroundColor: '#356356', borderColor: '#537C6F' },
  inputFrame: {
    backgroundColor: colors.field,
    minHeight: 49,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    paddingHorizontal: 12,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  focused: { borderColor: colors.green },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 46,
    paddingVertical: 9,
    fontFamily: fonts.semibold,
    fontSize: 16,
    color: colors.ink,
  },
  prominent: {
    backgroundColor: '#E8F3E9',
    borderWidth: 0,
    justifyContent: 'center',
    borderRadius: 17,
    paddingHorizontal: 20,
  },
  amountPrefix: { fontFamily: fonts.heavy, color: colors.green, fontSize: 23 },
  amount: {
    flex: 0,
    maxWidth: '77%',
    fontFamily: fonts.heavy,
    fontSize: 34,
    letterSpacing: -1,
    minHeight: 81,
    textAlign: 'center',
  },
  multiline: { alignItems: 'flex-start' },
  multilineInput: { minHeight: 74, textAlignVertical: 'top' },
  choice: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    minHeight: 41,
    justifyContent: 'center',
    borderRadius: 22,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  chipActive: { borderColor: colors.green, backgroundColor: colors.mint },
  choiceText: {
    fontFamily: fonts.bold,
    fontSize: 12,
    color: colors.muted,
    textAlign: 'center',
  },
  activeText: { color: colors.green },
  segments: {
    backgroundColor: '#E9F0E9',
    flexDirection: 'row',
    borderRadius: 12,
    padding: 4,
    gap: 3,
  },
  segment: {
    flex: 1,
    minHeight: 37,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    paddingVertical: 6,
  },
  segmentActive: { backgroundColor: colors.white },
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: '#102F2970',
  },
  sheet: {
    backgroundColor: colors.canvas,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '90%',
  },
  grabber: {
    marginTop: 9,
    alignSelf: 'center',
    width: 34,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#BECBC3',
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 18,
    paddingVertical: 8,
  },
  sheetContent: { gap: 10, paddingHorizontal: 18, paddingBottom: 14 },
  optionRow: {
    minHeight: 47,
    borderRadius: 11,
    paddingHorizontal: 12,
    backgroundColor: colors.white,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  optionActive: { backgroundColor: colors.mint },
  valueRow: {
    minHeight: 49,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingVertical: 7,
  },
  valueLabel: { flex: 1, minWidth: 0, fontSize: 13 },
  valueText: {
    maxWidth: '56%',
    textAlign: 'right',
    fontFamily: fonts.semibold,
  },
  empty: { alignItems: 'center', padding: 20 },
  errorBox: {
    padding: 10,
    borderRadius: 11,
    backgroundColor: colors.blush,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  loading: { alignItems: 'center', padding: 18, gap: 8 },
  track: {
    height: 7,
    borderRadius: 6,
    backgroundColor: colors.mint,
    overflow: 'hidden',
  },
});

export const validMonth = /^(?!0000)\d{4}-(0[1-9]|1[0-2])$/;

export function localDate(date = new Date()): string {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part, index) => String(part).padStart(index === 0 ? 4 : 2, '0'))
    .join('-');
}

export function displayDate(date: string): string {
  return date.split('-').reverse().join('/');
}

export function monthLabel(month: string): string {
  const [year, value] = month.split('-').map(Number);
  const date = new Date();
  date.setFullYear(year, value - 1, 1);
  const text = date.toLocaleDateString('pt-BR', {
    month: 'long',
    year: 'numeric',
  });
  return text[0].toLocaleUpperCase('pt-BR') + text.slice(1);
}

export function money(cents: string): string {
  const negative = cents.startsWith('-');
  const digits = (negative ? cents.slice(1) : cents).padStart(3, '0');
  const whole = digits.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (negative ? '−' : '') + 'R$ ' + whole + ',' + digits.slice(-2);
}

export function editMoney(cents: string): string {
  const negative = cents.startsWith('-');
  const digits = (negative ? cents.slice(1) : cents).padStart(3, '0');
  return (negative ? '-' : '') + digits.slice(0, -2) + ',' + digits.slice(-2);
}

export function parseMoney(input: string, signed = false): number {
  const raw = input.trim();
  const parts =
    /^(-?)(\d+)(?:[,.](\d{1,2}))?$/.exec(raw) ??
    /^(-?)(\d{1,3}(?:\.\d{3})+)(?:,(\d{1,2}))?$/.exec(raw);
  if (!parts) throw new Error('Informe um valor em reais, como 80,00.');
  const cents = Number(
    parts[1] + parts[2].replace(/\./g, '') + (parts[3] ?? '').padEnd(2, '0'),
  );
  if (!Number.isSafeInteger(cents) || (!signed && cents <= 0))
    throw new Error('Informe um valor válido em reais.');
  return cents;
}
