import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useStore } from '@/context/AppStore';
import { showToast } from '@/lib/toast';
import { DateField } from '@/components/pickers';
import { Body, Button, Card, CheckRow, EmptyState, Field, haptic, SectionTitle } from '@/components/ui';
import { formatDanishDate, formatShortDate, parseDanishDate, todayKey } from '@/lib/date';

export default function TasksScreen() {
  const c = useColors();
  const store = useStore();
  const [title, setTitle] = useState('');
  const [due, setDue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const open = store.state.tasks.filter((t) => !t.done).sort((a, b) => (a.dueDate ?? '9').localeCompare(b.dueDate ?? '9'));
  const done = store.state.tasks.filter((t) => t.done);
  const today = todayKey();

  const add = () => {
    if (!title.trim()) {
      setError('Skriv en opgave.');
      return;
    }
    let dk: string | undefined;
    if (due.trim()) {
      const p = parseDanishDate(due);
      if (!p) {
        setError('Brug formatet DD.MM.ÅÅÅÅ for dato.');
        return;
      }
      dk = p;
    }
    setError(null);
    haptic('success');
    store.addTask(title.trim(), dk);
    showToast('Opgaven er tilføjet');
    setTitle('');
    setDue('');
  };

  const del = (id: string) => (
    <Pressable hitSlop={14} accessibilityRole="button" accessibilityLabel="Slet opgave" onPress={() => { haptic('warning'); store.deleteTask(id); showToast('Opgaven er slettet'); }}>
      <Feather name="trash-2" size={16} color={c.mutedForeground} />
    </Pressable>
  );

  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
      <Card style={{ gap: 12 }}>
        <Field testID="task-title" label="Ny opgave" value={title} onChangeText={setTitle} placeholder="Fx Ring til skolen" error={error} />
        <DateField label="Frist (valgfri)" value={due} onChange={setDue} optional quick={['today', 'tomorrow', 'nextWeek']} />
        <Button testID="task-add" title="Tilføj" icon="plus" onPress={add} />
      </Card>

      <SectionTitle title={`Åbne (${open.length})`} />
      <Card style={{ paddingVertical: 6 }}>
        {open.length === 0 ? (
          <EmptyState icon="check-square" title="Ingen åbne opgaver" />
        ) : (
          open.map((t) => (
            <CheckRow
              key={t.id}
              label={t.title}
              sub={t.dueDate ? `${t.dueDate < today ? 'Overskredet · ' : ''}${formatShortDate(t.dueDate)}` : undefined}
              checked={false}
              onToggle={() => store.toggleTask(t.id)}
              right={del(t.id)}
            />
          ))
        )}
      </Card>

      {done.length > 0 && (
        <View style={{ gap: 8 }}>
          <SectionTitle title={`Færdige (${done.length})`} />
          <Card style={{ paddingVertical: 6 }}>
            {done.map((t) => (
              <CheckRow key={t.id} label={t.title} checked onToggle={() => store.toggleTask(t.id)} right={del(t.id)} />
            ))}
          </Card>
          <Body muted size={12.5}>Tryk på en færdig opgave for at genåbne den.</Body>
        </View>
      )}
    </ScrollView>
  );
}
