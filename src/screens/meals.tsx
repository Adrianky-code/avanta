import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { LoadingRow } from '@/components/preferences';
import { Badge, Body, Button, Card, Chip, ChipRow, Field, Heading, Row, Screen, Title } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { CATALOG, ITEM_BY_ID } from '@/data/catalog';
import { SLOT_LABEL } from '@/data/recipes';
import { cheaperSwaps, cookWithWhatYouHave } from '@/engine/extras';
import { exclusionReason } from '@/engine/list';
import { candidatesFor, DAYS, dayLabel, dayNutrition, planDate, servingCost, todayIndex, type PlannedMeal, type WeekPlan } from '@/engine/planner';
import { formatEuro } from '@/engine/pricing';
import { useData } from '@/state/data';
import { useProfile } from '@/state/profile';
import { getLang, nameOf, t } from '@/i18n';

function MealCard({ meal, plan, unitCost, people, liked }: { meal: PlannedMeal; plan: WeekPlan; unitCost: Record<string, number>; people: number; liked: boolean }) {
  const { profile, update } = useProfile();
  const [swapping, setSwapping] = useState(false);
  const key = `${meal.day}:${meal.slot}`;
  const setOverride = (value: string | null) => {
    const next = { ...profile.mealOverrides };
    if (value) next[key] = value;
    else delete next[key];
    update({ mealOverrides: next });
    setSwapping(false);
  };

  if (meal.skipped || meal.empty) {
    return (
      <Card style={styles.mealCard}>
        <Text style={styles.slot}>{SLOT_LABEL[meal.slot]}</Text>
        <Heading style={{ color: Colors.textMuted }}>{meal.skipped ? t('Eating out') : t('No recipe fits your settings')}</Heading>
        {meal.empty ? <Body muted style={{ fontSize: 14 }}>{t('Try adding a kitchen appliance or relaxing a food restriction in Profile.')}</Body> : null}
        {meal.skipped ? <Button label={t('Plan a meal instead')} variant="secondary" onPress={() => setOverride(null)} /> : null}
      </Card>
    );
  }

  const recipe = meal.recipe!;
  const facts = plan.facts[recipe.id];
  const cost = servingCost(plan, recipe.id, unitCost);
  const alternatives = swapping ? candidatesFor(meal.slot, plan, profile).filter((r) => r.id !== recipe.id).slice(0, 5) : [];
  const portions = people * Math.max(1, meal.servings);

  return (
    <Card style={styles.mealCard}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text style={styles.slot}>{SLOT_LABEL[meal.slot]}</Text>
        <Row style={{ gap: 6 }}>
          {recipe.premium ? <Badge label={t('★ Premium')} tone="gold" /> : null}
          {meal.leftover ? <Badge label={t('Leftovers')} tone="sage" /> : null}
          {meal.servings === 2 ? <Badge label={t('Cook double')} tone="gold" /> : null}
          {meal.chosen ? <Badge label={t('Your pick')} tone="sage" /> : null}
        </Row>
      </Row>
      <Pressable
        onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: recipe.id, portions: String(meal.leftover ? people : portions) } })}
        accessibilityRole="button"
        accessibilityHint={t('Opens the recipe')}>
        <Text style={styles.recipeName}>{liked ? '♥ ' : ''}{nameOf(recipe)}</Text>
        {getLang() === 'en' ? <Body muted style={{ fontSize: 14 }}>{recipe.bg}</Body> : null}
        <Body muted style={{ fontSize: 13, marginTop: 4 }}>
          {meal.leftover ? t('Cooked yesterday · reheat') : t('{n} min', { n: recipe.minutes })} · {t('{amount} per serving', { amount: formatEuro(cost) })} · {t('{n} g protein', { n: facts.protein })}
        </Body>
        {meal.servings === 2 ? <Body muted style={{ fontSize: 13 }}>{t('Makes enough for tomorrow’s lunch too.')}</Body> : null}
        <Text style={styles.link}>{t('View recipe')} ›</Text>
      </Pressable>
      {!meal.leftover ? (
        <Row style={{ gap: Spacing.lg }}>
          <Pressable onPress={() => setSwapping(!swapping)} accessibilityRole="button" style={styles.action}>
            <Text style={styles.actionText}>{swapping ? t('Cancel') : t('Swap')}</Text>
          </Pressable>
          <Pressable onPress={() => setOverride('skip')} accessibilityRole="button" style={styles.action}>
            <Text style={styles.actionText}>{t('Eating out')}</Text>
          </Pressable>
          {meal.chosen ? (
            <Pressable onPress={() => setOverride(null)} accessibilityRole="button" style={styles.action}>
              <Text style={styles.actionText}>{t('Undo')}</Text>
            </Pressable>
          ) : null}
        </Row>
      ) : null}
      {swapping ? (
        <View style={styles.swapList}>
          {alternatives.length === 0 ? <Body muted>{t('No other recipes fit this meal.')}</Body> : null}
          {alternatives.map((r) => (
            <Pressable key={r.id} onPress={() => setOverride(r.id)} style={({ pressed }) => [styles.swapRow, pressed && { opacity: 0.7 }]} accessibilityRole="button">
              <View style={{ flex: 1 }}>
                <Text style={styles.swapName}>{r.premium ? '★ ' : ''}{nameOf(r)}</Text>
                <Body muted style={{ fontSize: 13 }}>
                  {t('{n} min', { n: r.minutes })} · {formatEuro(servingCost(plan, r.id, unitCost))} · {t('{n} g protein', { n: plan.facts[r.id].protein })}
                </Body>
              </View>
              <Text style={styles.link}>{t('Choose')}</Text>
            </Pressable>
          ))}
          <Body muted style={{ fontSize: 12 }}>{t('Your shopping list updates to match.')}</Body>
        </View>
      ) : null}
    </Card>
  );
}

/** Dishes that use up food already at home: pantry items plus whatever is ticked on the list. */
function CookFromHome({ plan, people }: { plan: WeekPlan; people: number }) {
  const { profile, update } = useProfile();
  const { checked } = useData();
  const [editing, setEditing] = useState(false);
  const [query, setQuery] = useState('');
  const have = useMemo(() => [...new Set([...profile.pantry, ...Object.keys(checked).filter((id) => checked[id])])], [profile.pantry, checked]);
  const ideas = useMemo(() => cookWithWhatYouHave(plan, have), [plan, have]);
  const foods = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CATALOG.filter((i) => !exclusionReason(i, profile))
      .filter((i) => !q || i.en.toLowerCase().includes(q) || i.bg.toLowerCase().includes(q))
      .sort((a, b) => nameOf(a).localeCompare(nameOf(b), getLang()));
  }, [profile, query]);
  const togglePantry = (id: string) =>
    update({ pantry: profile.pantry.includes(id) ? profile.pantry.filter((x) => x !== id) : [...profile.pantry, id] });

  return (
    <Card>
      <Heading>{t('Cook with what you have')}</Heading>
      {have.length === 0 ? (
        <Body muted style={{ fontSize: 14 }}>{t('Tell Avanta what’s in your kitchen and it suggests dishes that use it up.')}</Body>
      ) : ideas.length === 0 ? (
        <Body muted style={{ fontSize: 14 }}>{t('Nothing fits yet. Add a few more foods you have at home.')}</Body>
      ) : (
        <Body muted style={{ fontSize: 13 }}>{t('From food you have at home and items ticked on your list.')}</Body>
      )}
      {ideas.map((c) => (
        <Pressable
          key={c.recipe.id}
          onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: c.recipe.id, portions: String(people) } })}
          accessibilityRole="button"
          style={({ pressed }) => [styles.swapRow, pressed && { opacity: 0.7 }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.swapName}>{nameOf(c.recipe)}</Text>
            <Body muted style={{ fontSize: 13 }}>
              {t('{n} min', { n: c.recipe.minutes })} ·{' '}
              {c.missing.length ? t('missing: {items}', { items: c.missing.map((id) => nameOf(ITEM_BY_ID[id]).toLowerCase()).join(', ') }) : t('you have everything')}
            </Body>
          </View>
          <Text style={styles.link}>›</Text>
        </Pressable>
      ))}
      <Pressable onPress={() => setEditing(!editing)} accessibilityRole="button" style={styles.action}>
        <Text style={styles.actionText}>
          {editing ? t('Done') : profile.pantry.length ? t('What I have at home ({n})', { n: profile.pantry.length }) : t('Add what I have at home')}
        </Text>
      </Pressable>
      {editing ? (
        <View style={{ gap: Spacing.sm }}>
          <Field placeholder={t('Search food (e.g. eggs, ориз)')} value={query} onChangeText={setQuery} autoCorrect={false} />
          <ChipRow>
            {foods.map((i) => (
              <Chip key={i.id} label={nameOf(i)} selected={profile.pantry.includes(i.id)} onPress={() => togglePantry(i.id)} />
            ))}
          </ChipRow>
          <Body muted style={{ fontSize: 12 }}>{t('Food you have is used in your meals and left off the shopping list.')}</Body>
        </View>
      ) : null}
    </Card>
  );
}

function CheaperSwaps({ plan, unitCost }: { plan: WeekPlan; unitCost: Record<string, number> }) {
  const { profile, update } = useProfile();
  const swaps = useMemo(() => cheaperSwaps(plan, profile, unitCost), [plan, profile, unitCost]);
  if (!swaps.length) return null;
  const total = swaps.reduce((s, x) => s + x.saving, 0);
  return (
    <Card tone="gold">
      <Heading>{t('Cheaper swaps · save up to {amount}', { amount: formatEuro(total) })}</Heading>
      <Body muted style={{ fontSize: 13 }}>{t('Similar meals for your priorities, mostly with food already on your list.')}</Body>
      {swaps.map((s) => (
        <Row key={`${s.meal.day}:${s.meal.slot}`} style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <Body style={{ fontSize: 14 }}>
              {dayLabel(profile.planStart, s.meal.day)} {SLOT_LABEL[s.meal.slot].toLowerCase()}: {nameOf(s.meal.recipe!)} → <Text style={{ fontWeight: '700' }}>{nameOf(s.to)}</Text>
            </Body>
            <Body muted style={{ fontSize: 13 }}>{t('saves {amount}', { amount: formatEuro(s.saving) })}</Body>
          </View>
          <Pressable
            onPress={() => update({ mealOverrides: { ...profile.mealOverrides, [`${s.meal.day}:${s.meal.slot}`]: s.to.id } })}
            accessibilityRole="button"
            accessibilityLabel={t('Swap to {name}', { name: nameOf(s.to) })}
            style={styles.action}>
            <Text style={styles.actionText}>{t('Swap')}</Text>
          </Pressable>
        </Row>
      ))}
    </Card>
  );
}

export function Meals() {
  const { profile } = useProfile();
  const { plan, recommendation: rec, unitCost, loading, startNewWeek } = useData();
  const today = todayIndex(profile.planStart);
  const [day, setDay] = useState(Math.min(Math.max(today, 0), DAYS - 1));
  const people = Math.max(1, profile.household);

  const stats = useMemo(() => {
    if (!plan) return null;
    const eaten = plan.meals.filter((m) => m.recipe).length;
    const cooked = plan.meals.filter((m) => m.recipe && !m.leftover).length;
    const avgProtein = Math.round([...Array(DAYS).keys()].reduce((s, d) => s + dayNutrition(plan, d).protein, 0) / DAYS);
    return { eaten, cooked, avgProtein };
  }, [plan]);

  if (!plan || !stats) {
    return (
      <Screen>
        <Title>{t('Meals')}</Title>
        {loading ? <LoadingRow label={t('Planning your week…')} /> : <Body muted>{t('Set your city and stores in Profile to plan meals.')}</Body>}
      </Screen>
    );
  }

  const total = rec?.best.productTotal ?? 0;
  const perMeal = stats.eaten ? total / (stats.eaten * people) : 0;
  const nutrition = dayNutrition(plan, day);
  const meals = plan.meals.filter((m) => m.day === day);

  return (
    <Screen>
      <View style={{ gap: 4 }}>
        <Title>{t('Meals')}</Title>
        <Body muted>
          {dayLabel(profile.planStart, 0, 'long')} – {dayLabel(profile.planStart, DAYS - 1, 'long')}
        </Body>
      </View>

      {today >= DAYS ? (
        <Card tone="gold">
          <Heading>{t('This plan has ended')}</Heading>
          <Body>{t('Start a new week from today with fresh prices.')}</Body>
          <Button label={t('Plan a new week')} onPress={startNewWeek} />
        </Card>
      ) : null}

      <Card tone="forest">
        <Row style={{ justifyContent: 'space-between' }}>
          {[
            [String(stats.eaten), t('meals')],
            [String(stats.cooked), t('to cook')],
            [formatEuro(perMeal), t('per meal')],
            [t('{n} g', { n: stats.avgProtein }), t('protein a day')],
          ].map(([v, l]) => (
            <View key={l} style={{ alignItems: 'center', flex: 1 }}>
              <Text style={styles.statValue}>{v}</Text>
              <Text style={styles.statLabel}>{l}</Text>
            </View>
          ))}
        </Row>
      </Card>

      {plan.overBudget ? (
        <Card tone="danger">
          <Body>{t('Even the cheapest meals cost more than your budget. Raise it in Profile, or mark some meals as eating out.')}</Body>
        </Card>
      ) : plan.cheaperMeals ? (
        <Body muted style={{ fontSize: 14 }}>{t('Cheaper meals were picked to keep the week within your budget.')}</Body>
      ) : null}

      <CheaperSwaps plan={plan} unitCost={unitCost} />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: Spacing.sm }}>
        {[...Array(DAYS).keys()].map((d) => (
          <Pressable
            key={d}
            onPress={() => setDay(d)}
            accessibilityRole="tab"
            accessibilityState={{ selected: d === day }}
            style={[styles.day, d === day && styles.daySelected]}>
            <Text style={[styles.dayName, d === day && { color: Colors.white }]}>{d === today ? t('Today') : dayLabel(profile.planStart, d)}</Text>
            <Text style={[styles.dayNum, d === day && { color: Colors.white }]}>
              {planDate(profile.planStart, d).getDate()}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      <Body muted style={{ fontSize: 14 }}>
        {t('About {kcal} kcal and {protein} g protein per person from these meals', { kcal: nutrition.kcal, protein: nutrition.protein })}
      </Body>

      {meals.map((m) => (
        <MealCard key={`${m.day}:${m.slot}`} meal={m} plan={plan} unitCost={unitCost} people={people} liked={!!m.recipe && (profile.likedRecipes ?? []).includes(m.recipe.id)} />
      ))}

      <CookFromHome plan={plan} people={people} />

      <Button label={t('Start a new week from today')} variant="ghost" onPress={startNewWeek} />
      <Body muted style={{ fontSize: 12 }}>{t('Nutrition values are estimates from typical food composition.')}</Body>
    </Screen>
  );
}

const styles = StyleSheet.create({
  mealCard: { gap: Spacing.xs },
  slot: { fontSize: 13, fontWeight: '700', color: Colors.gold, textTransform: 'uppercase', letterSpacing: 0.8 },
  recipeName: { fontSize: 18, fontWeight: '700', color: Colors.text },
  link: { color: Colors.forest, fontWeight: '600', fontSize: 14, marginTop: 4 },
  action: { paddingVertical: Spacing.sm, minHeight: 40, justifyContent: 'center' },
  actionText: { color: Colors.forest, fontWeight: '600', fontSize: 15 },
  swapList: { gap: Spacing.xs, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border, paddingTop: Spacing.sm },
  swapRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.sm, minHeight: 48 },
  swapName: { fontSize: 15, fontWeight: '600', color: Colors.text },
  statValue: { fontSize: 20, fontWeight: '700', color: Colors.white },
  statLabel: { fontSize: 12, color: '#C9D8CE', marginTop: 2, textAlign: 'center' },
  day: {
    width: 58,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  daySelected: { backgroundColor: Colors.forest, borderColor: Colors.forest },
  dayName: { fontSize: 12, fontWeight: '600', color: Colors.textMuted },
  dayNum: { fontSize: 18, fontWeight: '700', color: Colors.text },
});
