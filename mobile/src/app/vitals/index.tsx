import { format } from 'date-fns';
import { router, useLocalSearchParams } from 'expo-router';
import { Activity, Dumbbell, Flame, Footprints, HeartPulse, Moon, Percent, Plus, Route as RouteIcon, Ruler, Scale } from 'lucide-react-native';
import { useMemo, useState, type ComponentType } from 'react';
import { StyleSheet, View } from 'react-native';

import type { VitalKind } from '@/domain/model';
import { fromKg, toKg } from '@/domain/units';
import { ConfirmBar, TrashButton } from '@/features/health/components';
import { dateLabel, dateTimeLabel, formatNumber } from '@/features/health/format';
import { mirrorDeleted } from '@/features/health/sync';
import { changeOver, DAILY_TOTAL_KINDS, entriesOf, formatVital, formatVitalChange, isVitalKind, toDisplay, unitFor, VITAL_KINDS, VITAL_META, vitalAxis, type VitalChange } from '@/features/health/vitals';
import { useStore } from '@/store';
import { RangeBand, TrendChart } from '@/ui/charts';
import { Button, num, NumberField, RangeTabs, Select, TextAction } from '@/ui/controls';
import { Badge, Dot, EmptyState, Stat } from '@/ui/feedback';
import { Card, HStack, IconButton, Row, Screen, Section } from '@/ui/layout';
import { T } from '@/ui/text';
import { space, useTheme } from '@/ui/theme';

const PAGE = 30;
type RangeKey = '30' | '90' | '365' | 'all';

/** Typical adult ranges in storage units; values outside get a word. */
interface Typical {
  low: number;
  high: number;
  min: number;
  max: number;
  unit: string;
  low2?: number;
  high2?: number;
}
const TYPICAL: Partial<Record<VitalKind, Typical>> = {
  restingHr: { low: 50, high: 100, min: 35, max: 120, unit: ' bpm' },
  bloodPressure: { low: 90, high: 129, min: 70, max: 180, unit: ' systolic', low2: 60, high2: 79 },
  sleep: { low: 7, high: 9, min: 3, max: 12, unit: ' h' },
};

function rangeWord(t: Typical, v: number, v2?: number): string | null {
  if (v > t.high || (v2 !== undefined && t.high2 !== undefined && v2 > t.high2)) return 'High';
  if (v < t.low || (v2 !== undefined && t.low2 !== undefined && v2 < t.low2)) return 'Low';
  return null;
}

const ICON: Record<VitalKind, ComponentType<{ size?: number; color?: string }>> = {
  weight: Scale,
  bodyFat: Percent,
  restingHr: HeartPulse,
  bloodPressure: Activity,
  sleep: Moon,
  steps: Footprints,
  distance: RouteIcon,
  activeKcal: Flame,
  exerciseMin: Dumbbell,
  waist: Ruler,
};

export default function VitalsScreen() {
  const { c } = useTheme();
  const params = useLocalSearchParams<{ kind?: string }>();
  const kind: VitalKind = isVitalKind(params.kind) ? params.kind : 'weight';
  const vitals = useStore((s) => s.vitals);
  const weightUnit = useStore((s) => s.settings.weightUnit);
  const goalKg = useStore((s) => s.settings.goalWeightKg);
  const updateSettings = useStore((s) => s.updateSettings);
  const deleteVital = useStore((s) => s.deleteVital);
  const healthSync = useStore((s) => s.settings.healthSync);

  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [limit, setLimit] = useState(PAGE);
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState('');
  const [goalError, setGoalError] = useState<string | null>(null);
  const [range, setRange] = useState<RangeKey>('90');

  const meta = VITAL_META[kind];
  const unit = unitFor(kind, weightUnit);
  const Icon = ICON[kind];

  const entries = useMemo(() => entriesOf(vitals, kind), [vitals, kind]);
  const newestFirst = useMemo(() => [...entries].reverse(), [entries]);
  const latest = entries.length ? entries[entries.length - 1] : null;
  const week = useMemo(() => changeOver(entries, 7), [entries]);
  const month = useMemo(() => changeOver(entries, 30), [entries]);
  const inRange = useMemo(() => {
    if (range === 'all' || !latest) return entries;
    const since = latest.t - Number(range) * 86_400_000;
    return entries.filter((e) => e.t >= since);
  }, [entries, range, latest]);
  const points = useMemo(() => inRange.map((e) => ({ t: e.t, v: toDisplay(kind, e.value, weightUnit) })), [inRange, kind, weightUnit]);
  const points2 = useMemo(() => (kind === 'bloodPressure' ? inRange.filter((e) => e.value2 !== undefined).map((e) => ({ t: e.t, v: e.value2! })) : undefined), [inRange, kind]);
  const typical = TYPICAL[kind];
  const flag = latest && typical ? rangeWord(typical, latest.value, latest.value2) : null;

  const goal = kind === 'weight' && goalKg ? fromKg(goalKg, weightUnit) : undefined;
  const toGoal = goal !== undefined && latest ? toDisplay('weight', latest.value, weightUnit) - goal : null;

  const selectKind = (k: VitalKind) => {
    router.setParams({ kind: k });
    setConfirmId(null);
    setLimit(PAGE);
    setEditingGoal(false);
  };

  const startGoalEdit = () => {
    setGoalDraft(goal !== undefined ? formatNumber(goal, 1).replace(/,/g, '') : '');
    setGoalError(null);
    setEditingGoal(true);
  };

  const saveGoal = () => {
    const v = num(goalDraft);
    const kg = toKg(v, weightUnit);
    if (!(kg >= VITAL_META.weight.min && kg <= VITAL_META.weight.max)) return setGoalError(`Enter a goal weight in ${weightUnit}.`);
    updateSettings({ goalWeightKg: Math.round(kg * 1000) / 1000 });
    setEditingGoal(false);
  };

  const changeStat = (label: string, ch: VitalChange | null, days: number) => (
    <Stat
      label={label}
      value={ch ? formatVitalChange(kind, ch.delta, ch.delta2, weightUnit) : '—'}
      unit={ch ? unit : undefined}
      sub={ch ? `Since ${format(ch.from.t, 'd MMM')}` : `No entry from ~${days} days earlier`}
    />
  );

  return (
    <Screen
      back
      title="Vitals"
      right={
        <IconButton label={`Add ${meta.name}`} onPress={() => router.push(`/vitals/add?kind=${kind}`)}>
          <Plus size={20} color={c.ink} />
        </IconButton>
      }>
      <Select<VitalKind> label="Metric" title="Choose a metric" value={kind} onChange={selectKind} options={VITAL_KINDS.map((k) => ({ value: k, label: VITAL_META[k].label }))} />

      {!latest ? (
        <EmptyState
          icon={<Icon size={22} color={c.accent} />}
          title={meta.emptyTitle}
          body={meta.empty}
          action={`Add ${meta.name}`}
          onAction={() => router.push(`/vitals/add?kind=${kind}`)}
        />
      ) : (
        <>
          <Card style={{ marginBottom: space.xxl }}>
            <HStack style={{ alignItems: 'flex-start' }}>
              <Stat label="Latest" value={formatVital(latest, weightUnit)} unit={unit} sub={dateTimeLabel(new Date(latest.t))} tone={flag ? 'warn' : undefined} />
              {goal !== undefined ? (
                <Stat
                  label="Goal"
                  value={formatNumber(goal, 1)}
                  unit={unit}
                  sub={toGoal === null || Math.abs(toGoal) < 0.05 ? 'At goal' : `${formatNumber(Math.abs(toGoal), 1)} ${unit} ${toGoal > 0 ? 'above' : 'below'}`}
                />
              ) : null}
            </HStack>
            {typical ? (
              <View style={{ marginTop: space.md }}>
                <RangeBand value={latest.value} low={typical.low} high={typical.high} min={typical.min} max={typical.max} />
                <HStack style={{ justifyContent: 'space-between', marginTop: 2 }}>
                  <T variant="small" tone="faint">
                    Typical {typical.low}–{typical.high}
                    {typical.unit}
                  </T>
                  {flag ? <Badge label={flag} tone="warn" /> : null}
                </HStack>
              </View>
            ) : null}
            <View style={[styles.divider, { backgroundColor: c.border }]} />
            <HStack style={{ alignItems: 'flex-start' }}>
              {changeStat('7-day change', week, 7)}
              {changeStat('30-day change', month, 30)}
            </HStack>
          </Card>

          <RangeTabs<RangeKey>
            value={range}
            onChange={setRange}
            options={[
              { value: '30', label: '30D' },
              { value: '90', label: '90D' },
              { value: '365', label: '1Y' },
              { value: 'all', label: 'All' },
            ]}
            style={{ marginBottom: space.md }}
          />
          <Section
            title="Trend"
            action={
              kind === 'bloodPressure' ? (
                <HStack gap={space.md}>
                  <HStack gap={6}>
                    <Dot color={c.accent} size={8} />
                    <T variant="small" tone="soft">
                      Systolic
                    </T>
                  </HStack>
                  <HStack gap={6}>
                    <Dot color={c.accent + '73'} size={8} />
                    <T variant="small" tone="soft">
                      Diastolic
                    </T>
                  </HStack>
                </HStack>
              ) : undefined
            }>
            <Card style={{ paddingHorizontal: space.sm }}>
              {points.length >= 2 ? (
                <TrendChart points={points} points2={points2} goal={goal} formatValue={vitalAxis(kind)} />
              ) : (
                <T tone="soft" center style={{ paddingVertical: space.xl, paddingHorizontal: space.md }}>
                  {entries.length >= 2 ? 'Not enough entries in this range.' : 'Add another entry to see a trend.'}
                </T>
              )}
            </Card>
          </Section>
        </>
      )}

      {kind === 'weight' ? (
        <Section title="Goal">
          <Card>
            {editingGoal ? (
              <>
                <NumberField label="Goal weight" value={goalDraft} onChangeText={setGoalDraft} suffix={weightUnit} error={goalError ?? undefined} autoFocus />
                <Button title="Save goal" kind="secondary" onPress={saveGoal} />
                <HStack style={{ justifyContent: 'center', gap: space.xl, marginTop: space.sm }}>
                  <TextAction title="Cancel" onPress={() => setEditingGoal(false)} />
                  {goalKg ? (
                    <TextAction
                      title="Remove goal"
                      tone="danger"
                      onPress={() => {
                        updateSettings({ goalWeightKg: undefined });
                        setEditingGoal(false);
                      }}
                    />
                  ) : null}
                </HStack>
              </>
            ) : (
              <HStack style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <T variant="bodyStrong">{goal !== undefined ? `${formatNumber(goal, 1)} ${weightUnit}` : 'No goal set'}</T>
                  <T variant="small" tone="faint">
                    Dashed line on the chart
                  </T>
                </View>
                <Button title={goal !== undefined ? 'Edit' : 'Set goal'} kind="secondary" small onPress={startGoalEdit} />
              </HStack>
            )}
          </Card>
        </Section>
      ) : null}

      {latest ? (
        <Section
          title="Entries"
          action={
            <T variant="small" tone="faint">
              {entries.length}
            </T>
          }>
          <Card style={{ paddingVertical: space.xs }}>
            {newestFirst.slice(0, limit).map((e, i, shown) => (
              <View key={e.id}>
                <Row
                  title={`${formatVital(e, weightUnit)} ${unit}`}
                  subtitle={[DAILY_TOTAL_KINDS.includes(kind) ? dateLabel(new Date(e.t)) : dateTimeLabel(new Date(e.t)), e.source === 'health-connect' ? 'Health Connect' : null].filter(Boolean).join(' · ')}
                  right={<TrashButton label={`Delete entry from ${dateLabel(new Date(e.t))}`} onPress={() => setConfirmId(confirmId === e.id ? null : e.id)} />}
                  last={i === shown.length - 1 && confirmId !== e.id}
                />
                {confirmId === e.id ? (
                  <ConfirmBar
                    message="Delete this entry?"
                    onCancel={() => setConfirmId(null)}
                    onConfirm={() => {
                      deleteVital(e.id);
                      mirrorDeleted(e);
                      setConfirmId(null);
                    }}
                  />
                ) : null}
              </View>
            ))}
          </Card>
          {newestFirst.length > limit ? <TextAction title={`Show ${Math.min(PAGE, newestFirst.length - limit)} more`} onPress={() => setLimit(limit + PAGE)} style={{ alignSelf: 'center', marginTop: space.md }} /> : null}
        </Section>
      ) : null}

      <HStack style={{ marginTop: latest ? 0 : space.xl, justifyContent: 'center' }}>
        <Dot color={healthSync ? c.positive : c.inkFaint} size={6} />
        <T variant="small" tone="faint" style={{ flexShrink: 1 }}>
          {healthSync ? 'Synced from Health Connect' : 'Health Connect can fill these in · Settings'}
        </T>
      </HStack>
    </Screen>
  );
}

const styles = StyleSheet.create({
  divider: { height: StyleSheet.hairlineWidth, marginVertical: space.md },
});
