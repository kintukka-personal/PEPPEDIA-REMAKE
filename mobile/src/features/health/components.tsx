import { ChevronRight, Smile, Trash2 } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { scaleColor } from '@/ui/charts';
import { Button, tap } from '@/ui/controls';
import { Breathing, Ping, Sweep } from '@/ui/motion';
import { T } from '@/ui/text';
import { radius, space, useTheme } from '@/ui/theme';

import { SCALE_LABELS } from './checkin';

export function TrashButton({ onPress, label }: { onPress: () => void; label: string }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8} style={({ pressed }) => [styles.trash, pressed && { opacity: 0.5 }]}>
      <Trash2 size={17} color={c.inkFaint} />
    </Pressable>
  );
}

/** Inline confirmation in place of a native alert (which doesn't work on web). */
export function ConfirmBar({ message, onCancel, onConfirm, confirmLabel = 'Delete' }: { message: string; onCancel: () => void; onConfirm: () => void; confirmLabel?: string }) {
  const { c } = useTheme();
  return (
    <View style={[styles.confirm, { backgroundColor: c.surfaceAlt }]}>
      <T variant="small" style={{ flexGrow: 1, flexBasis: 160, flexShrink: 1 }}>
        {message}
      </T>
      <View style={{ flexDirection: 'row', gap: space.sm, marginLeft: 'auto' }}>
        <Button title="Cancel" kind="ghost" small onPress={onCancel} style={{ paddingHorizontal: space.sm }} />
        <Button title={confirmLabel} kind="danger" small onPress={onConfirm} />
      </View>
    </View>
  );
}

/** Five equal tiles for a 1–5 rating, coloured along the scale. Tapping the current value clears it. */
export function ScalePicker({ value, onChange, label }: { value?: number; onChange: (v: number | undefined) => void; label: string }) {
  const { c } = useTheme();
  return (
    <View style={styles.scale} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {SCALE_LABELS.map((name, i) => {
        const v = i + 1;
        const on = value === v;
        const col = scaleColor(c, v);
        return (
          <Pressable
            key={name}
            accessibilityRole="radio"
            accessibilityLabel={`${label}: ${name}`}
            accessibilityState={{ checked: on }}
            onPress={() => {
              tap();
              onChange(on ? undefined : v);
            }}
            style={({ pressed }) => [styles.scaleItem, pressed && { opacity: 0.7 }]}>
            <View style={[styles.scaleTile, { backgroundColor: on ? col : c.surface, borderColor: on ? col : c.border }]}>
              <View style={[styles.scaleBar, { backgroundColor: col, height: 6 + i * 4, opacity: on ? 0 : 0.85 }]} />
              {on ? (
                <T variant="bodyStrong" style={{ color: c.bg }}>
                  {v}
                </T>
              ) : null}
            </View>
            <T variant="small" tone={on ? 'ink' : 'faint'} style={{ marginTop: 6, fontSize: 12 }} numberOfLines={1}>
              {name}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Read-only 1–5 rating as a row of dots. */
export function ScaleDots({ label, value }: { label: string; value: number }) {
  const { c } = useTheme();
  const n = Math.max(0, Math.min(5, Math.round(value)));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minWidth: 136 }} accessibilityLabel={`${label} ${n} of 5, ${SCALE_LABELS[n - 1] ?? ''}`}>
      <T variant="small" tone="faint">
        {label}
      </T>
      <View style={{ flexDirection: 'row', gap: 3 }}>
        {[1, 2, 3, 4, 5].map((i) => (
          <View key={i} style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: i <= n ? scaleColor(c, n) : c.surfaceAlt }} />
        ))}
      </View>
      <T variant="smallStrong" tone="soft">
        {SCALE_LABELS[n - 1] ?? '—'}
      </T>
    </View>
  );
}

/** The cyan check-in call: breathing ring, radar sweep and a ping. Quiet once today's check-in is done. */
export function CheckInCall({ onPress, done, summary, style }: { onPress: () => void; done?: boolean; summary?: string; style?: object }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={done ? 'Edit today’s check-in' : 'Check in for today'}
      onPress={onPress}
      style={({ pressed }) => [styles.call, { backgroundColor: done ? c.surface : c.skySoft, borderColor: done ? c.border : c.sky + '55' }, pressed && { opacity: 0.85 }, style]}>
      {done ? (
        <View style={[styles.callIcon, { backgroundColor: c.skySoft }]}>
          <Smile size={18} color={c.sky} />
        </View>
      ) : (
        <Breathing size={40} color={c.sky}>
          <Sweep size={34} color={c.sky} />
          <Smile size={18} color={c.sky} />
        </Breathing>
      )}
      <View style={{ flex: 1 }}>
        <T variant="bodyStrong" tone={done ? 'ink' : 'sky'}>
          {done ? 'Checked in today' : 'Check in'}
        </T>
        <T variant="small" tone={done ? 'faint' : 'soft'} numberOfLines={1}>
          {summary ?? 'Mood, energy and symptoms in ten seconds'}
        </T>
      </View>
      {done ? <ChevronRight size={18} color={c.inkFaint} /> : <Ping color={c.sky} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  call: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, paddingRight: space.lg, borderRadius: radius.lg, borderWidth: 1 },
  callIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  trash: { padding: 6, borderRadius: radius.sm },
  confirm: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm, padding: space.sm, paddingLeft: space.md, borderRadius: radius.md, marginBottom: space.sm },
  scale: { flexDirection: 'row', gap: 6 },
  scaleItem: { flex: 1, alignItems: 'center' },
  scaleTile: { alignSelf: 'stretch', height: 52, borderRadius: radius.sm + 2, alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth },
  scaleBar: { position: 'absolute', bottom: 10, width: 14, borderRadius: 3 },
});
