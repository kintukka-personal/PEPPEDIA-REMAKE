import { format } from 'date-fns';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { dayKey, parseDay } from '@/domain/schedule';
import { COMMON_SYMPTOMS, SCALE_LABELS } from '@/features/health/checkin';
import { ScalePicker } from '@/features/health/components';
import { dayLabel } from '@/lib/format';
import { uid, useStore } from '@/store';
import { Button, Chip, Field } from '@/ui/controls';
import { Notice } from '@/ui/feedback';
import { HStack, Screen, Section } from '@/ui/layout';
import { DATE_RE } from '@/ui/pickers';
import { T } from '@/ui/text';
import { scaleColor } from '@/ui/charts';
import { DotRing } from '@/ui/motion';
import { radius, space, useTheme } from '@/ui/theme';

function resolveDate(param: string | undefined): string {
  if (param && DATE_RE.test(param) && dayKey(parseDay(param)) === param) return param;
  return dayKey(new Date());
}

function tidy(s: string): string {
  const t = s.trim().replace(/\s+/g, ' ');
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export default function CheckIn() {
  const { c } = useTheme();
  const params = useLocalSearchParams<{ date?: string }>();
  const date = resolveDate(params.date);
  const journal = useStore((s) => s.journal);
  const upsertJournal = useStore((s) => s.upsertJournal);
  const existing = useMemo(() => journal.find((j) => j.date === date), [journal, date]);

  const [mood, setMood] = useState<number | undefined>(existing?.mood);
  const [energy, setEnergy] = useState<number | undefined>(existing?.energy);
  const [symptoms, setSymptoms] = useState<string[]>(existing?.symptoms ?? []);
  const [extra, setExtra] = useState<string[]>(() => (existing?.symptoms ?? []).filter((s) => !COMMON_SYMPTOMS.includes(s)));
  const [custom, setCustom] = useState('');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [error, setError] = useState<string | null>(null);

  const day = parseDay(date);
  const options = [...COMMON_SYMPTOMS, ...extra];

  const toggle = (s: string) => setSymptoms(symptoms.includes(s) ? symptoms.filter((x) => x !== s) : [...symptoms, s]);

  const addCustom = () => {
    const name = tidy(custom);
    if (!name) return;
    const match = options.find((o) => o.toLowerCase() === name.toLowerCase());
    if (!match) setExtra([...extra, name]);
    const value = match ?? name;
    if (!symptoms.includes(value)) setSymptoms([...symptoms, value]);
    setCustom('');
  };

  const save = () => {
    const trimmedNotes = notes.trim();
    if (!mood && !energy && symptoms.length === 0 && !trimmedNotes) return setError('Add a mood, energy level, symptom or note.');
    upsertJournal({
      id: existing?.id ?? uid(),
      date,
      ...(mood ? { mood } : {}),
      ...(energy ? { energy } : {}),
      symptoms: options.filter((o) => symptoms.includes(o)),
      ...(trimmedNotes ? { notes: trimmedNotes } : {}),
    });
    if (router.canGoBack()) router.back();
    else router.replace('/journal');
  };

  const score = mood || energy ? ((mood ?? energy ?? 0) + (energy ?? mood ?? 0)) / 2 : 0;
  const scoreWord = score ? SCALE_LABELS[Math.round(score) - 1] : 'Not set';

  return (
    <Screen modal title={existing ? 'Edit check-in' : 'Check-in'} footer={<Button title="Save check-in" tint={{ bg: c.sky, fg: c.bg }} onPress={save} />}>
      <View style={[styles.head, { backgroundColor: c.skySoft, borderColor: c.sky + '40' }]}>
        <View style={{ flex: 1 }}>
          <T variant="micro" tone="sky">
            {format(day, 'EEEE d MMMM')}
          </T>
          <T variant="title" style={{ marginTop: 2 }}>
            {dayLabel(day)}
          </T>
          <T variant="small" tone="soft" style={{ marginTop: space.xs }}>
            {symptoms.length ? `${symptoms.length} symptom${symptoms.length === 1 ? '' : 's'}` : 'No symptoms'}
          </T>
        </View>
        <View style={styles.ringWrap}>
          <DotRing size={92} count={30} lit={Math.round((score / 5) * 30)} color={score ? scaleColor(c, score) : c.sky} dim={c.sky + '30'} />
          <View style={StyleSheet.absoluteFill}>
            <View style={styles.ringCenter}>
              <T variant="metric" tabular style={{ fontSize: 22, lineHeight: 26 }}>
                {score ? score.toFixed(score % 1 ? 1 : 0) : '–'}
              </T>
              <T variant="micro" tone="faint" style={{ fontSize: 11 }}>
                {scoreWord}
              </T>
            </View>
          </View>
        </View>
      </View>

      <Section title="Mind">
        <T variant="smallStrong" tone="soft" style={{ marginBottom: space.sm }}>
          Mood
        </T>
        <ScalePicker label="Mood" value={mood} onChange={setMood} />
        <T variant="smallStrong" tone="soft" style={{ marginTop: space.lg, marginBottom: space.sm }}>
          Energy
        </T>
        <ScalePicker label="Energy" value={energy} onChange={setEnergy} />
      </Section>

      <Section title="Body" action={symptoms.length ? <T variant="small" tone="sky">{symptoms.length} selected</T> : undefined}>
        <HStack wrap style={{ marginBottom: space.md }}>
          {options.map((s) => (
            <Chip key={s} label={s} selected={symptoms.includes(s)} onPress={() => toggle(s)} />
          ))}
        </HStack>
        <Field
          value={custom}
          onChangeText={setCustom}
          placeholder="Add another symptom"
          suffix={<Button title="Add" kind="ghost" small onPress={addCustom} disabled={!custom.trim()} style={{ marginRight: -space.sm }} />}
        />
      </Section>

      <Section title="Notes">
        <Field value={notes} onChangeText={setNotes} placeholder="Sleep, meals, timing" multiline />
      </Section>

      {error ? <Notice tone="danger">{error}</Notice> : null}
      <T variant="small" tone="faint" style={{ marginTop: error ? space.md : 0 }}>
        If a symptom is severe or doesn’t settle, contact a clinician.
      </T>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.lg, borderWidth: 1, marginBottom: space.xxl },
  ringWrap: { width: 92, height: 92 },
  ringCenter: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
