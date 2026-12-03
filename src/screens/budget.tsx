import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { BarChart, HBars } from '@/components/charts';
import { Badge, Body, Button, Card, Chip, ChipRow, Divider, Field, Heading, Row, Screen, Title } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { CHAINS, CHAIN_IDS } from '@/data/catalog';
import { summarizeWeek, totalSaved, weekOf, weekStartDate, weeklyHistory } from '@/engine/budget';
import { weeklyBudget } from '@/engine/list';
import { formatEuro } from '@/engine/pricing';
import { useData } from '@/state/data';
import { useProfile } from '@/state/profile';
import { usePurchases } from '@/state/purchases';
import type { ChainId, Purchase } from '@/types';

const storeName = (c: ChainId | 'other') => (c === 'other' ? 'Other' : CHAINS[c].name);
const shortDate = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const dayName = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'short' });

function AddExpense({ onDone }: { onDone: () => void }) {
  const { profile } = useProfile();
  const { add } = usePurchases();
  const [amount, setAmount] = useState('');
  const [chain, setChain] = useState<ChainId | 'other'>(profile.chains[0] ?? 'other');
  const [daysAgo, setDaysAgo] = useState(0);
  const [note, setNote] = useState('');
  const value = parseFloat(amount.replace(',', '.'));
  const save = () => {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    add({ date: d.toISOString(), chain, amount: Math.round(value * 100) / 100, note: note.trim() || undefined });
    onDone();
  };
  return (
    <Card>
      <Heading>Add an expense</Heading>
      <Field label="Amount paid (€)" keyboardType="decimal-pad" value={amount} onChangeText={setAmount} placeholder="0.00" autoFocus />
      <ChipRow>
        {[...CHAIN_IDS, 'other' as const].map((c) => (
          <Chip key={c} label={storeName(c)} selected={chain === c} onPress={() => setChain(c)} />
        ))}
      </ChipRow>
      <ChipRow>
        {['Today', 'Yesterday', '2 days ago'].map((l, i) => (
          <Chip key={l} label={l} selected={daysAgo === i} onPress={() => setDaysAgo(i)} />
        ))}
      </ChipRow>
      <Field placeholder="Note (optional)" value={note} onChangeText={setNote} />
      <Row style={{ gap: Spacing.md }}>
        <Button label="Cancel" variant="secondary" onPress={onDone} style={{ flex: 1 }} />
        <Button label="Save" onPress={save} disabled={!(value > 0)} style={{ flex: 2 }} />
      </Row>
    </Card>
  );
}

function PurchaseRow({ p }: { p: Purchase }) {
  const { remove } = usePurchases();
  const d = new Date(p.date);
  const diff = p.estimated != null ? Math.round((p.amount - p.estimated) * 100) / 100 : null;
  const confirmRemove = () => {
    if (Platform.OS === 'web') return remove(p.id);
    Alert.alert('Remove this expense?', `${storeName(p.chain)} · ${formatEuro(p.amount)}`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => remove(p.id) },
    ]);
  };
  return (
    <Row style={{ alignItems: 'flex-start', justifyContent: 'space-between' }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.rowTitle}>{storeName(p.chain)}</Text>
        <Body muted style={{ fontSize: 13 }}>
          {dayName(d)} {shortDate(d)}
          {p.items?.length ? ` · ${p.items.length} items from your list` : ''}
          {p.note ? ` · ${p.note}` : ''}
        </Body>
        {diff != null && Math.abs(diff) >= 0.5 ? (
          <Body muted style={{ fontSize: 12 }}>
            {formatEuro(Math.abs(diff))} {diff > 0 ? 'more' : 'less'} than the estimate of {formatEuro(p.estimated!)}
          </Body>
        ) : null}
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        <Text style={styles.amount}>{formatEuro(p.amount)}</Text>
        <Pressable onPress={confirmRemove} accessibilityRole="button" accessibilityLabel={`Remove ${storeName(p.chain)} ${formatEuro(p.amount)}`} hitSlop={8}>
          <Text style={styles.remove}>Remove</Text>
        </Pressable>
      </View>
    </Row>
  );
}

export function Budget() {
  const { profile } = useProfile();
  const { recommendation: rec } = useData();
  const { purchases } = usePurchases();
  const current = weekOf(new Date(), profile.planStart);
  const [week, setWeek] = useState(current);
  const [adding, setAdding] = useState(false);

  const budget = weeklyBudget(profile);
  const daily = budget / 7;
  const summary = useMemo(() => summarizeWeek(purchases, profile.planStart, week, budget), [purchases, profile.planStart, week, budget]);
  const history = useMemo(() => weeklyHistory(purchases, profile.planStart, budget, current), [purchases, profile.planStart, budget, current]);
  const savedAll = totalSaved(purchases);

  const start = summary.start;
  const end = weekStartDate(week + 1, profile.planStart);
  end.setDate(end.getDate() - 1);
  const isCurrent = week === current;
  const todayIdx = Math.round((new Date().setHours(0, 0, 0, 0) - start.getTime()) / 86_400_000);
  const spentToday = isCurrent ? summary.byDay[todayIdx] ?? 0 : 0;
  const over = summary.remaining < 0;
  const within = history.filter((h) => h.within).length;

  const dayBars = summary.byDay.map((value, i) => {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    return { label: isCurrent && i === todayIdx ? 'Today' : dayName(d), value, detail: `${dayName(d)} ${shortDate(d)}` };
  });

  return (
    <Screen>
      <View style={{ gap: 4 }}>
        <Title>Budget</Title>
        <Row style={{ justifyContent: 'space-between' }}>
          <Pressable onPress={() => setWeek(week - 1)} accessibilityRole="button" accessibilityLabel="Previous week" hitSlop={10}>
            <Text style={styles.nav}>‹</Text>
          </Pressable>
          <Body style={{ fontWeight: '600' }}>
            {isCurrent ? 'This week' : week === current - 1 ? 'Last week' : 'Week'} · {shortDate(start)} – {shortDate(end)}
          </Body>
          <Pressable
            onPress={() => setWeek(Math.min(current, week + 1))}
            disabled={isCurrent}
            accessibilityRole="button"
            accessibilityLabel="Next week"
            hitSlop={10}>
            <Text style={[styles.nav, isCurrent && { opacity: 0.25 }]}>›</Text>
          </Pressable>
        </Row>
      </View>

      <Card tone="forest">
        <Text style={styles.onDarkMuted}>Spent of {formatEuro(budget)}</Text>
        <Row style={{ alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <Text style={styles.big}>{formatEuro(summary.spent)}</Text>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={[styles.bigSmall, over && { color: '#F3B8AE' }]}>{formatEuro(Math.abs(summary.remaining))}</Text>
            <Text style={styles.onDarkMuted}>{over ? 'over budget' : 'left'}</Text>
          </View>
        </Row>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${Math.min(100, (summary.spent / Math.max(budget, 1)) * 100)}%` }, over && { backgroundColor: '#F3B8AE' }]} />
        </View>
        {isCurrent && profile.budget.period === 'day' ? (
          <Text style={styles.onDarkMuted}>Today {formatEuro(spentToday)} of {formatEuro(daily)}</Text>
        ) : null}
        {isCurrent && rec ? <Text style={styles.onDarkMuted}>This week’s shopping plan: {formatEuro(rec.best.productTotal)} estimated</Text> : null}
      </Card>

      {summary.saved > 0 || savedAll > 0 ? (
        <Card tone="gold">
          <Heading>Saved by shopping smart</Heading>
          <Row style={{ justifyContent: 'space-between' }}>
            <View>
              <Text style={styles.saved}>{formatEuro(summary.saved)}</Text>
              <Body muted style={{ fontSize: 13 }}>{isCurrent ? 'this week' : 'that week'}</Body>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.saved}>{formatEuro(savedAll)}</Text>
              <Body muted style={{ fontSize: 13 }}>since you started</Body>
            </View>
          </Row>
          <Body muted style={{ fontSize: 12 }}>Estimate: what the items you logged cost on average across your stores, minus their price at the store Avanta picked.</Body>
        </Card>
      ) : null}

      {adding ? (
        <AddExpense onDone={() => setAdding(false)} />
      ) : (
        <Row style={{ gap: Spacing.md }}>
          <Button label="Add expense" variant="secondary" onPress={() => { setWeek(current); setAdding(true); }} style={{ flex: 1 }} />
          <Button label="Log from list" variant="secondary" onPress={() => router.navigate('/list')} style={{ flex: 1 }} />
        </Row>
      )}

      {summary.purchases.length ? (
        <>
          <Card>
            <Heading>Spending by day</Heading>
            <BarChart
              key={`days-${week}`}
              bars={dayBars}
              reference={profile.budget.period === 'day' ? daily : undefined}
              referenceLabel={`daily budget ${formatEuro(daily)}`}
            />
          </Card>

          <Card>
            <Heading>By store</Heading>
            <HBars rows={summary.byStore.map((s) => ({ label: storeName(s.chain), value: s.amount, dot: s.chain === 'other' ? Colors.sage : CHAINS[s.chain].color }))} />
          </Card>
        </>
      ) : (
        <Card>
          <Body muted>
            No spending logged {isCurrent ? 'this week yet' : 'that week'}. After you shop, tap “Log this shop” on your list, or add an expense here.
          </Body>
        </Card>
      )}

      {history.length >= 2 ? (
        <Card>
          <Heading>Budget performance</Heading>
          <Body muted style={{ fontSize: 14 }}>
            Within budget {within} of {history.length} weeks
          </Body>
          <BarChart
            key={`weeks-${history.length}`}
            bars={history.map((h) => ({ label: shortDate(h.start).replace(' ', '\n'), value: h.spent, detail: `Week of ${shortDate(h.start)}`, over: !h.within }))}
            reference={budget}
            referenceLabel={`budget ${formatEuro(budget)}`}
            initial={history.length - 1}
          />
        </Card>
      ) : null}

      {summary.purchases.length ? (
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <Heading>Expenses</Heading>
            <Badge label={`${summary.purchases.length}`} tone="sage" />
          </Row>
          {summary.purchases.map((p, i) => (
            <View key={p.id}>
              {i ? <Divider /> : null}
              <PurchaseRow p={p} />
            </View>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  nav: { fontSize: 28, color: Colors.forest, paddingHorizontal: Spacing.sm, lineHeight: 30 },
  big: { fontSize: 40, fontWeight: '700', color: Colors.white, letterSpacing: -1 },
  bigSmall: { fontSize: 24, fontWeight: '700', color: Colors.white },
  onDarkMuted: { color: '#C9D8CE', fontSize: 14 },
  track: { height: 6, borderRadius: 3, backgroundColor: '#2F6650', overflow: 'hidden', marginVertical: Spacing.xs },
  fill: { height: 6, borderRadius: 3, backgroundColor: Colors.gold },
  saved: { fontSize: 24, fontWeight: '700', color: '#7A5B1E' },
  rowTitle: { fontSize: 16, fontWeight: '600', color: Colors.text },
  amount: { fontSize: 16, fontWeight: '700', color: Colors.text, fontVariant: ['tabular-nums'] },
  remove: { fontSize: 13, color: Colors.danger, fontWeight: '600' },
});
