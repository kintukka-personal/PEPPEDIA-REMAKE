import { format, startOfDay, subDays } from 'date-fns';
import { router } from 'expo-router';
import { Activity, BookOpen, ChevronRight, Package, Scale, ShieldAlert, Sparkles } from 'lucide-react-native';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { COMPOUNDS, getCompound } from '@/data/library';
import { buildInsights } from '@/domain/insights';
import { checkStack, LEVEL_LABEL } from '@/domain/interactions';
import { drawForProtocol, drawText } from '@/domain/draw';
import { alerts, ALERT_LABEL, forecast } from '@/domain/inventory';
import { adherence, agendaForDay, dayKey, slotsOnDay, type AgendaItem } from '@/domain/schedule';
import { formatAmount, fromKg, trim } from '@/domain/units';
import { hasActivity, lastDays, STEP_GOAL, todayTotal } from '@/features/health/activity';
import { formatNumber } from '@/features/health/format';
import { CheckInCall } from '@/features/health/components';
import { greeting } from '@/lib/format';
import { useNow } from '@/lib/hooks';
import { useStore } from '@/store';
import { Button, TextAction } from '@/ui/controls';
import { Badge, EmptyState, LEVEL_TONE, type BadgeTone } from '@/ui/feedback';
import { DoseDial, Ring, scaleColor, Sparkline, type DialState } from '@/ui/charts';
import { Card, HStack, Row, Screen, Section } from '@/ui/layout';
import { FadeIn } from '@/ui/motion';
import { T } from '@/ui/text';
import { space, useTheme } from '@/ui/theme';

export default function TodayScreen() {
  const { c } = useTheme();
  const now = useNow();
  const protocols = useStore((s) => s.protocols);
  const logs = useStore((s) => s.logs);
  const inventory = useStore((s) => s.inventory);
  const vitals = useStore((s) => s.vitals);
  const journal = useStore((s) => s.journal);
  const labs = useStore((s) => s.labs);
  const workouts = useStore((s) => s.workouts);
  const settings = useStore((s) => s.settings);
  const logDose = useStore((s) => s.logDose);

  const today = startOfDay(now);
  const active = useMemo(() => protocols.filter((p) => p.status === 'active'), [protocols]);
  const agenda = useMemo(() => agendaForDay(active, logs, now), [active, logs, now]);

  const week = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = subDays(today, 6 - i);
      const key = dayKey(d);
      const entry = journal.find((j) => j.date === key);
      const scheduled = active.some((p) => slotsOnDay(p, d).length > 0);
      return { d, key, mood: entry?.mood, scheduled };
    });
  }, [today, journal, active]);

  const adherence14 = useMemo(() => {
    let scheduled = 0;
    let taken = 0;
    for (const p of active) {
      const a = adherence(p, logs, subDays(today, 13), now, now);
      scheduled += a.scheduled;
      taken += a.taken;
    }
    return scheduled > 0 ? taken / scheduled : null;
  }, [active, logs, today, now]);

  const weights = useMemo(
    () =>
      vitals
        .filter((v) => v.kind === 'weight' && new Date(v.at) >= subDays(now, 30))
        .map((v) => ({ t: new Date(v.at).getTime(), v: v.value }))
        .sort((a, b) => a.t - b.t),
    [vitals, now],
  );

  const stack = useMemo(() => {
    const seen = new Set<string>();
    const items = [];
    for (const p of active) {
      const key = p.compoundId ?? p.name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({ compound: getCompound(p.compoundId), name: p.name });
    }
    return checkStack(items);
  }, [active]);

  const stockIssues = useMemo(() => {
    const out: { id: string; name: string; text: string }[] = [];
    for (const item of inventory) {
      const f = forecast(item, active.filter((p) => p.inventoryId === item.id), now);
      const a = alerts(item, now);
      if (f.daysLeft !== null && f.daysLeft <= 14) out.push({ id: item.id, name: item.name, text: `About ${Math.max(0, Math.floor(f.daysLeft))} days left` });
      else if (a.length) out.push({ id: item.id, name: item.name, text: a.map((x) => ALERT_LABEL[x]).join(' · ') });
    }
    return out;
  }, [inventory, active, now]);

  const insights = useMemo(
    () => buildInsights({ protocols, logs, inventory, vitals, journal, labs, workouts, sex: settings.sex, weightUnit: settings.weightUnit, now }).filter((i) => i.tone !== 'neutral').slice(0, 2),
    [protocols, logs, inventory, vitals, journal, labs, workouts, settings.sex, settings.weightUnit, now],
  );

  const activity = useMemo(() => {
    if (!settings.healthSync && !hasActivity(vitals, workouts)) return null;
    const week = lastDays(vitals, 'steps', 7, now);
    // Days without data are left out of the sparkline so a quiet morning doesn't read as a crash.
    return { steps: todayTotal(vitals, 'steps', now), exercise: todayTotal(vitals, 'exerciseMin', now), week: week.map((d, i) => ({ t: i, v: d.value })).filter((p) => p.v > 0) };
  }, [settings.healthSync, vitals, workouts, now]);

  const featured = COMPOUNDS.length ? COMPOUNDS[Math.floor(now.getTime() / 86_400_000) % COMPOUNDS.length] : null;
  const isNew = protocols.length === 0 && logs.length === 0;

  const skip = (item: AgendaItem) =>
    logDose({
      protocolId: item.protocol.id,
      compoundId: item.protocol.compoundId,
      name: item.protocol.name,
      takenAt: new Date().toISOString(),
      scheduledFor: item.at.toISOString(),
      amount: item.dose,
      route: item.protocol.route,
      skipped: true,
    });

  const latestWeight = weights.length ? weights[weights.length - 1].v : null;
  const weekAgo = weights.find((w) => w.t >= subDays(now, 8).getTime());
  const weightDelta = latestWeight !== null && weekAgo ? latestWeight - weekAgo.v : null;
  const worst = stack[0];

  const logHref = (item: AgendaItem) => `/log?protocolId=${item.protocol.id}&scheduledFor=${encodeURIComponent(item.at.toISOString())}`;
  const pending = agenda.filter((i) => !i.log);
  const next = pending[0];
  const taken = agenda.filter((i) => i.log && !i.log.skipped).length;
  const overdueCount = pending.filter((i) => i.at < now).length;
  const segments = agenda.map((i) => ({ color: i.protocol.color, state: (i.log ? (i.log.skipped ? 'skipped' : 'taken') : i.at < now ? 'overdue' : 'due') as DialState }));
  const status =
    agenda.length === 0
      ? { tone: 'neutral' as const, word: 'Nothing due today' }
      : !next
        ? { tone: 'positive' as const, word: 'All done' }
        : overdueCount
          ? { tone: 'warn' as const, word: overdueCount === 1 ? 'Overdue' : `${overdueCount} overdue` }
          : { tone: 'accent' as const, word: `Next at ${format(next.at, 'HH:mm')}` };
  const checkedIn = week[week.length - 1]?.mood !== undefined || journal.some((j) => j.date === dayKey(now));
  const nextDraw = next ? drawForProtocol(next.protocol, next.dose, inventory, settings.syringe) : null;
  const watch = [
    { key: 'levels', title: 'Estimated levels', sub: 'Half-life curves from your doses', Icon: Activity, color: c.accent, href: '/levels', status: null as null | { label: string; tone: BadgeTone } },
    ...(worst
      ? [{ key: 'stack', title: 'Stack check', sub: `${worst.a.name} + ${worst.b.name}`, Icon: ShieldAlert, color: c.warn, href: '/interactions', status: { label: LEVEL_LABEL[worst.level], tone: LEVEL_TONE[worst.level] } }]
      : []),
    ...stockIssues.map((s) => ({ key: s.id, title: s.name, sub: s.text, Icon: Package, color: c.warn, href: `/inventory/${s.id}`, status: null })),
  ];

  return (
    <Screen>
      <T variant="micro" tone="faint">
        {format(now, 'EEEE d MMMM')}
      </T>
      <T variant="display" style={{ marginTop: 2, marginBottom: space.xl }}>
        {greeting(now)}
      </T>

      {isNew ? (
        <FadeIn>
          <EmptyState
            icon={<Sparkles size={24} color={c.accent} />}
            title="Your log is empty"
            body="Add a protocol to get reminders, estimated levels and supply forecasts. Everything stays on this device."
            action="Add a protocol"
            onAction={() => router.push('/protocol/form')}
          />
          <TextAction title="Browse the library" onPress={() => router.push('/library')} style={{ marginTop: space.sm }} />
        </FadeIn>
      ) : (
        <FadeIn>
          <Card style={styles.hero}>
            <HStack gap={space.lg} style={{ alignItems: 'center' }}>
              <DoseDial segments={segments} size={124}>
                <T variant="display" tabular style={{ fontSize: 34, lineHeight: 38 }}>
                  {agenda.length ? `${taken}/${agenda.length}` : '—'}
                </T>
                <T variant="micro" tone="faint">
                  {agenda.length === 1 ? 'dose' : 'doses'}
                </T>
              </DoseDial>
              <View style={{ flex: 1, gap: 6 }}>
                <Badge label={status.word} tone={status.tone} />
                {next ? (
                  <>
                    <T variant="title" numberOfLines={2}>
                      {next.protocol.name}
                    </T>
                    <T variant="small" tone="soft">
                      {format(next.at, 'HH:mm')} · {formatAmount(next.dose, true)}
                      {nextDraw ? `\n${drawText(nextDraw)}` : ''}
                    </T>
                  </>
                ) : (
                  <T variant="small" tone="soft">
                    {agenda.length ? 'Every dose today is logged.' : 'Enjoy the rest day.'}
                  </T>
                )}
              </View>
            </HStack>
            {next ? (
              <View style={{ marginTop: space.lg }}>
                <Button title={`Log ${next.protocol.name}`} onPress={() => router.push(logHref(next))} />
                <TextAction title="Skip this dose" onPress={() => skip(next)} style={{ marginTop: 2, marginBottom: -space.sm }} />
              </View>
            ) : null}
          </Card>
        </FadeIn>
      )}

      {!checkedIn && !isNew ? (
        <CheckInCall onPress={() => router.push(`/checkin?date=${dayKey(now)}`)} style={{ marginBottom: space.lg }} />
      ) : null}

      <View style={styles.week} accessibilityLabel="Mood this week">
        {week.map((d) => {
          const isToday = d.key === dayKey(now);
          return (
            <Pressable key={d.key} accessibilityRole="button" accessibilityLabel={`Check in for ${format(d.d, 'EEEE')}`} onPress={() => router.push(`/checkin?date=${d.key}`)} style={styles.weekDay} hitSlop={4}>
              <T variant="micro" tone={isToday ? 'ink' : 'faint'}>
                {format(d.d, 'EEEEE')}
              </T>
              <View style={[styles.weekBar, { backgroundColor: scaleColor(c, d.mood), opacity: d.mood ? 1 : 0.6 }, isToday && !d.mood && { borderWidth: 1.5, borderColor: c.sky, backgroundColor: 'transparent' }]} />
              <View style={[styles.weekDot, { backgroundColor: d.scheduled ? c.inkFaint : 'transparent' }]} />
            </Pressable>
          );
        })}
      </View>

      {agenda.length > 1 || (agenda.length === 1 && !next) ? (
        <Section title="Today's doses" action={<TextAction title="Log other" tone="accent" onPress={() => router.push('/log')} style={{ minHeight: 24 }} />}>
          <Card style={{ paddingVertical: space.xs }}>
            {agenda.map((item, i) => {
              const done = item.log && !item.log.skipped;
              const overdue = !item.log && item.at < now;
              return (
                <Pressable
                  key={item.protocol.id + item.at.toISOString()}
                  accessibilityRole="button"
                  disabled={!!item.log}
                  onPress={() => router.push(logHref(item))}
                  style={({ pressed }) => [styles.dose, i < agenda.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border }, pressed && { opacity: 0.6 }]}>
                  <View style={[styles.doseBar, { backgroundColor: item.protocol.color, opacity: item.log ? 0.35 : 1 }]} />
                  <View style={{ flex: 1 }}>
                    <T variant="bodyStrong" numberOfLines={1} tone={item.log ? 'soft' : 'ink'}>
                      {item.protocol.name}
                    </T>
                    <T variant="small" tone="faint" tabular>
                      {format(item.at, 'HH:mm')} · {formatAmount(item.dose, true)}
                    </T>
                  </View>
                  {done ? (
                    <Badge label={`Taken ${format(new Date(item.log!.takenAt), 'HH:mm')}`} tone="positive" />
                  ) : item.log?.skipped ? (
                    <Badge label="Skipped" />
                  ) : overdue ? (
                    <Badge label="Overdue" tone="warn" />
                  ) : (
                    <Badge label="Due" tone="accent" />
                  )}
                </Pressable>
              );
            })}
          </Card>
        </Section>
      ) : !isNew ? (
        <TextAction title="Log another dose" tone="accent" onPress={() => router.push('/log')} style={{ marginTop: -space.sm, marginBottom: space.lg }} />
      ) : null}

      {!isNew && (
        <View style={styles.tiles}>
          <Card style={styles.tile} onPress={() => router.push('/history')}>
            <T variant="micro" tone="faint">
              Adherence
            </T>
            <View style={{ marginTop: space.sm, alignItems: 'flex-start' }}>
              <Ring value={adherence14 ?? 0} size={44} color={adherence14 !== null && adherence14 < 0.8 ? c.warn : c.accent} />
            </View>
            <T variant="metric" style={{ marginTop: space.sm }}>
              {adherence14 === null ? '—' : `${Math.round(adherence14 * 100)}%`}
            </T>
            <T variant="micro" tone="faint">
              14 days
            </T>
          </Card>
          <Card style={styles.tile} onPress={() => router.push('/vitals')}>
            <T variant="micro" tone="faint">
              Weight
            </T>
            <View style={{ height: 44, marginTop: space.sm, justifyContent: 'center' }}>
              {weights.length > 1 ? <Sparkline points={weights} color={c.violet} width={84} height={34} /> : <Scale size={22} color={c.inkFaint} />}
            </View>
            <T variant="metric" style={{ marginTop: space.sm }} numberOfLines={1}>
              {latestWeight === null ? '—' : trim(fromKg(latestWeight, settings.weightUnit), 1)}
              {latestWeight === null ? null : <T variant="small" tone="faint"> {settings.weightUnit}</T>}
            </T>
            <T variant="micro" tone={weightDelta === null ? 'faint' : 'soft'} numberOfLines={1}>
              {weightDelta === null ? 'Add weigh-ins' : `${weightDelta <= 0 ? '−' : '+'}${trim(Math.abs(fromKg(weightDelta, settings.weightUnit)), 1)} this week`}
            </T>
          </Card>
          {activity ? (
            <Card style={styles.tile} onPress={() => router.push('/activity')}>
              <T variant="micro" tone="faint">
                Steps
              </T>
              <View style={{ marginTop: space.sm, alignItems: 'flex-start' }}>
                <Ring value={Math.min(1, (activity.steps ?? 0) / STEP_GOAL)} size={44} color={c.positive} />
              </View>
              <T variant="metric" style={{ marginTop: space.sm }} numberOfLines={1}>
                {activity.steps === null ? '—' : formatNumber(activity.steps, 0)}
              </T>
              <T variant="micro" tone="faint" numberOfLines={1}>
                {activity.exercise ? `${formatNumber(activity.exercise, 0)} min active` : `of ${formatNumber(STEP_GOAL, 0)}`}
              </T>
            </Card>
          ) : null}
        </View>
      )}

      {!isNew && (
        <Section title="Keep an eye on">
          <Card style={{ paddingVertical: space.xs }}>
            {watch.map((w, i) => (
              <Row
                key={w.key}
                title={w.title}
                subtitle={w.sub}
                onPress={() => router.push(w.href)}
                last={i === watch.length - 1}
                left={
                  <View style={[styles.iconTile, { backgroundColor: w.color + '1F' }]}>
                    <w.Icon size={18} color={w.color} />
                  </View>
                }
                right={w.status ? <Badge label={w.status.label} tone={w.status.tone} /> : undefined}
              />
            ))}
          </Card>
        </Section>
      )}

      {insights.length > 0 && (
        <Section title="Worth a look" action={<TextAction title="All insights" tone="accent" onPress={() => router.push('/insights')} style={{ minHeight: 24 }} />}>
          <Card style={{ paddingVertical: space.xs }}>
            {insights.map((i, n) => (
              <Pressable
                key={i.id}
                disabled={!i.href}
                onPress={() => i.href && router.push(i.href)}
                style={({ pressed }) => [styles.insight, n < insights.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border }, pressed && { opacity: 0.6 }]}>
                <View style={[styles.insightDot, { backgroundColor: i.tone === 'attention' ? c.warn : c.positive }]} />
                <View style={{ flex: 1 }}>
                  <T variant="bodyStrong">{i.title}</T>
                  <T variant="small" tone="soft" style={{ marginTop: 2 }}>
                    {i.body}
                  </T>
                </View>
              </Pressable>
            ))}
          </Card>
        </Section>
      )}

      {featured && (
        <Section title="From the library">
          <Card onPress={() => router.push(`/compound/${featured.id}`)}>
            <HStack gap={space.md}>
              <View style={[styles.iconTile, { backgroundColor: c.accentSoft }]}>
                <BookOpen size={18} color={c.accent} />
              </View>
              <View style={{ flex: 1 }}>
                <T variant="heading">{featured.name}</T>
                <T variant="small" tone="soft" numberOfLines={2}>
                  {featured.summary}
                </T>
              </View>
              <ChevronRight size={18} color={c.inkFaint} />
            </HStack>
          </Card>
        </Section>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { marginBottom: space.lg, paddingVertical: space.xl },
  week: { flexDirection: 'row', justifyContent: 'space-between', gap: 6, marginBottom: space.xxl },
  weekDay: { alignItems: 'center', gap: 6, flex: 1 },
  weekBar: { height: 8, alignSelf: 'stretch', borderRadius: 4 },
  weekDot: { width: 4, height: 4, borderRadius: 2 },
  dose: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.md, gap: space.md, minHeight: 56 },
  doseBar: { width: 4, alignSelf: 'stretch', borderRadius: 2 },
  tiles: { flexDirection: 'row', gap: space.sm, marginBottom: space.xxl },
  tile: { flex: 1, padding: space.md },
  iconTile: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  insight: { flexDirection: 'row', gap: space.md, paddingVertical: space.md },
  insightDot: { width: 8, height: 8, borderRadius: 4, marginTop: 7 },
});
