import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Platform, Pressable, Share, StyleSheet, Text, View } from 'react-native';

import { BarChart, HBars } from '@/components/charts';
import { Badge, Body, Button, Card, Chip, ChipRow, Divider, Field, Heading, Row, Screen, Title } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { CHAINS, CHAIN_IDS } from '@/data/catalog';
import { MAX_EXPENSE, monthReport, parseEuro, reportMonths, summarizeWeek, totalSaved, weekOf, weekStartDate, weeklyHistory } from '@/engine/budget';
import { weeklyBudget } from '@/engine/list';
import { formatEuro } from '@/engine/pricing';
import { useData } from '@/state/data';
import { useProfile } from '@/state/profile';
import { usePurchases } from '@/state/purchases';
import type { ChainId, Purchase } from '@/types';
import { formatDate, t, tn } from '@/i18n';

const storeName = (c: ChainId | 'other') => (c === 'other' ? t('Other') : CHAINS[c].name);
const shortDate = (d: Date) => formatDate(d, { day: 'numeric', month: 'short' });
const dayName = (d: Date) => formatDate(d, { weekday: 'short' });

function AddExpense({ onDone }: { onDone: () => void }) {
  const { profile } = useProfile();
  const { add } = usePurchases();
  const [amount, setAmount] = useState('');
  const [chain, setChain] = useState<ChainId | 'other'>(profile.chains[0] ?? 'other');
  const [daysAgo, setDaysAgo] = useState(0);
  const [note, setNote] = useState('');
  const value = parseEuro(amount);
  const invalid = amount.trim() !== '' && value == null;
  const save = () => {
    if (value == null) return;
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    add({ date: d.toISOString(), chain, amount: value, note: note.trim() || undefined });
    onDone();
  };
  return (
    <Card>
      <Heading>{t('Add an expense')}</Heading>
      <Field label={t('Amount paid (€)')} keyboardType="decimal-pad" value={amount} onChangeText={setAmount} placeholder="0.00" autoFocus />
      {invalid ? <Body style={styles.error}>{t('Enter an amount between {min} and {max}.', { min: formatEuro(0.01), max: formatEuro(MAX_EXPENSE, 0) })}</Body> : null}
      <ChipRow>
        {[...CHAIN_IDS, 'other' as const].map((c) => (
          <Chip key={c} label={storeName(c)} selected={chain === c} onPress={() => setChain(c)} />
        ))}
      </ChipRow>
      <ChipRow>
        {[t('Today'), t('Yesterday'), t('2 days ago')].map((l, i) => (
          <Chip key={i} label={l} selected={daysAgo === i} onPress={() => setDaysAgo(i)} />
        ))}
      </ChipRow>
      <Field placeholder={t('Note (optional)')} value={note} onChangeText={setNote} />
      <Row style={{ gap: Spacing.md }}>
        <Button label={t('Cancel')} variant="secondary" onPress={onDone} style={{ flex: 1 }} />
        <Button label={t('Save')} onPress={save} disabled={value == null} style={{ flex: 2 }} />
      </Row>
    </Card>
  );
}

function PurchaseRow({ p }: { p: Purchase }) {
  const { remove } = usePurchases();
  const d = new Date(p.date);
  const diff = p.estimated != null ? Math.round((p.amount - p.estimated) * 100) / 100 : null;
  const confirmRemove = () => {
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.(`${t('Remove this expense?')}\n${storeName(p.chain)} · ${formatEuro(p.amount)}`)) remove(p.id);
      return;
    }
    Alert.alert(t('Remove this expense?'), `${storeName(p.chain)} · ${formatEuro(p.amount)}`, [
      { text: t('Cancel'), style: 'cancel' },
      { text: t('Remove'), style: 'destructive', onPress: () => remove(p.id) },
    ]);
  };
  return (
    <Row style={{ alignItems: 'flex-start', justifyContent: 'space-between' }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.rowTitle}>{storeName(p.chain)}</Text>
        <Body muted style={{ fontSize: 13 }}>
          {dayName(d)} {shortDate(d)}
          {p.items?.length ? ` · ${tn(p.items.length, '{n} item from your list', '{n} items from your list')}` : ''}
          {p.note ? ` · ${p.note}` : ''}
        </Body>
        {diff != null && Math.abs(diff) >= 0.5 ? (
          <Body muted style={{ fontSize: 12 }}>
            {diff > 0 ? t('{diff} more than the estimate of {estimate}', { diff: formatEuro(Math.abs(diff)), estimate: formatEuro(p.estimated!) }) : t('{diff} less than the estimate of {estimate}', { diff: formatEuro(Math.abs(diff)), estimate: formatEuro(p.estimated!) })}
          </Body>
        ) : null}
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        <Text style={styles.amount}>{formatEuro(p.amount)}</Text>
        <Pressable onPress={confirmRemove} accessibilityRole="button" accessibilityLabel={`${t('Remove')} ${storeName(p.chain)} ${formatEuro(p.amount)}`} hitSlop={8}>
          <Text style={styles.remove}>{t('Remove')}</Text>
        </Pressable>
      </View>
    </Row>
  );
}

const canShare = Platform.OS !== 'web' || (typeof navigator !== 'undefined' && 'share' in navigator);

function MonthlyReport({ purchases, weekly }: { purchases: Purchase[]; weekly: number }) {
  const months = useMemo(() => reportMonths(purchases), [purchases]);
  const [index, setIndex] = useState(0);
  if (!months.length) return null;
  const { year, month } = months[Math.min(index, months.length - 1)];
  const r = monthReport(purchases, year, month, weekly);
  const name = formatDate(new Date(year, month, 1), { month: 'long', year: 'numeric' });
  const prevName = formatDate(new Date(year, month - 1, 1), { month: 'long' });
  const left = r.budget - r.spent;
  const top = r.byStore[0];
  // a month in progress is compared at its current pace, so a few days aren't set against a whole month
  const current = r.elapsed < r.days;
  const change = r.previousSpent == null ? null : current ? (r.projected != null ? r.projected - r.previousSpent : null) : r.spent - r.previousSpent;

  const lines = [
    t('Spent {spent} of {budget}', { spent: formatEuro(r.spent), budget: formatEuro(r.budget) }),
    r.saved > 0 ? t('Saved {amount} by shopping smart', { amount: formatEuro(r.saved) }) : null,
    tn(r.shops, '{n} shop · average {amount}', '{n} shops · average {amount}', { amount: formatEuro(r.averageShop) }),
  ].filter(Boolean);
  const share = () => Share.share({ message: `Avanta · ${name}\n${lines.join('\n')}` }).catch(() => {});

  return (
    <Card>
      <Heading>{t('Monthly report')}</Heading>
      <Row style={{ justifyContent: 'space-between' }}>
        <Pressable onPress={() => setIndex(index + 1)} disabled={index >= months.length - 1} accessibilityRole="button" accessibilityLabel={t('Previous month')} hitSlop={10}>
          <Text style={[styles.nav, index >= months.length - 1 && { opacity: 0.25 }]}>‹</Text>
        </Pressable>
        <Body style={{ fontWeight: '600' }}>{name}</Body>
        <Pressable onPress={() => setIndex(Math.max(0, index - 1))} disabled={index === 0} accessibilityRole="button" accessibilityLabel={t('Next month')} hitSlop={10}>
          <Text style={[styles.nav, index === 0 && { opacity: 0.25 }]}>›</Text>
        </Pressable>
      </Row>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <View>
          <Text style={styles.monthBig}>{formatEuro(r.spent)}</Text>
          <Body muted style={{ fontSize: 13 }}>{t('of {amount} for the month', { amount: formatEuro(r.budget) })}</Body>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={[styles.monthSide, left < 0 && { color: Colors.danger }]}>{formatEuro(Math.abs(left))}</Text>
          <Body muted style={{ fontSize: 13 }}>{left >= 0 ? t('left') : t('over budget')}</Body>
        </View>
      </Row>
      <View style={styles.monthTrack}>
        <View style={[styles.monthFill, { width: `${Math.min(100, (r.spent / Math.max(r.budget, 1)) * 100)}%` }, left < 0 && { backgroundColor: Colors.danger }]} />
        {index === 0 && r.elapsed < r.days ? <View style={[styles.today, { left: `${(r.elapsed / r.days) * 100}%` }]} /> : null}
      </View>
      {r.projected != null && r.shops ? (
        <Body style={{ fontSize: 14 }}>
          {r.projected <= r.budget
            ? t('At this pace you’ll spend about {amount} this month, within budget.', { amount: formatEuro(r.projected) })
            : t('At this pace you’ll spend about {amount} this month, {over} over budget.', { amount: formatEuro(r.projected), over: formatEuro(r.projected - r.budget) })}
        </Body>
      ) : null}
      <Divider />
      {[
        [t('Saved by shopping smart'), formatEuro(r.saved)],
        [t('Shops'), r.shops ? tn(r.shops, '{n} · average {amount}', '{n} · average {amount}', { amount: formatEuro(r.averageShop) }) : '0'],
        top ? [t('Most spent at'), `${storeName(top.chain)} · ${formatEuro(top.amount)}`] : null,
        change != null
          ? [current ? t('Compared with {month}, at this pace', { month: prevName }) : t('Compared with {month}', { month: prevName }), change <= 0 ? t('{amount} less', { amount: formatEuro(-change) }) : t('{amount} more', { amount: formatEuro(change) })]
          : null,
      ]
        .filter((x): x is string[] => !!x)
        .map(([label, value]) => (
          <Row key={label} style={{ justifyContent: 'space-between' }}>
            <Body muted style={{ fontSize: 14, flex: 1 }}>{label}</Body>
            <Body style={{ fontSize: 14, fontWeight: '600' }}>{value}</Body>
          </Row>
        ))}
      {canShare && r.shops ? <Button label={t('Share report')} variant="secondary" onPress={share} /> : null}
    </Card>
  );
}

export function Budget() {
  const { profile } = useProfile();
  const { recommendation: rec } = useData();
  const { purchases } = usePurchases();
  const current = weekOf(new Date(), profile.planStart);
  const [picked, setWeek] = useState(current);
  // after "Start a new week" the weeks are counted from the new start: never show one past this week
  const week = Math.min(picked, current);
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
    return { label: isCurrent && i === todayIdx ? t('Today') : dayName(d), value, detail: `${dayName(d)} ${shortDate(d)}` };
  });

  return (
    <Screen>
      <View style={{ gap: 4 }}>
        <Title>{t('Budget')}</Title>
        <Row style={{ justifyContent: 'space-between' }}>
          <Pressable onPress={() => setWeek(week - 1)} accessibilityRole="button" accessibilityLabel={t('Previous week')} hitSlop={10}>
            <Text style={styles.nav}>‹</Text>
          </Pressable>
          <Body style={{ fontWeight: '600' }}>
            {isCurrent ? t('This week') : week === current - 1 ? t('Last week') : t('Week')} · {shortDate(start)} – {shortDate(end)}
          </Body>
          <Pressable
            onPress={() => setWeek(Math.min(current, week + 1))}
            disabled={isCurrent}
            accessibilityRole="button"
            accessibilityLabel={t('Next week')}
            hitSlop={10}>
            <Text style={[styles.nav, isCurrent && { opacity: 0.25 }]}>›</Text>
          </Pressable>
        </Row>
      </View>

      <Card tone="forest">
        <Text style={styles.onDarkMuted}>{t('Spent of {amount}', { amount: formatEuro(budget) })}</Text>
        <Row style={{ alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <Text style={styles.big}>{formatEuro(summary.spent)}</Text>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={[styles.bigSmall, over && { color: '#F3B8AE' }]}>{formatEuro(Math.abs(summary.remaining))}</Text>
            <Text style={styles.onDarkMuted}>{over ? t('over budget') : t('left')}</Text>
          </View>
        </Row>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${Math.min(100, (summary.spent / Math.max(budget, 1)) * 100)}%` }, over && { backgroundColor: '#F3B8AE' }]} />
        </View>
        {isCurrent && profile.budget.period === 'day' ? (
          <Text style={styles.onDarkMuted}>{t('Today {spent} of {daily}', { spent: formatEuro(spentToday), daily: formatEuro(daily) })}</Text>
        ) : null}
        {isCurrent && rec ? <Text style={styles.onDarkMuted}>{t('This week’s shopping plan: {amount} estimated', { amount: formatEuro(rec.best.productTotal) })}</Text> : null}
      </Card>

      {summary.saved > 0 || savedAll > 0 ? (
        <Card tone="gold">
          <Heading>{t('Saved by shopping smart')}</Heading>
          <Row style={{ justifyContent: 'space-between' }}>
            <View>
              <Text style={styles.saved}>{formatEuro(summary.saved)}</Text>
              <Body muted style={{ fontSize: 13 }}>{isCurrent ? t('this week') : t('that week')}</Body>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.saved}>{formatEuro(savedAll)}</Text>
              <Body muted style={{ fontSize: 13 }}>{t('since you started')}</Body>
            </View>
          </Row>
          <Body muted style={{ fontSize: 12 }}>{t('Estimate: what the items you logged cost on average across your stores, minus their price at the store Avanta picked.')}</Body>
        </Card>
      ) : null}

      {adding ? (
        <AddExpense onDone={() => setAdding(false)} />
      ) : (
        <Row style={{ gap: Spacing.md }}>
          <Button label={t('Add expense')} variant="secondary" onPress={() => { setWeek(current); setAdding(true); }} style={{ flex: 1 }} />
          <Button label={t('Log from list')} variant="secondary" onPress={() => router.navigate('/list')} style={{ flex: 1 }} />
        </Row>
      )}

      {summary.purchases.length ? (
        <>
          <Card>
            <Heading>{t('Spending by day')}</Heading>
            <BarChart
              key={`days-${week}`}
              bars={dayBars}
              reference={profile.budget.period === 'day' ? daily : undefined}
              referenceLabel={t('daily budget {amount}', { amount: formatEuro(daily) })}
            />
          </Card>

          <Card>
            <Heading>{t('By store')}</Heading>
            <HBars rows={summary.byStore.map((s) => ({ label: storeName(s.chain), value: s.amount, dot: s.chain === 'other' ? Colors.sage : CHAINS[s.chain].color }))} />
          </Card>
        </>
      ) : (
        <Card>
          <Body muted>
            {isCurrent ? t('No spending logged this week yet.') : t('No spending logged that week.')} {t('After you shop, tap “Log this shop” on your list, or add an expense here.')}
          </Body>
        </Card>
      )}

      <MonthlyReport purchases={purchases} weekly={budget} />

      {history.length >= 2 ? (
        <Card>
          <Heading>{t('Budget performance')}</Heading>
          <Body muted style={{ fontSize: 14 }}>
            {t('Within budget {n} of {total} weeks', { n: within, total: history.length })}
          </Body>
          <BarChart
            key={`weeks-${history.length}`}
            bars={history.map((h) => ({ label: shortDate(h.start).replace(' ', '\n'), value: h.spent, detail: t('Week of {date}', { date: shortDate(h.start) }), over: !h.within }))}
            reference={budget}
            referenceLabel={t('budget {amount}', { amount: formatEuro(budget) })}
            initial={history.length - 1}
          />
        </Card>
      ) : null}

      {summary.purchases.length ? (
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <Heading>{t('Expenses')}</Heading>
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
  monthBig: { fontSize: 30, fontWeight: '700', color: Colors.forest, letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  monthSide: { fontSize: 20, fontWeight: '700', color: Colors.text, fontVariant: ['tabular-nums'] },
  monthTrack: { height: 8, borderRadius: 4, backgroundColor: Colors.sageLight, overflow: 'hidden' },
  monthFill: { height: 8, borderRadius: 4, backgroundColor: Colors.forest },
  today: { position: 'absolute', top: 0, bottom: 0, width: 2, backgroundColor: Colors.gold },
  amount: { fontSize: 16, fontWeight: '700', color: Colors.text, fontVariant: ['tabular-nums'] },
  remove: { fontSize: 13, color: Colors.danger, fontWeight: '600' },
  error: { color: Colors.danger, fontSize: 13 },
});
