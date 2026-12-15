import { router } from 'expo-router';
import { Moon, Sun, SunMoon } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import type { Sex, ThemePreference, WeightUnit } from '@/domain/model';
import { SyringeChips } from '@/features/inventory/ui';
import { HealthConnectSection } from '@/features/health/HealthConnectSection';
import { remindersSupported, requestReminderPermission } from '@/lib/notifications';
import { useStore } from '@/store';
import { importData, resetAll } from '@/store/backup';
import { buildSample } from '@/store/sample';
import { Button, Field, Segmented, TextAction, TileGroup, ToggleRow } from '@/ui/controls';
import { Notice } from '@/ui/feedback';
import { Card, HStack, Row, Screen, Section } from '@/ui/layout';
import { T } from '@/ui/text';
import { space } from '@/ui/theme';

const CURRENCIES = ['USD', 'EUR', 'GBP', 'AUD', 'CAD', 'NZD'];

export default function SettingsScreen() {
  const settings = useStore((s) => s.settings);
  const update = useStore((s) => s.updateSettings);
  const [confirm, setConfirm] = useState<'sample' | 'reset' | null>(null);
  const [endpoint, setEndpoint] = useState(settings.askEndpoint);
  const [token, setToken] = useState(settings.askToken);
  const [message, setMessage] = useState<string | null>(null);

  return (
    <Screen back title="Settings">
      <Section title="Units">
        <Card style={{ gap: space.lg }}>
          <HStack style={{ justifyContent: 'space-between' }}>
            <T variant="bodyStrong">Weight</T>
            <Segmented<WeightUnit> value={settings.weightUnit} onChange={(v) => update({ weightUnit: v })} options={[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }]} style={{ width: 140 }} />
          </HStack>
          <View>
            <T variant="bodyStrong" style={{ marginBottom: space.sm }}>
              Currency
            </T>
            <TileGroup columns={6} value={settings.currency} onChange={(v) => update({ currency: v })} options={CURRENCIES.map((cur) => ({ value: cur, label: cur }))} />
          </View>
          <View>
            <T variant="bodyStrong" style={{ marginBottom: space.sm }}>
              Default syringe
            </T>
            <SyringeChips value={settings.syringe} onChange={(v) => update({ syringe: v })} />
          </View>
        </Card>
      </Section>

      <Section title="Lab ranges">
        <T variant="small" tone="faint" style={{ marginBottom: space.sm }}>
          Picks sex-specific reference ranges.
        </T>
        <Segmented<Sex>
          value={settings.sex}
          onChange={(v) => update({ sex: v })}
          options={[
            { value: 'female', label: 'Female' },
            { value: 'male', label: 'Male' },
            { value: 'unspecified', label: 'Not set' },
          ]}
        />
      </Section>

      <Section title="Appearance">
        <Segmented<ThemePreference>
          value={settings.theme}
          onChange={(v) => update({ theme: v })}
          options={[
            { value: 'system', label: 'System', icon: SunMoon },
            { value: 'light', label: 'Light', icon: Sun },
            { value: 'dark', label: 'Dark', icon: Moon },
          ]}
        />
      </Section>

      <Section title="Behaviour">
        <Card style={{ paddingVertical: space.xs }}>
          <ToggleRow
            title="Dose reminders"
            subtitle={remindersSupported ? 'Notifications at each scheduled time.' : 'Runs in the Android app.'}
            value={settings.remindersEnabled}
            onChange={async (v) => {
              update({ remindersEnabled: v });
              if (v) {
                const ok = await requestReminderPermission();
                if (!ok && remindersSupported) setMessage('Notifications are blocked. Allow them for Titra in system settings.');
              }
            }}
          />
          <ToggleRow title="Deduct supplies" subtitle="Take syringes and swabs out of stock with each injection." value={settings.deductSupplies} onChange={(v) => update({ deductSupplies: v })} />
        </Card>
        {message ? (
          <View style={{ marginTop: space.md }}>
            <Notice tone="warn">{message}</Notice>
          </View>
        ) : null}
      </Section>

      <HealthConnectSection />

      <Section title="Ask Titra server">
        <Field
          value={endpoint}
          onChangeText={setEndpoint}
          placeholder="https://your-titra-server.example.com"
          hint="Optional. Without one, Ask answers from the on-device library."
        />
        <Field value={token} onChangeText={setToken} placeholder="Access token (if the server requires one)" />
        <Button title="Save server" kind="secondary" small onPress={() => update({ askEndpoint: endpoint.trim().replace(/\/+$/, ''), askToken: token.trim() })} style={{ alignSelf: 'flex-start' }} />
      </Section>

      <Section title="Data">
        <Card style={{ paddingVertical: space.xs }}>
          <Row title="Backups & export" subtitle="Snapshots, JSON and CSV" onPress={() => router.push('/backups')} last />
        </Card>
        <Card style={{ gap: space.md, marginTop: space.md }}>
          {confirm === 'sample' ? (
            <View style={{ gap: space.sm }}>
              <T tone="soft">Replace your records with sample data? A snapshot is saved first.</T>
              <Button title="Load sample" kind="secondary" onPress={async () => (await importData({ ...buildSample(), settings }), setConfirm(null), router.replace('/'))} />
              <TextAction title="Cancel" onPress={() => setConfirm(null)} style={{ alignSelf: 'center' }} />
            </View>
          ) : confirm === 'reset' ? (
            <View style={{ gap: space.sm }}>
              <T tone="soft">Delete all protocols, logs, inventory, vitals, labs and journal entries? A snapshot is saved first.</T>
              <Button title="Delete everything" kind="danger" onPress={async () => (await resetAll(), setConfirm(null))} />
              <TextAction title="Cancel" onPress={() => setConfirm(null)} style={{ alignSelf: 'center' }} />
            </View>
          ) : (
            <>
              <Button title="Load sample data" kind="secondary" onPress={() => setConfirm('sample')} />
              <TextAction title="Delete all data" tone="danger" onPress={() => setConfirm('reset')} style={{ alignSelf: 'center' }} />
            </>
          )}
        </Card>
      </Section>
    </Screen>
  );
}
