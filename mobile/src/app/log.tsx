import { format } from 'date-fns';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { getCompound, ROUTE_LABEL } from '@/data/library';
import { SITE_BY_ID, type BodyView } from '@/data/sites';
import type { Compound, Route } from '@/data/types';
import { drawForProtocol } from '@/domain/draw';
import { doseInItemUnit } from '@/domain/inventory';
import type { AmountUnit, Protocol } from '@/domain/model';
import { doseOn } from '@/domain/schedule';
import { isInjectable, siteUsage, sitesFor, suggestSite } from '@/domain/sites';
import { formatAmount } from '@/domain/units';
import { DrawReadout } from '@/features/inventory/ui';
import { useNow } from '@/lib/hooks';
import { useStore } from '@/store';
import { BodyMap, type SiteMarker } from '@/ui/body-map';
import { Button, Field, num, NumberField, OptionList, Segmented, TextAction } from '@/ui/controls';
import { RouteChoice } from '@/features/protocols/components';
import { Badge, Notice } from '@/ui/feedback';
import { Card, HStack, Screen, Section } from '@/ui/layout';
import { CompoundPicker, DateField, isValidDay, TIME_RE, TimeField, UnitPicker } from '@/ui/pickers';
import { T } from '@/ui/text';
import { space } from '@/ui/theme';

const DAY = 86_400_000;

export default function LogScreen() {
  const clock = useNow();
  const params = useLocalSearchParams<{ protocolId?: string; scheduledFor?: string }>();
  const protocols = useStore((s) => s.protocols);
  const inventory = useStore((s) => s.inventory);
  const logs = useStore((s) => s.logs);
  const defaultSyringe = useStore((s) => s.settings.syringe);
  const logDose = useStore((s) => s.logDose);

  const scheduledFor = params.scheduledFor ? new Date(params.scheduledFor) : null;
  const active = useMemo(() => protocols.filter((p) => p.status === 'active'), [protocols]);

  const [protocolId, setProtocolId] = useState<string>(params.protocolId ?? '');
  const protocol: Protocol | undefined = protocols.find((p) => p.id === protocolId);
  const [adhoc, setAdhoc] = useState<{ compound: Compound | null; name: string } | null>(null);

  const initialDose = protocol ? doseOn(protocol, scheduledFor ?? new Date()) : null;
  const [dose, setDose] = useState(initialDose ? String(initialDose.value) : '');
  const [unit, setUnit] = useState<AmountUnit>(initialDose?.unit ?? 'mg');
  const [route, setRoute] = useState<Route>(protocol?.route ?? 'subq');
  const [inventoryId, setInventoryId] = useState(protocol?.inventoryId ?? '');
  const [when, setWhen] = useState<'now' | 'scheduled' | 'custom'>('now');
  const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [time, setTime] = useState(format(new Date(), 'HH:mm'));
  const suggestion = isInjectable(route) ? suggestSite(route, logs) : null;
  const [view, setView] = useState<BodyView>(suggestion?.view ?? 'front');
  const [siteId, setSiteId] = useState<string | null>(suggestion?.id ?? null);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const choose = (p: Protocol) => {
    setProtocolId(p.id);
    setAdhoc(null);
    const d = doseOn(p, new Date());
    setDose(String(d.value));
    setUnit(d.unit);
    setRoute(p.route);
    setInventoryId(p.inventoryId ?? '');
    const s = isInjectable(p.route) ? suggestSite(p.route, logs) : null;
    setSiteId(s?.id ?? null);
    if (s) setView(s.view);
  };

  const compound = protocol ? getCompound(protocol.compoundId) : (adhoc?.compound ?? null);
  const name = protocol?.name ?? adhoc?.name ?? '';
  const amount = { value: num(dose), unit };
  const compatible = useMemo(() => inventory.filter((i) => doseInItemUnit(i, { value: 1, unit }) !== null), [inventory, unit]);
  const item = inventory.find((i) => i.id === inventoryId);
  const syringe = protocol?.syringe ?? defaultSyringe;
  // The chosen vial when it has a concentration, otherwise the vial described on the protocol.
  const draw = amount.value > 0 ? drawForProtocol({ inventoryId: inventoryId || undefined, mix: protocol?.mix, syringe }, amount, inventory, syringe) : null;
  const allowed = useMemo(() => sitesFor(route).map((s) => s.id), [route]);
  const markers: SiteMarker[] = useMemo(() => {
    const now = clock.getTime();
    return [...siteUsage(logs).values()].map((u) => ({
      id: u.site.id,
      heat: u.lastAt === null ? 0 : now - u.lastAt < 3 * DAY ? 3 : now - u.lastAt < 7 * DAY ? 2 : 1,
    }));
  }, [logs, clock]);

  const takenAt = (): Date | null => {
    if (when === 'now') return new Date();
    if (when === 'scheduled' && scheduledFor) return scheduledFor;
    if (!isValidDay(date) || !TIME_RE.test(time)) return null;
    return new Date(`${date}T${time.padStart(5, '0')}:00`);
  };

  const submit = (skipped: boolean) => {
    setError(null);
    if (!name) return setError('Choose a protocol or compound.');
    if (!skipped && !(amount.value > 0)) return setError('Enter the amount you took.');
    const at = takenAt();
    if (!at || Number.isNaN(at.getTime())) return setError('Check the date and time.');
    logDose({
      protocolId: protocol?.id,
      compoundId: compound?.id ?? null,
      name,
      takenAt: at.toISOString(),
      scheduledFor: protocol && scheduledFor ? scheduledFor.toISOString() : undefined,
      amount: amount.value > 0 ? amount : (initialDose ?? { value: 0, unit }),
      route,
      siteId: !skipped && isInjectable(route) ? (siteId ?? undefined) : undefined,
      inventoryId: !skipped && inventoryId ? inventoryId : undefined,
      volumeMl: !skipped && draw ? draw.volumeMl : undefined,
      skipped: skipped || undefined,
      notes: notes.trim() || undefined,
    });
    router.back();
  };

  const picked = !!protocol || !!adhoc;

  return (
    <Screen
      modal
      title={protocol ? `Log ${protocol.name}` : 'Log a dose'}
      footer={
        picked ? (
          <View>
            <Button title="Log dose" onPress={() => submit(false)} />
            {protocol && scheduledFor ? <TextAction title="Skip this dose" onPress={() => submit(true)} style={{ marginBottom: -space.sm }} /> : null}
          </View>
        ) : undefined
      }>
      {!picked ? (
        <>
          {active.length > 0 ? (
            <Section title="From a protocol">
              <OptionList value="" onChange={(id) => choose(protocols.find((p) => p.id === id)!)} options={active.map((p) => ({ value: p.id, label: p.name, hint: ROUTE_LABEL[p.route] }))} />
            </Section>
          ) : null}
          <Section title="Or a one-off compound">
            <CompoundPicker
              onPick={(cp) => {
                setAdhoc({ compound: cp, name: cp.name });
                setRoute(cp.routes[0] ?? 'subq');
              }}
              onCustom={(n) => setAdhoc({ compound: null, name: n })}
            />
          </Section>
        </>
      ) : (
        <>
          {scheduledFor ? (
            <Badge label={`Scheduled ${format(scheduledFor, 'EEE d MMM, HH:mm')}`} tone={scheduledFor < new Date() ? 'warn' : 'accent'} style={{ marginBottom: space.lg }} />
          ) : null}

          <Section title="Amount">
            <HStack style={{ alignItems: 'flex-start' }}>
              <NumberField value={dose} onChangeText={setDose} placeholder="Amount" suffix={unit === 'iu' ? 'IU' : unit} style={{ flex: 1 }} />
              <View style={{ marginTop: 4 }}>
                <UnitPicker value={unit} onChange={setUnit} />
              </View>
            </HStack>
            {!protocol ? (
              <RouteChoice routes={compound?.routes.length ? compound.routes : (['subq', 'im', 'oral', 'nasal', 'topical'] as Route[])} value={route} onChange={setRoute} />
            ) : null}
          </Section>

          <Section title="When">
            <Segmented
              value={when}
              onChange={setWhen}
              options={[
                { value: 'now', label: 'Now' },
                ...(scheduledFor ? [{ value: 'scheduled' as const, label: `At ${format(scheduledFor, 'HH:mm')}` }] : []),
                { value: 'custom', label: 'Other time' },
              ]}
              style={{ marginBottom: space.md }}
            />
            {when === 'custom' ? (
              <>
                <DateField label="Date" value={date} onChange={setDate} future={false} />
                <TimeField label="Time" value={time} onChange={setTime} />
              </>
            ) : null}
          </Section>

          {compatible.length > 0 ? (
            <Section title="From vial">
              <OptionList value={inventoryId} onChange={setInventoryId} options={[{ value: '', label: 'Don’t deduct from inventory' }, ...compatible.map((i) => ({ value: i.id, label: i.name, hint: i.vendor }))]} />
            </Section>
          ) : null}

          {draw ? (
            <Section title="Draw">
              <Card>
                <T variant="bodyStrong">{draw.delivers.map((d) => `${formatAmount(d.amount, true)} ${d.name}`).join(' + ')}</T>
                <DrawReadout volumeMl={draw.volumeMl} syringe={syringe} />
                {draw.warnings.map((w) => (
                  <View key={w} style={{ marginTop: space.sm }}>
                    <Notice tone="warn">{w}</Notice>
                  </View>
                ))}
              </Card>
            </Section>
          ) : item && amount.value > 0 ? (
            <Notice>Set the water added on this vial, or describe the vial on the protocol, to see the draw.</Notice>
          ) : null}

          {isInjectable(route) ? (
            <Section title="Injection site" action={<Segmented value={view} onChange={setView} options={[{ value: 'front', label: 'Front' }, { value: 'back', label: 'Back' }]} style={{ width: 150 }} />}>
              <Card>
                <BodyMap view={view} markers={markers} selected={siteId} suggested={suggestion?.id} allowed={allowed} onSelect={setSiteId} height={320} />
                <T center variant="bodyStrong" style={{ marginTop: space.sm }}>
                  {siteId ? SITE_BY_ID[siteId]?.label : 'Tap a site'}
                </T>
                {suggestion ? (
                  <T center variant="small" tone="soft">
                    Suggested: {suggestion.label} (rested longest)
                  </T>
                ) : null}
              </Card>
            </Section>
          ) : null}

          <Field value={notes} onChangeText={setNotes} placeholder="Notes (optional)" multiline />
          {error ? <Notice tone="danger">{error}</Notice> : null}
        </>
      )}
    </Screen>
  );
}
