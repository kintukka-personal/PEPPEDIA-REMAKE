import { addDays, addWeeks, format, subDays } from 'date-fns';
import { router, useLocalSearchParams } from 'expo-router';
import { Check, ChevronRight, Pencil } from 'lucide-react-native';
import { useMemo } from 'react';
import { View } from 'react-native';

import { getCompound, ROUTE_LABEL } from '@/data/library';
import { TEMPLATE_BY_ID } from '@/data/protocols';
import { SITE_BY_ID } from '@/data/sites';
import { drawForProtocol, drawText } from '@/domain/draw';
import { forecast } from '@/domain/inventory';
import { clearsAt, paramsFor, sampleSeries } from '@/domain/pk';
import { adherence, describeSchedule, doseOn, nextDose, parseDay, titrationStepOn } from '@/domain/schedule';
import { formatAmount, toBase } from '@/domain/units';
import { DrawReadout } from '@/features/inventory/ui';
import { TemplateCard } from '@/features/protocols/components';
import { whenLabel } from '@/lib/format';
import { useNow } from '@/lib/hooks';
import { useStore } from '@/store';
import { LevelsChart, Ring } from '@/ui/charts';
import { Button, TextAction } from '@/ui/controls';
import { Badge, EmptyState, Facts, Notice, Stat } from '@/ui/feedback';
import { Card, HStack, IconButton, Row, Screen, Section } from '@/ui/layout';
import { T } from '@/ui/text';
import { space, useTheme } from '@/ui/theme';

const DAY = 86_400_000;

export default function ProtocolDetail() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const protocols = useStore((s) => s.protocols);
  const logs = useStore((s) => s.logs);
  const inventory = useStore((s) => s.inventory);
  const defaultSyringe = useStore((s) => s.settings.syringe);
  const now = useNow();
  const p = protocols.find((x) => x.id === id);
  const compound = getCompound(p?.compoundId);

  const history = useMemo(() => logs.filter((l) => l.protocolId === id).sort((a, b) => b.takenAt.localeCompare(a.takenAt)), [logs, id]);
  const a14 = useMemo(() => (p ? adherence(p, logs, subDays(now, 14), now, now) : null), [p, logs, now]);
  const a30 = useMemo(() => (p ? adherence(p, logs, subDays(now, 30), now, now) : null), [p, logs, now]);

  const levels = useMemo(() => {
    if (!p || !compound?.pk) return null;
    const unit = toBase(p.dose).unit;
    const doses = history.filter((l) => !l.skipped && toBase(l.amount).unit === unit).map((l) => ({ at: new Date(l.takenAt).getTime(), amount: toBase(l.amount).value }));
    if (doses.length === 0) return null;
    const from = now.getTime() - 21 * DAY;
    const to = now.getTime() + 7 * DAY;
    const points = sampleSeries(doses, paramsFor(compound.pk), from, to, 120);
    return { from, to, points, doses: doses.map((d) => d.at), clears: clearsAt(doses, compound.pk), unit };
  }, [p, compound, history, now]);

  if (!p) {
    return (
      <Screen back title="Protocol">
        <EmptyState title="Protocol not found" action="Back to protocols" onAction={() => router.replace('/protocols')} />
      </Screen>
    );
  }

  const inv = p.inventoryId ? inventory.find((i) => i.id === p.inventoryId) : undefined;
  const f = inv ? forecast(inv, protocols.filter((x) => x.inventoryId === inv.id && x.status === 'active'), now) : null;
  const step = titrationStepOn(p, now);
  const draw = drawForProtocol(p, doseOn(p, now), inventory, defaultSyringe);
  const next = nextDose(p, now);

  const startDay = parseDay(p.startDate);
  const steps = (p.titration ?? []).map((s, i, all) => {
    const weeksBefore = all.slice(0, i).reduce((sum, x) => sum + x.weeks, 0);
    const start = addWeeks(startDay, weeksBefore);
    return { ...s, i, start, end: addDays(addWeeks(start, s.weeks), -1) };
  });

  return (
    <Screen
      back
      title={p.name}
      right={
        <IconButton label="Edit protocol" onPress={() => router.push(`/protocol/form?id=${p.id}`)}>
          <Pencil size={16} color={c.ink} />
        </IconButton>
      }
      footer={p.status === 'active' ? <Button title="Log a dose" onPress={() => router.push(`/log?protocolId=${p.id}`)} /> : undefined}>
      <HStack gap={space.md} style={{ marginBottom: space.sm }}>
        <View style={{ width: 4, height: 16, borderRadius: 2, backgroundColor: p.color }} />
        <Badge label={p.status === 'active' ? 'Active' : p.status === 'paused' ? 'Paused' : 'Completed'} tone={p.status === 'active' ? 'positive' : 'neutral'} />
        {step !== null && p.titration ? (
          <T variant="smallStrong" tone="accent">
            Step {step + 1} of {p.titration.length}
          </T>
        ) : null}
      </HStack>
      <T variant="display">{formatAmount(doseOn(p, now), true)}</T>
      <T tone="soft" style={{ marginBottom: space.xl }}>
        {ROUTE_LABEL[p.route]} · {describeSchedule(p)}
      </T>

      {draw ? (
        <Card style={{ marginBottom: space.md }}>
          <T variant="micro" tone="faint">
            Each dose
          </T>
          <T variant="bodyStrong" style={{ marginTop: 2 }}>
            {draw.delivers.map((d) => `${formatAmount(d.amount, true)} ${d.name}`).join(' + ')}
          </T>
          <DrawReadout volumeMl={draw.volumeMl} syringe={draw.syringe} />
          {draw.warnings.map((w) => (
            <View key={w} style={{ marginTop: space.sm }}>
              <Notice tone="warn">{w}</Notice>
            </View>
          ))}
        </Card>
      ) : p.route !== 'oral' ? (
        <Card onPress={() => router.push(`/protocol/form?id=${p.id}`)} style={{ marginBottom: space.md }}>
          <HStack>
            <View style={{ flex: 1 }}>
              <T variant="bodyStrong">Add the vial</T>
              <T variant="small" tone="soft">
                See exactly what to draw for every dose
              </T>
            </View>
            <ChevronRight size={18} color={c.inkFaint} />
          </HStack>
        </Card>
      ) : null}

      <View style={{ flexDirection: 'row', gap: space.md, marginBottom: space.xxl }}>
        <Card style={{ flex: 1 }}>
          <Stat label="Next dose" value={next ? format(next, 'HH:mm') : '—'} sub={whenLabel(next)} />
        </Card>
        <Card style={{ flex: 1 }}>
          <HStack style={{ justifyContent: 'space-between' }}>
            <Stat label="Logged · 14 d" value={a14?.rate == null ? '—' : `${Math.round(a14.rate * 100)}%`} sub={a30?.rate == null ? undefined : `${Math.round(a30.rate * 100)}% over 30 d`} />
            <Ring value={a14?.rate ?? 0} size={40} color={p.color} />
          </HStack>
        </Card>
      </View>

      {steps.length > 0 ? (
        <Section title="Titration">
          <Card style={{ paddingVertical: space.xs }}>
            {steps.map((s) => {
              const current = s.i === step;
              return (
                <View key={s.i} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.md, gap: space.md, borderBottomWidth: s.i < steps.length - 1 ? 1 : 0, borderBottomColor: c.border }}>
                  <View style={{ width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: current ? p.color : c.surfaceAlt, opacity: step !== null && s.i < step ? 0.5 : 1 }}>
                    <T variant="smallStrong" style={{ color: current ? '#fff' : c.inkSoft }}>
                      {s.i + 1}
                    </T>
                  </View>
                  <View style={{ flex: 1 }}>
                    <T variant="bodyStrong">
                      {formatAmount(s.dose, true)}
                      {(() => {
                        const d = drawForProtocol(p, s.dose, inventory, defaultSyringe);
                        return d ? <T tone="soft"> · {drawText(d)}</T> : null;
                      })()}
                    </T>
                    <T variant="small" tone="soft">
                      {format(s.start, 'd MMM')} – {s.i === steps.length - 1 ? 'onward' : format(s.end, 'd MMM')} · {s.weeks} wk
                    </T>
                  </View>
                  {current ? <Badge label="Now" tone="accent" /> : step !== null && s.i < step ? <Check size={16} color={c.inkFaint} /> : null}
                </View>
              );
            })}
          </Card>
        </Section>
      ) : null}

      <Section title="Estimated level">
        {levels ? (
          <Card>
            <LevelsChart series={[{ id: p.id, color: p.color, points: levels.points, doses: levels.doses }]} from={levels.from} to={levels.to} now={now.getTime()} unit={levels.unit === 'iu' ? 'IU' : 'mg'} height={180} />
            <T variant="small" tone="soft" style={{ marginTop: space.sm }}>
              {levels.clears ? `Below ~3 % of the last dose around ${format(levels.clears, 'd MMM')}. ` : ''}Model estimate from logged doses.
            </T>
          </Card>
        ) : (
          <T tone="faint">{compound?.pk ? 'Log a dose to see the estimated level.' : 'No reliable human half-life data, so no level estimate.'}</T>
        )}
      </Section>

      <Section title="Supply">
        {inv ? (
          <Card onPress={() => router.push(`/inventory/${inv.id}`)} style={{ paddingVertical: space.xs }}>
            <Facts
              items={[
                { label: 'Vial', value: inv.name },
                { label: 'Doses left', value: f?.dosesLeft != null ? String(f.dosesLeft) : '—', tone: f?.daysLeft != null && f.daysLeft <= 14 ? 'warn' : undefined },
                ...(f?.runsOutOn ? [{ label: 'Runs out', value: `About ${format(f.runsOutOn, 'd MMM')}` }] : []),
              ]}
            />
          </Card>
        ) : (
          <Card onPress={() => router.push(`/protocol/form?id=${p.id}`)}>
            <HStack>
              <View style={{ flex: 1 }}>
                <T variant="bodyStrong">Link a vial</T>
                <T variant="small" tone="soft">
                  Get run-out forecasts
                </T>
              </View>
              <ChevronRight size={18} color={c.inkFaint} />
            </HStack>
          </Card>
        )}
      </Section>

      <Section title="Recent doses" action={history.length > 8 ? <TextAction title="See all" tone="accent" onPress={() => router.push('/history')} style={{ minHeight: 24 }} /> : undefined}>
        {history.length === 0 ? (
          <T tone="soft">No doses logged yet.</T>
        ) : (
          <Card style={{ paddingVertical: space.xs }}>
            {history.slice(0, 8).map((l, i, arr) => (
              <Row
                key={l.id}
                title={format(new Date(l.takenAt), 'EEE d MMM · HH:mm')}
                subtitle={l.skipped ? 'Skipped' : [formatAmount(l.amount, true), l.siteId ? SITE_BY_ID[l.siteId]?.label : null].filter(Boolean).join(' · ')}
                last={i === arr.length - 1}
                right={l.skipped ? <Badge label="Skipped" /> : undefined}
              />
            ))}
          </Card>
        )}
      </Section>

      {p.notes ? (
        <Section title="Notes">
          <T>{p.notes}</T>
        </Section>
      ) : null}
      {p.templateId && TEMPLATE_BY_ID[p.templateId] ? (
        <Section title="Started from">
          <TemplateCard template={TEMPLATE_BY_ID[p.templateId]} showCompounds />
        </Section>
      ) : null}
      {p.cycle ? (
        <T variant="small" tone="faint">
          Cycle: {p.cycle.onWeeks} weeks on, {p.cycle.offWeeks} weeks off, from {format(parseDay(p.startDate), 'd MMM yyyy')}.
        </T>
      ) : null}
    </Screen>
  );
}
