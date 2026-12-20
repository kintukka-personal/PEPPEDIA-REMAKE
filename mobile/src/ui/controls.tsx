// Controls. Each kind of control has one shape:
// - The one main action on a screen is a teal pill (Button kind="primary"). It is the only round button.
// - Every other button is a rounded rectangle (secondary, ghost, danger).
// - The second choice beside a main action is muted text under it (TextAction).
// - Never lay a set of options out on the page. Choices: Segmented for 2–3 options; anything
//   more is a field that opens a sheet: Select (one), MultiSelect (several), PresetMenu (common values).
// - Time ranges: RangeTabs (underlined text). Screen sections: SectionTabs (dark track, icons).
// - Filters: FilterMenu (a field that opens a checklist with counts).

import * as Haptics from 'expo-haptics';
import { Check, ChevronDown, Plus, Search, X } from 'lucide-react-native';
import { useEffect, useState, type ComponentType, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { T } from './text';
import { fonts, radius, space, useTheme } from './theme';

export function tap() {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
}

const nativeDriver = Platform.OS !== 'web';

type ButtonKind = 'primary' | 'secondary' | 'ghost' | 'danger';
export type IconType = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

interface ButtonProps {
  title: string;
  onPress: () => void;
  kind?: ButtonKind;
  icon?: ReactNode;
  disabled?: boolean;
  loading?: boolean;
  small?: boolean;
  style?: ViewStyle;
  full?: boolean;
  /** A solid rectangle in this colour instead of the teal pill, for a save that isn't the screen's main action. */
  tint?: { bg: string; fg: string };
}

export function Button({ title, onPress, kind = 'primary', icon, disabled, loading, small, style, full, tint }: ButtonProps) {
  const { c } = useTheme();
  const primary = kind === 'primary' && !tint;
  const bg = tint ? tint.bg : primary ? c.accent : kind === 'danger' ? c.dangerSoft : kind === 'secondary' ? c.surfaceAlt : 'transparent';
  const fg = tint ? tint.fg : primary ? c.accentInk : kind === 'danger' ? c.danger : kind === 'secondary' ? c.ink : c.accent;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      disabled={disabled || loading}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        primary && styles.pill,
        primary && !small && { shadowColor: c.accent, shadowOpacity: 0.28, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
        kind === 'ghost' && { paddingHorizontal: small ? space.sm : space.md },
        full && { alignSelf: 'stretch' },
        { backgroundColor: bg, opacity: disabled ? 0.4 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] },
        pressed && kind !== 'primary' && { opacity: 0.7 },
        style,
      ]}>
      {loading ? <ActivityIndicator color={fg} /> : icon}
      <T variant={small ? 'smallStrong' : 'bodyStrong'} style={{ color: fg }} numberOfLines={1}>
        {title}
      </T>
    </Pressable>
  );
}

/** The second choice beside a main action: muted text, centred under it. */
export function TextAction({ title, onPress, tone = 'soft', style }: { title: string; onPress: () => void; tone?: 'soft' | 'danger' | 'accent'; style?: ViewStyle }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        tap();
        onPress();
      }}
      hitSlop={6}
      style={({ pressed }) => [styles.textAction, pressed && { opacity: 0.5 }, style]}>
      <T variant="smallStrong" tone={tone}>
        {title}
      </T>
    </Pressable>
  );
}

export interface Choice<V extends string> {
  value: V;
  label: string;
  icon?: IconType;
  /** Small count or note shown after the label. */
  count?: number;
}

/** Sliding thumb under a row of equal cells. */
function useSlide(index: number) {
  const [x] = useState(() => new Animated.Value(index));
  useEffect(() => {
    Animated.spring(x, { toValue: index, useNativeDriver: nativeDriver, speed: 22, bounciness: 4 }).start();
  }, [index, x]);
  return x;
}

/** 2–3 options. `track` gives the darker recessed look used for screen sections. */
export function Segmented<V extends string>({ options, value, onChange, style, track }: { options: Choice<V>[]; value: V; onChange: (v: V) => void; style?: ViewStyle; track?: boolean }) {
  const { c } = useTheme();
  const [w, setW] = useState(0);
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  const x = useSlide(index);
  const pad = 3;
  const cell = w > 0 ? (w - pad * 2) / options.length : 0;
  return (
    <View
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={[styles.segment, { backgroundColor: track ? c.track : c.surfaceAlt, padding: pad }, track && styles.segmentTrack, style]}
      accessibilityRole="tablist">
      {cell > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.thumb,
            track && { borderRadius: radius.sm + 2 },
            {
              width: cell,
              top: pad,
              bottom: pad,
              left: pad,
              backgroundColor: track ? c.surfaceAlt : c.surface,
              transform: [{ translateX: x.interpolate({ inputRange: [0, Math.max(1, options.length - 1)], outputRange: [0, cell * Math.max(1, options.length - 1)] }) }],
            },
          ]}
        />
      ) : null}
      {options.map((o) => {
        const on = o.value === value;
        const Icon = o.icon;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={o.label}
            onPress={() => {
              if (on) return;
              tap();
              onChange(o.value);
            }}
            style={[styles.segmentItem, track && { paddingVertical: 10 }]}>
            {Icon ? <Icon size={16} color={on ? (track ? c.accent : c.ink) : c.inkFaint} /> : null}
            <T variant="smallStrong" tone={on ? 'ink' : 'faint'} numberOfLines={1}>
              {o.label}
            </T>
            {o.count !== undefined ? (
              <T variant="small" tone="faint" tabular>
                {o.count}
              </T>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Screen sections: tabs on a dark track, with icons and a sliding indicator. */
export function SectionTabs<V extends string>(props: { options: Choice<V>[]; value: V; onChange: (v: V) => void; style?: ViewStyle }) {
  return <Segmented {...props} track />;
}

/** 4–8 options as equal tiles. */
export function TileGroup<V extends string>({
  options,
  value,
  onChange,
  columns,
  style,
}: {
  options: (Choice<V> & { sub?: string })[];
  value: V | null;
  onChange: (v: V) => void;
  columns?: number;
  style?: ViewStyle;
}) {
  const { c } = useTheme();
  const cols = columns ?? (options.length <= 4 ? options.length : Math.ceil(options.length / 2));
  return (
    <View style={[styles.tiles, style]} accessibilityRole="radiogroup">
      {options.map((o) => {
        const on = o.value === value;
        const Icon = o.icon;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={o.label}
            onPress={() => {
              tap();
              onChange(o.value);
            }}
            style={({ pressed }) => [
              styles.tile,
              { width: `${100 / cols}%` as never },
              pressed && { opacity: 0.75 },
            ]}>
            <View style={[styles.tileInner, { backgroundColor: on ? c.accentSoft : c.surface, borderColor: on ? c.accent : c.border, borderWidth: on ? 1.5 : StyleSheet.hairlineWidth }]}>
              {Icon ? <Icon size={18} color={on ? c.accent : c.inkSoft} /> : null}
              <T variant="smallStrong" tone={on ? 'accent' : 'ink'} center numberOfLines={1}>
                {o.label}
              </T>
              {o.sub ? (
                <T variant="small" tone="faint" center numberOfLines={1} style={{ fontSize: 11, lineHeight: 14 }}>
                  {o.sub}
                </T>
              ) : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Values on a scale: a row of equal stops on a line. `value` null shows none selected. */
export function Stops({ values, value, onChange, format = String, label }: { values: number[]; value: number | null; onChange: (v: number) => void; format?: (v: number) => string; label?: string }) {
  const { c } = useTheme();
  const index = value === null ? -1 : values.findIndex((v) => Math.abs(v - value) < 1e-9);
  return (
    <View style={styles.stops} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <View style={[styles.stopLine, { backgroundColor: c.border }]} />
      {index >= 0 ? (
        <View style={[styles.stopLine, { backgroundColor: c.accent, right: undefined, width: `${((index + 0.5) / values.length) * 100}%` as never, left: 0, opacity: 0.6 }]} />
      ) : null}
      {values.map((v, i) => {
        const on = i === index;
        const passed = index >= 0 && i < index;
        return (
          <Pressable
            key={v}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={format(v)}
            onPress={() => {
              tap();
              onChange(v);
            }}
            hitSlop={{ top: 8, bottom: 8 }}
            style={styles.stop}>
            <View
              style={[
                styles.stopDot,
                { backgroundColor: on ? c.accent : passed ? c.accent : c.bg, borderColor: on || passed ? c.accent : c.border },
                on && { width: 18, height: 18, borderRadius: 9, borderWidth: 4, borderColor: c.accentSoft },
              ]}
            />
            <T variant={on ? 'smallStrong' : 'small'} tone={on ? 'accent' : 'soft'} tabular numberOfLines={1} style={{ marginTop: 6 }}>
              {format(v)}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Time ranges: underlined text. */
export function RangeTabs<V extends string>({ options, value, onChange, style }: { options: { value: V; label: string }[]; value: V; onChange: (v: V) => void; style?: ViewStyle }) {
  const { c } = useTheme();
  return (
    <View style={[styles.range, style]} accessibilityRole="tablist">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => {
              tap();
              onChange(o.value);
            }}
            hitSlop={8}
            style={styles.rangeItem}>
            <T variant="smallStrong" tone={on ? 'ink' : 'faint'}>
              {o.label}
            </T>
            <View style={[styles.rangeBar, { backgroundColor: on ? c.accent : 'transparent' }]} />
          </Pressable>
        );
      })}
    </View>
  );
}

/** Bottom sheet used by Select and FilterMenu. */
export function Sheet({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const [y] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (open) Animated.timing(y, { toValue: 0, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: nativeDriver }).start();
    else y.setValue(1);
  }, [open, y]);
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close" style={[StyleSheet.absoluteFill, { backgroundColor: c.overlay }]} onPress={onClose} />
      <View style={styles.sheetWrap} pointerEvents="box-none">
        <Animated.View
          style={[
            styles.sheet,
            { backgroundColor: c.surface, borderColor: c.border, paddingBottom: insets.bottom + space.md, transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [0, 400] }) }] },
          ]}>
          <View style={[styles.grabber, { backgroundColor: c.border }]} />
          <View style={styles.sheetHead}>
            <T variant="heading" style={{ flex: 1 }}>
              {title}
            </T>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={10} style={[styles.sheetClose, { backgroundColor: c.surfaceAlt }]}>
              <X size={16} color={c.inkSoft} />
            </Pressable>
          </View>
          <ScrollView style={{ maxHeight: 440 }} contentContainerStyle={{ paddingHorizontal: space.lg }}>
            {children}
          </ScrollView>
          {footer ? <View style={{ paddingHorizontal: space.lg, paddingTop: space.md }}>{footer}</View> : null}
        </Animated.View>
      </View>
    </Modal>
  );
}

export function FieldButton({ label, value, placeholder, onPress, active, style }: { label?: string; value?: string; placeholder: string; onPress: () => void; active?: boolean; style?: ViewStyle }) {
  const { c } = useTheme();
  return (
    <View style={style}>
      {label ? (
        <T variant="smallStrong" tone="soft" style={{ marginBottom: 6 }}>
          {label}
        </T>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label ? `${label}: ${value ?? placeholder}` : (value ?? placeholder)}
        onPress={() => {
          tap();
          onPress();
        }}
        style={({ pressed }) => [styles.field, { backgroundColor: active ? c.accentSoft : c.surface, borderColor: active ? c.accent : c.border, opacity: pressed ? 0.75 : 1 }]}>
        <T numberOfLines={1} tone={value ? (active ? 'accent' : 'ink') : 'faint'} variant={active ? 'bodyStrong' : 'body'} style={{ flex: 1 }}>
          {value ?? placeholder}
        </T>
        <ChevronDown size={18} color={active ? c.accent : c.inkFaint} />
      </Pressable>
    </View>
  );
}

/** 9 or more options: a field that opens a list. */
export function Select<V extends string>({
  label,
  title,
  options,
  value,
  onChange,
  placeholder = 'Choose',
  style,
}: {
  label?: string;
  title?: string;
  options: { value: V; label: string; hint?: string }[];
  value: V | null;
  onChange: (v: V) => void;
  placeholder?: string;
  style?: ViewStyle;
}) {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value);
  return (
    <>
      <FieldButton label={label} value={current?.label} placeholder={placeholder} onPress={() => setOpen(true)} style={{ marginBottom: space.md, ...style }} />
      <Sheet open={open} onClose={() => setOpen(false)} title={title ?? label ?? placeholder}>
        <OptionList
          bare
          options={options}
          value={value as V}
          onChange={(v) => {
            onChange(v);
            setOpen(false);
          }}
        />
      </Sheet>
    </>
  );
}

/** A filter: a field-shaped dropdown that opens a checklist with counts. */
export function FilterMenu<V extends string>({
  label,
  options,
  selected,
  onChange,
  style,
}: {
  label: string;
  options: { value: V; label: string; count: number }[];
  selected: V[];
  onChange: (v: V[]) => void;
  style?: ViewStyle;
}) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  const shown = selected.length === 0 ? label : selected.length === 1 ? (options.find((o) => o.value === selected[0])?.label ?? label) : `${label} · ${selected.length}`;
  return (
    <>
      <FieldButton value={shown} placeholder={label} active={selected.length > 0} onPress={() => setOpen(true)} style={style} />
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={label}
        footer={
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <TextAction title="Clear" onPress={() => onChange([])} />
            <Button title="Done" onPress={() => setOpen(false)} style={{ flex: 1 }} />
          </View>
        }>
        {options.map((o, i) => {
          const on = selected.includes(o.value);
          return (
            <Pressable
              key={o.value}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              onPress={() => {
                tap();
                onChange(on ? selected.filter((x) => x !== o.value) : [...selected, o.value]);
              }}
              style={[styles.option, i < options.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border }]}>
              <View style={[styles.check, { backgroundColor: on ? c.accent : 'transparent', borderColor: on ? c.accent : c.border }]}>{on ? <Check size={14} color={c.accentInk} strokeWidth={3} /> : null}</View>
              <T variant="bodyStrong" style={{ flex: 1 }}>
                {o.label}
              </T>
              <T variant="small" tone="faint" tabular>
                {o.count}
              </T>
            </Pressable>
          );
        })}
      </Sheet>
    </>
  );
}

interface FieldProps {
  label?: string;
  value: string;
  onChangeText: (s: string) => void;
  placeholder?: string;
  suffix?: ReactNode;
  prefix?: ReactNode;
  keyboardType?: KeyboardTypeOptions;
  multiline?: boolean;
  hint?: string;
  error?: string;
  style?: ViewStyle;
  autoFocus?: boolean;
}

export function Field({ label, value, onChangeText, placeholder, suffix, prefix, keyboardType, multiline, hint, error, style, autoFocus }: FieldProps) {
  const { c } = useTheme();
  const [focus, setFocus] = useState(false);
  return (
    <View style={[{ marginBottom: space.md }, style]}>
      {label ? (
        <T variant="smallStrong" tone="soft" style={{ marginBottom: 6 }}>
          {label}
        </T>
      ) : null}
      <View
        style={[
          styles.field,
          { backgroundColor: c.surface, borderColor: error ? c.danger : focus ? c.accent : c.border, borderWidth: focus || error ? 1.5 : StyleSheet.hairlineWidth },
          multiline && { alignItems: 'flex-start', minHeight: 96 },
        ]}>
        {prefix ? <View style={{ marginRight: space.sm }}>{prefix}</View> : null}
        <TextInput
          accessibilityLabel={label ?? placeholder}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={c.inkFaint}
          keyboardType={keyboardType}
          multiline={multiline}
          autoFocus={autoFocus}
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
          selectionColor={c.accent}
          style={[styles.input, { color: c.ink, fontFamily: fonts.regular }, multiline && { textAlignVertical: 'top', paddingTop: 12 }]}
        />
        {suffix ? <View style={{ marginLeft: space.sm }}>{typeof suffix === 'string' ? <T tone="faint">{suffix}</T> : suffix}</View> : null}
      </View>
      {error ? (
        <T variant="small" tone="danger" style={{ marginTop: 4 }}>
          {error}
        </T>
      ) : hint ? (
        <T variant="small" tone="faint" style={{ marginTop: 4 }}>
          {hint}
        </T>
      ) : null}
    </View>
  );
}

/** Search: a square-cornered field with the icon first and a clear button. */
export function SearchField({ value, onChangeText, placeholder, autoFocus, style }: { value: string; onChangeText: (s: string) => void; placeholder: string; autoFocus?: boolean; style?: ViewStyle }) {
  const { c } = useTheme();
  return (
    <Field
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      autoFocus={autoFocus}
      style={style}
      prefix={<Search size={18} color={c.inkFaint} />}
      suffix={
        value ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => onChangeText('')} hitSlop={10} style={[styles.clear, { backgroundColor: c.surfaceAlt }]}>
            <X size={12} color={c.inkSoft} strokeWidth={3} />
          </Pressable>
        ) : undefined
      }
    />
  );
}

/** Numeric text field that reports a parsed number (NaN when blank or invalid). */
export function NumberField(props: Omit<FieldProps, 'keyboardType'>) {
  return <Field {...props} keyboardType="decimal-pad" onChangeText={(s) => props.onChangeText(s.replace(',', '.'))} />;
}

export function num(s: string): number {
  const v = parseFloat(s);
  return Number.isFinite(v) ? v : NaN;
}

/** Toggle chip: square-cornered. */
export function Chip({ label, selected, onPress, icon }: { label: string; selected?: boolean; onPress?: () => void; icon?: ReactNode }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={() => {
        tap();
        onPress?.();
      }}
      style={({ pressed }) => [
        styles.chip,
        { backgroundColor: selected ? c.accentSoft : c.surface, borderColor: selected ? c.accent : c.border, borderWidth: selected ? 1.5 : StyleSheet.hairlineWidth, opacity: pressed ? 0.7 : 1 },
      ]}>
      {icon}
      <T variant="smallStrong" tone={selected ? 'accent' : 'ink'} numberOfLines={1}>
        {label}
      </T>
    </Pressable>
  );
}

export function ToggleRow({ title, subtitle, value, onChange }: { title: string; subtitle?: string; value: boolean; onChange: (v: boolean) => void }) {
  const { c } = useTheme();
  return (
    <View style={styles.toggleRow}>
      <View style={{ flex: 1, paddingRight: space.md }}>
        <T variant="bodyStrong">{title}</T>
        {subtitle ? (
          <T variant="small" tone="soft">
            {subtitle}
          </T>
        ) : null}
      </View>
      <Switch
        accessibilityLabel={title}
        value={value}
        onValueChange={(v) => {
          tap();
          onChange(v);
        }}
        trackColor={{ true: c.accent, false: c.track }}
        thumbColor={Platform.OS === 'android' ? c.surface : undefined}
        {...(Platform.OS === 'web' ? ({ activeThumbColor: c.surface } as object) : null)}
      />
    </View>
  );
}

/** Labelled option list (radio rows). */
export function OptionList<V extends string>({ options, value, onChange, bare }: { options: { value: V; label: string; hint?: string }[]; value: V; onChange: (v: V) => void; bare?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={bare ? undefined : [styles.optionList, { borderColor: c.border, backgroundColor: c.surface }]} accessibilityRole="radiogroup">
      {options.map((o, i) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            onPress={() => {
              tap();
              onChange(o.value);
            }}
            style={({ pressed }) => [styles.option, i < options.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border }, pressed && { opacity: 0.6 }]}>
            <View style={{ flex: 1 }}>
              <T variant="bodyStrong" tone={on ? 'accent' : 'ink'}>
                {o.label}
              </T>
              {o.hint ? (
                <T variant="small" tone="soft">
                  {o.hint}
                </T>
              ) : null}
            </View>
            <View style={[styles.radio, { borderColor: on ? c.accent : c.border }]}>{on ? <View style={[styles.radioDot, { backgroundColor: c.accent }]} /> : null}</View>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Several choices: a field that opens a checklist sheet, with optional search, groups and a custom entry. */
export function MultiSelect<V extends string>({
  label,
  title,
  options,
  selected,
  onChange,
  placeholder = 'None',
  search,
  onCustom,
  customLabel = 'Add',
  style,
}: {
  label?: string;
  title?: string;
  options: { value: V; label: string; hint?: string; group?: string }[];
  selected: V[];
  onChange: (v: V[]) => void;
  placeholder?: string;
  search?: string;
  onCustom?: (text: string) => void;
  customLabel?: string;
  style?: ViewStyle;
}) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const names = options.filter((o) => selected.includes(o.value)).map((o) => o.label);
  const shown = names.length === 0 ? undefined : names.length <= 2 ? names.join(', ') : `${names.slice(0, 2).join(', ')} +${names.length - 2}`;
  const needle = q.trim().toLowerCase();
  const list = needle ? options.filter((o) => o.label.toLowerCase().includes(needle) || o.hint?.toLowerCase().includes(needle)) : options;
  const exact = options.some((o) => o.label.toLowerCase() === needle);
  const close = () => {
    setOpen(false);
    setQ('');
  };
  return (
    <>
      <FieldButton label={label} value={shown} placeholder={placeholder} active={names.length > 0} onPress={() => setOpen(true)} style={{ marginBottom: space.md, ...style }} />
      <Sheet
        open={open}
        onClose={close}
        title={title ?? label ?? 'Choose'}
        footer={
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <TextAction title="Clear" onPress={() => onChange([])} />
            <Button title={selected.length ? `Done · ${selected.length}` : 'Done'} onPress={close} style={{ flex: 1 }} />
          </View>
        }>
        {search || onCustom ? <SearchField value={q} onChangeText={setQ} placeholder={search ?? 'Search'} style={{ marginBottom: space.sm }} /> : null}
        {onCustom && needle && !exact ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              tap();
              onCustom(q.trim());
              setQ('');
            }}
            style={[styles.option, { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border }]}>
            <View style={[styles.check, { borderColor: c.accent }]}>
              <Plus size={14} color={c.accent} strokeWidth={3} />
            </View>
            <T variant="bodyStrong" tone="accent" style={{ flex: 1 }} numberOfLines={1}>
              {customLabel} “{q.trim()}”
            </T>
          </Pressable>
        ) : null}
        {list.map((o, i) => {
          const on = selected.includes(o.value);
          const head = o.group && o.group !== list[i - 1]?.group ? o.group : null;
          return (
            <View key={o.value}>
              {head ? (
                <T variant="micro" tone="faint" style={{ marginTop: space.md, marginBottom: 2 }}>
                  {head}
                </T>
              ) : null}
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                onPress={() => {
                  tap();
                  onChange(on ? selected.filter((x) => x !== o.value) : [...selected, o.value]);
                }}
                style={({ pressed }) => [styles.option, i < list.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border }, pressed && { opacity: 0.6 }]}>
                <View style={[styles.check, { backgroundColor: on ? c.accent : 'transparent', borderColor: on ? c.accent : c.border }]}>{on ? <Check size={14} color={c.accentInk} strokeWidth={3} /> : null}</View>
                <View style={{ flex: 1 }}>
                  <T variant="bodyStrong">{o.label}</T>
                  {o.hint ? (
                    <T variant="small" tone="faint" numberOfLines={1}>
                      {o.hint}
                    </T>
                  ) : null}
                </View>
              </Pressable>
            </View>
          );
        })}
        {list.length === 0 && !onCustom ? (
          <T tone="faint" style={{ paddingVertical: space.md }}>
            No matches
          </T>
        ) : null}
      </Sheet>
    </>
  );
}

/** Common values for a field: one quiet link under it that opens a short list. */
export function PresetMenu({ values, value, onPick, format = String, title = 'Common values' }: { values: number[]; value: number | null; onPick: (v: number) => void; format?: (v: number) => string; title?: string }) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  const current = value === null ? undefined : values.find((v) => Math.abs(v - value) < 1e-9);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        hitSlop={8}
        onPress={() => {
          tap();
          setOpen(true);
        }}
        style={({ pressed }) => [styles.preset, pressed && { opacity: 0.6 }]}>
        <T variant="smallStrong" tone={current !== undefined ? 'accent' : 'faint'}>
          {title}
        </T>
        <ChevronDown size={14} color={current !== undefined ? c.accent : c.inkFaint} />
      </Pressable>
      <Sheet open={open} onClose={() => setOpen(false)} title={title}>
        <OptionList
          bare
          options={values.map((v) => ({ value: String(v), label: format(v) }))}
          value={current !== undefined ? String(current) : ''}
          onChange={(v) => {
            onPick(Number(v));
            setOpen(false);
          }}
        />
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  preset: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', marginTop: -space.xs, marginBottom: space.md, paddingVertical: 4 },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    paddingHorizontal: space.xl,
    minHeight: 50,
    borderRadius: radius.md,
  },
  pill: { borderRadius: radius.pill, paddingHorizontal: space.xxl },
  buttonSmall: { minHeight: 38, paddingHorizontal: space.md, borderRadius: radius.sm + 2 },
  textAction: { alignSelf: 'center', minHeight: 40, justifyContent: 'center', paddingHorizontal: space.md },
  segment: { flexDirection: 'row', borderRadius: radius.md },
  segmentTrack: { borderRadius: radius.md + 2 },
  thumb: { position: 'absolute', borderRadius: radius.sm + 1, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  segmentItem: { flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', paddingVertical: 9, paddingHorizontal: 4, minHeight: 38 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4, marginBottom: space.md },
  tile: { padding: 4 },
  tileInner: { minHeight: 58, borderRadius: radius.sm + 2, alignItems: 'center', justifyContent: 'center', gap: 3, paddingHorizontal: 4, paddingVertical: space.sm },
  stops: { flexDirection: 'row', marginBottom: space.lg, marginTop: 2 },
  stopLine: { position: 'absolute', left: 0, right: 0, top: 8, height: 2, borderRadius: 1 },
  stop: { flex: 1, alignItems: 'center', minHeight: 44 },
  stopDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2, marginTop: 3 },
  range: { flexDirection: 'row', gap: space.lg },
  rangeItem: { alignItems: 'center', paddingVertical: 4 },
  rangeBar: { height: 2, alignSelf: 'stretch', borderRadius: 1, marginTop: 4 },
  sheetWrap: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  sheet: { width: '100%', maxWidth: 640, borderTopLeftRadius: 22, borderTopRightRadius: 22, borderWidth: StyleSheet.hairlineWidth, paddingTop: space.sm },
  grabber: { width: 36, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: space.sm },
  sheetHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingBottom: space.sm },
  sheetClose: { width: 30, height: 30, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.sm,
    paddingHorizontal: space.md,
    minHeight: 48,
  },
  input: { flex: 1, minWidth: 0, fontSize: 16, paddingVertical: Platform.OS === 'web' ? 12 : 10, outlineStyle: 'none' } as never,
  clear: { width: 20, height: 20, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: space.md,
    minHeight: 36,
    borderRadius: radius.sm,
  },
  toggleRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.md },
  optionList: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, paddingHorizontal: space.lg },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, minHeight: 52 },
  check: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
});
