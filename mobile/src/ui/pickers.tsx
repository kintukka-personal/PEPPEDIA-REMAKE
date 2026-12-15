import { addDays, format } from 'date-fns';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CATEGORY_LABEL, COMPOUND_BY_ID, searchCompounds } from '@/data/library';
import { templatesFor } from '@/data/protocols';
import type { Compound } from '@/data/types';
import type { AmountUnit } from '@/domain/model';
import { DATE_RE, isValidDay } from '@/domain/schedule';
import { useStore } from '@/store';

import { Field, FieldButton, MultiSelect, SearchField, Segmented, Sheet, tap } from './controls';
import { STATUS_LABEL, STATUS_TONE, Badge } from './feedback';
import { T } from './text';
import { space, useTheme } from './theme';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function DayPicker({ value, onChange }: { value: number[]; onChange: (days: number[]) => void }) {
  // Monday first, as people read a week.
  const order = [1, 2, 3, 4, 5, 6, 0];
  return (
    <MultiSelect
      label="Days"
      title="Days"
      placeholder="Choose days"
      options={order.map((i) => ({ value: String(i), label: DAY_NAMES[i] }))}
      selected={value.map(String)}
      onChange={(v) => onChange(v.map(Number).sort())}
    />
  );
}

export const TIME_RE = /^([01]?\d|2[0-3]):[0-5]\d$/;
export { DATE_RE, isValidDay };

export function TimeField({ label, value, onChange }: { label?: string; value: string; onChange: (s: string) => void }) {
  return (
    <Field label={label} value={value} onChangeText={onChange} placeholder="08:00" keyboardType="numbers-and-punctuation" error={value && !TIME_RE.test(value) ? 'Use 24-hour HH:MM' : undefined} />
  );
}

/** A quick-set link under a field: underlined when it matches the value. */
function Quick({ label, on, onPress }: { label: string; on?: boolean; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!on }}
      hitSlop={8}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [{ paddingVertical: 4, borderBottomWidth: 2, borderBottomColor: on ? c.accent : 'transparent' }, pressed && { opacity: 0.6 }]}>
      <T variant="smallStrong" tone={on ? 'ink' : 'faint'}>
        {label}
      </T>
    </Pressable>
  );
}

export function DateField({ label, value, onChange, optional, future = true }: { label: string; value: string; onChange: (s: string) => void; optional?: boolean; future?: boolean }) {
  const today = format(new Date(), 'yyyy-MM-dd');
  const tomorrow = format(addDays(new Date(), 1), 'yyyy-MM-dd');
  const yesterday = format(addDays(new Date(), -1), 'yyyy-MM-dd');
  const valid = !value || isValidDay(value);
  return (
    <View>
      <Field
        label={label}
        value={value}
        onChangeText={onChange}
        placeholder={optional ? 'Optional · YYYY-MM-DD' : 'YYYY-MM-DD'}
        keyboardType="numbers-and-punctuation"
        error={valid ? undefined : 'Use YYYY-MM-DD'}
        style={{ marginBottom: space.sm }}
      />
      <View style={styles.quick}>
        <Quick label="Today" on={value === today} onPress={() => onChange(today)} />
        {future ? <Quick label="Tomorrow" on={value === tomorrow} onPress={() => onChange(tomorrow)} /> : <Quick label="Yesterday" on={value === yesterday} onPress={() => onChange(yesterday)} />}
        {optional && value ? <Quick label="Clear" onPress={() => onChange('')} /> : null}
      </View>
    </View>
  );
}

export function UnitPicker({ value, onChange, units = ['mcg', 'mg', 'iu'] }: { value: AmountUnit; onChange: (u: AmountUnit) => void; units?: AmountUnit[] }) {
  return <Segmented value={value} onChange={onChange} options={units.map((u) => ({ value: u, label: u === 'iu' ? 'IU' : u }))} style={{ width: 150 }} />;
}

/** Search the library and pick a compound, or fall back to a custom name. */
export function CompoundPicker({ onPick, onCustom, onCancel }: { onPick: (c: Compound) => void; onCustom?: (name: string) => void; onCancel?: () => void }) {
  const { c } = useTheme();
  const [q, setQ] = useState('');
  const bookmarks = useStore((s) => s.bookmarks);
  const results = useMemo(() => {
    if (q) return searchCompounds(q).slice(0, 8);
    // Saved compounds first, then the ones with the most protocols to start from.
    const saved = bookmarks.map((id) => COMPOUND_BY_ID[id]).filter((x): x is Compound => !!x);
    const rest = searchCompounds('')
      .filter((x) => !bookmarks.includes(x.id))
      .map((x) => ({ x, n: templatesFor(x.id).length }))
      .sort((a, b) => b.n - a.n)
      .map(({ x }) => x);
    return [...saved, ...rest].slice(0, 8);
  }, [q, bookmarks]);
  const [open, setOpen] = useState(true);
  const close = () => {
    setOpen(false);
    setQ('');
  };
  return (
    <>
      <FieldButton placeholder="Choose a compound" onPress={() => setOpen(true)} style={{ marginBottom: space.md }} />
      <Sheet
        open={open}
        onClose={() => {
          close();
          onCancel?.();
        }}
        title="Choose a compound">
        <View>
          <SearchField value={q} onChangeText={setQ} placeholder="Search 50+ compounds" autoFocus style={{ marginBottom: space.md }} />
          <View>
            {results.map((r, i) => (
              <Pressable
                key={r.id}
                onPress={() => {
                  tap();
                  close();
                  onPick(r);
                }}
                style={({ pressed }) => [styles.result, i < results.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border }, pressed && { opacity: 0.6 }]}>
                <View style={{ flex: 1 }}>
                  <T variant="bodyStrong">{r.name}</T>
                  <T variant="small" tone="soft" numberOfLines={1}>
                    {CATEGORY_LABEL[r.category]}
                    {r.aliases.length ? ` · ${r.aliases.slice(0, 2).join(', ')}` : ''}
                  </T>
                </View>
                <Badge label={STATUS_LABEL[r.regulatory.status]} tone={STATUS_TONE[r.regulatory.status]} />
              </Pressable>
            ))}
            {!results.length && !(onCustom && q.trim().length > 1) ? (
              <T tone="faint" style={{ paddingVertical: space.md }}>
                No matches
              </T>
            ) : null}
            {onCustom && q.trim().length > 1 ? (
              <Pressable
                onPress={() => {
                  const name = q.trim();
                  close();
                  onCustom(name);
                }}
                style={[styles.result, { borderTopWidth: results.length ? StyleSheet.hairlineWidth : 0, borderTopColor: c.border }]}>
                <T variant="bodyStrong" tone="accent">
                  Use “{q.trim()}” as a custom compound
                </T>
              </Pressable>
            ) : null}
          </View>
        </View>
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  quick: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg, marginTop: -2, marginBottom: space.md },
  result: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.md },
});
