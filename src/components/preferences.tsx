import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, Radius, Spacing } from '@/constants/theme';
import { ALLERGENS, APPLIANCES, CHAINS, CHAIN_IDS, FOOD_TAGS, PRIORITIES } from '@/data/catalog';
import { maxBudget, parseEuro } from '@/engine/budget';
import { weeklyBudget } from '@/engine/list';
import { cityHasPrices } from '@/services/feed';
import { locate } from '@/services/location';
import { nearestCity } from '@/services/towns';
import { formatKm } from '@/services/stores';
import { useData } from '@/state/data';
import { useProfile } from '@/state/profile';
import { SLOT_LABEL, SLOT_ORDER } from '@/data/recipes';
import type { Diet, Priority, Travel } from '@/types';

import { Badge, Body, Button, ChainDot, Chip, ChipRow, Field, Heading, Row } from './ui';
import { getLang, msg, t, tn } from '@/i18n';
import { formatEuro } from '@/engine/pricing';
import { ApplianceIcon } from '@/components/appliance-icon';

/** Premium meals a week when "Tastier" is switched on. */
const TASTY_TREATS = 2;

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

export function LanguageEditor() {
  const { profile, update } = useProfile();
  const lang = profile.lang ?? getLang();
  return (
    <ChipRow>
      <Chip label="Български" selected={lang === 'bg'} onPress={() => update({ lang: 'bg' })} />
      <Chip label="English" selected={lang === 'en'} onPress={() => update({ lang: 'en' })} />
    </ChipRow>
  );
}

export function BudgetEditor() {
  const { profile, update } = useProfile();
  const [text, setText] = useState(String(+profile.budget.amount.toFixed(2)));
  const max = maxBudget(profile.budget.period);
  // switching weekly/daily keeps the same money: €70 a week becomes €10 a day, not €70 a day
  const setPeriod = (period: 'week' | 'day') => {
    if (period === profile.budget.period) return;
    const amount = Math.min(maxBudget(period), period === 'day' ? Math.round((profile.budget.amount / 7) * 2) / 2 || 0.5 : Math.round(profile.budget.amount * 7 * 100) / 100);
    setText(String(amount));
    update({ budget: { period, amount } });
  };
  return (
    <View style={s.section}>
      <ChipRow>
        <Chip label={t('Weekly')} selected={profile.budget.period === 'week'} onPress={() => setPeriod('week')} />
        <Chip label={t('Daily')} selected={profile.budget.period === 'day'} onPress={() => setPeriod('day')} />
      </ChipRow>
      <Field
        label={profile.budget.period === 'day' ? t('Budget per day (€)') : t('Budget per week (€)')}
        keyboardType="decimal-pad"
        value={text}
        onChangeText={(v) => {
          setText(v);
          const n = parseEuro(v, max);
          if (n != null) update({ budget: { ...profile.budget, amount: n } });
        }}
      />
      {text.trim() !== '' && parseEuro(text, max) == null ? (
        <Body style={{ color: Colors.danger, fontSize: 13 }}>
          {t('Enter an amount between {min} and {max}. Your budget stays {amount}.', { min: formatEuro(0.01), max: formatEuro(max, 0), amount: formatEuro(profile.budget.amount) })}
        </Body>
      ) : null}
      {profile.budget.period === 'day' ? <Body muted>{t('That is {amount} a week. Avanta plans one weekly shop.', { amount: formatEuro(weeklyBudget(profile)) })}</Body> : null}
      <Heading style={{ marginTop: Spacing.sm }}>{t('People in your household')}</Heading>
      <ChipRow>
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <Chip key={n} label={n === 6 ? '6+' : String(n)} selected={profile.household === n} onPress={() => update({ household: n })} />
        ))}
      </ChipRow>
    </View>
  );
}

export function LocationEditor() {
  const { profile, update } = useProfile();
  const { index, stores, storesError } = useData();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [query, setQuery] = useState('');

  const detect = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const { coords } = await locate();
      // the nearest town with prices, worked out on the phone from the feed's town centres
      const city = index ? nearestCity(coords, index, cityHasPrices) : null;
      update({ location: { ...coords, ekatte: city?.ekatte }, ...(city && { city }) });
      if (!city) {
        setMessage(t('No town with prices found near you. Pick the nearest city below.'));
        setPicking(true);
      }
    } catch (e) {
      setMessage(e instanceof Error ? t(e.message) : t('Could not get your location'));
      setPicking(true);
    } finally {
      setBusy(false);
    }
  };

  const cities = useMemo(() => {
    const q = query.trim().toLowerCase();
    // big cities first: Sofia, Plovdiv, Varna, Burgas, then by how many chains report there
    const big = ['68134', '56784', '10135', '07079'];
    const rank = (e: string) => (big.includes(e) ? big.indexOf(e) : big.length);
    return (index?.cities ?? [])
      .filter((c) => c.name && cityHasPrices(c.ekatte) && (!q || c.name.toLowerCase().includes(q)))
      .sort((a, b) => rank(a.ekatte) - rank(b.ekatte) || b.chains.length - a.chains.length || a.name!.localeCompare(b.name!, 'bg'))
      .slice(0, 12);
  }, [index, query]);

  return (
    <View style={s.section}>
      <Button label={busy ? t('Locating…') : profile.location ? t('Update my location') : t('Use my location')} onPress={detect} disabled={busy} />
      {profile.city ? (
        <Body>
          {t('Prices for')} <Text style={{ fontWeight: '700' }}>{profile.city.name}</Text>
          {profile.location ? '' : t(' (no GPS position: distances unknown)')}
        </Body>
      ) : null}
      {message ? <Body muted>{message}</Body> : null}
      {!picking && profile.city ? (
        <Pressable onPress={() => setPicking(true)}>
          <Text style={s.link}>{t('Choose another city')}</Text>
        </Pressable>
      ) : null}
      {picking || !profile.city ? (
        <View style={{ gap: Spacing.sm }}>
          <Field placeholder={t('Search city (e.g. Пловдив)')} value={query} onChangeText={setQuery} autoCorrect={false} />
          <ChipRow>
            {cities.map((c) => (
              <Chip
                key={c.ekatte}
                label={c.name!}
                selected={profile.city?.ekatte === c.ekatte}
                onPress={() => {
                  // right after locating, the town picked is the one the user is in
                  const loc = profile.location && !profile.location.ekatte ? { location: { ...profile.location, ekatte: c.ekatte } } : {};
                  update({ city: { ekatte: c.ekatte, name: c.name! }, ...loc });
                  setPicking(false);
                  setMessage(null);
                }}
              />
            ))}
          </ChipRow>
        </View>
      ) : null}

      <Heading style={{ marginTop: Spacing.sm }}>{t('Search radius')}</Heading>
      <ChipRow>
        {([2, 5, 10, 20] as const).map((r) => (
          <Chip key={r} label={t('{n} km', { n: r })} selected={profile.radiusKm === r} onPress={() => update({ radiusKm: r })} />
        ))}
      </ChipRow>
      {profile.location && storesError ? <Body muted>{t(storesError)}</Body> : null}
      {profile.location && !storesError && stores.length ? (
        <Body muted>
          {tn(stores.length, '{n} supported store within {km} km.', '{n} supported stores within {km} km.', { km: profile.radiusKm })}{' '}
          {t('Nearest: {name}, {distance}.', { name: stores[0].name, distance: formatKm(stores[0].distanceKm) })}
        </Body>
      ) : null}
    </View>
  );
}

export function ChainsEditor() {
  const { profile, update } = useProfile();
  const { stores, index } = useData();
  const cityChains = index?.cities.find((c) => c.ekatte === profile.city?.ekatte)?.chains;
  return (
    <View style={s.section}>
      {CHAIN_IDS.map((id) => {
        const near = stores.filter((st) => st.chain === id);
        const noPrices = cityChains && !cityChains.includes(id);
        const selected = profile.chains.includes(id);
        return (
          <Pressable
            key={id}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: selected }}
            onPress={() => update({ chains: toggle(profile.chains, id) })}
            style={[s.option, selected && s.optionSelected]}>
            <Row style={{ flex: 1 }}>
              <ChainDot color={CHAINS[id].color} />
              <View style={{ flex: 1 }}>
                <Text style={s.optionTitle}>{CHAINS[id].name}</Text>
                <Text style={s.optionHint}>
                  {noPrices
                    ? t('No prices reported in your city')
                    : profile.location
                      ? near.length
                        ? t('{n} nearby · nearest {distance}', { n: near.length, distance: formatKm(near[0].distanceKm) })
                        : t('None within {n} km', { n: profile.radiusKm })
                      : t('Prices available')}
                </Text>
              </View>
            </Row>
            <Text style={[s.check, selected && { color: Colors.forest }]}>{selected ? '✓' : ''}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function KitchenEditor() {
  const { profile, update } = useProfile();
  return (
    <View style={s.section}>
      <View style={s.tiles}>
        {APPLIANCES.map((a) => {
          const on = profile.appliances.includes(a.id);
          return (
            <Pressable
              key={a.id}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={a.label.replace(/\u00ad/g, '')}
              onPress={() => update({ appliances: toggle(profile.appliances, a.id) })}
              style={({ pressed }) => [s.tile, on && s.tileOn, pressed && { opacity: 0.8 }]}>
              <ApplianceIcon id={a.id} color={on ? Colors.white : Colors.forest} />
              <Text style={[s.tileText, on && s.tileTextOn]} numberOfLines={2}>{a.short ?? a.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const DIETS: { id: Diet; label: string }[] = [
  { id: 'omnivore', label: msg('I eat everything') },
  { id: 'pescatarian', label: msg('Pescatarian') },
  { id: 'vegetarian', label: msg('Vegetarian') },
  { id: 'vegan', label: msg('Vegan') },
];

export const dietLabel = (d: Diet) => t(DIETS.find((x) => x.id === d)!.label);

export function FoodEditor() {
  const { profile, update } = useProfile();
  const [dislike, setDislike] = useState('');
  const add = () => {
    const v = dislike.trim();
    if (v && !profile.dislikes.includes(v)) update({ dislikes: [...profile.dislikes, v] });
    setDislike('');
  };
  return (
    <View style={s.section}>
      <ChipRow>
        {DIETS.map((d) => (
          <Chip key={d.id} label={t(d.label)} selected={profile.diet === d.id} onPress={() => update({ diet: d.id })} />
        ))}
      </ChipRow>

      <Heading style={{ marginTop: Spacing.sm }}>{t('I don’t eat')}</Heading>
      <ChipRow>
        {FOOD_TAGS.map((tag) => (
          <Chip key={tag.id} label={tag.label} selected={profile.avoid.includes(tag.id)} onPress={() => update({ avoid: toggle(profile.avoid, tag.id) })} />
        ))}
      </ChipRow>

      <Heading style={{ marginTop: Spacing.sm }}>{t('Allergies & intolerances')}</Heading>
      <Body muted>{t('Always excluded. Still check the label: shop data can’t guarantee a product is allergen-free.')}</Body>
      <ChipRow>
        {ALLERGENS.map((a) => (
          <Chip key={a.id} label={a.label} selected={profile.allergies.includes(a.id)} onPress={() => update({ allergies: toggle(profile.allergies, a.id) })} />
        ))}
      </ChipRow>

      <Heading style={{ marginTop: Spacing.sm }}>{t('Other ingredients to avoid')}</Heading>
      <Field placeholder={t('e.g. маслини, olives')} value={dislike} onChangeText={setDislike} onSubmitEditing={add} returnKeyType="done" />
      <ChipRow>
        {profile.dislikes.map((d) => (
          <Chip key={d} label={`${d}  ✕`} selected onPress={() => update({ dislikes: profile.dislikes.filter((x) => x !== d) })} />
        ))}
      </ChipRow>
    </View>
  );
}

export function PrioritiesEditor() {
  const { profile, update } = useProfile();
  const tap = (id: Priority) => {
    const on = !profile.priorities.includes(id);
    const priorities = on ? [...profile.priorities, id] : profile.priorities.filter((p) => p !== id);
    // "Tastier" also plans premium meals from the savings (2 a week unless more were chosen); off turns them off
    if (id === 'tasty') update({ priorities, treats: on ? Math.max(profile.treats ?? 0, TASTY_TREATS) : 0 });
    else update({ priorities });
  };
  return (
    <View style={s.section}>
      <Body muted>{t('Tap in order of importance. Tap again to remove.')}</Body>
      {PRIORITIES.map((p) => {
        const rank = profile.priorities.indexOf(p.id);
        return (
          <Pressable key={p.id} onPress={() => tap(p.id)} style={[s.option, rank >= 0 && s.optionSelected]} accessibilityRole="button">
            <View style={{ flex: 1 }}>
              <Text style={s.optionTitle}>{p.label}</Text>
              <Text style={s.optionHint}>{p.hint}</Text>
            </View>
            {rank >= 0 ? <Badge label={`#${rank + 1}`} tone="sage" /> : null}
          </Pressable>
        );
      })}
      {profile.priorities.includes('tasty') ? (
        <View style={s.notice}>
          <Text style={s.noticeTitle}>{t('★ Costs a little more')}</Text>
          <Body style={{ fontSize: 14 }}>
            {t('Avanta picks richer dishes and plans up to {n} premium meals a week (trout, beef, pork tenderloin). They use at most half of what your budget saves, so you save less, but the week never goes over budget. Change the number on Home.', { n: profile.treats || TASTY_TREATS })}
          </Body>
        </View>
      ) : null}
    </View>
  );
}

export function MealsEditor() {
  const { profile, update } = useProfile();
  return (
    <View style={s.section}>
      <ChipRow>
        {SLOT_ORDER.map((slot) => (
          <Chip
            key={slot}
            label={SLOT_LABEL[slot]}
            selected={profile.meals.includes(slot)}
            onPress={() => {
              const next = toggle(profile.meals, slot);
              if (next.length) update({ meals: SLOT_ORDER.filter((x) => next.includes(x)) });
            }}
          />
        ))}
      </ChipRow>
      <Body muted>
        {profile.meals.includes('lunch') && profile.meals.includes('dinner')
          ? t('Some dinners are cooked double, so tomorrow’s lunch is ready.')
          : t('Avanta plans these meals for every day of the week.')}
      </Body>
    </View>
  );
}

const TRAVEL: { id: Travel; label: string }[] = [
  { id: 'walk', label: msg('Walk') },
  { id: 'transit', label: msg('Public transport') },
  { id: 'car', label: msg('Car') },
];

export const travelLabel = (v: Travel) => t(TRAVEL.find((x) => x.id === v)!.label);

/** Quick picks for what a second store must save; any other amount can be typed. */
const EXTRA_STORE_PICKS = [1, 3, 5];
const MAX_EXTRA_STORE_COST = 100;

export function TravelEditor() {
  const { profile, update } = useProfile();
  const custom = !EXTRA_STORE_PICKS.includes(profile.extraStoreCost);
  const [text, setText] = useState(custom ? String(profile.extraStoreCost) : '');
  const [invalid, setInvalid] = useState(false);
  const pick = (v: number) => { setText(''); setInvalid(false); update({ extraStoreCost: v }); };
  const type = (v: string) => {
    setText(v);
    if (!v.trim()) return setInvalid(false);
    const n = parseEuro(v, MAX_EXTRA_STORE_COST);
    setInvalid(n === null);
    if (n !== null) update({ extraStoreCost: n });
  };
  return (
    <View style={s.section}>
      <ChipRow>
        {TRAVEL.map((tr) => (
          <Chip key={tr.id} label={t(tr.label)} selected={profile.travel === tr.id} onPress={() => update({ travel: tr.id })} />
        ))}
      </ChipRow>
      <Heading style={{ marginTop: Spacing.sm }}>{t('An extra shop is worth it if it saves at least')}</Heading>
      <ChipRow>
        {EXTRA_STORE_PICKS.map((v) => (
          <Chip key={v} label={formatEuro(v, 0)} selected={profile.extraStoreCost === v && !text} onPress={() => pick(v)} />
        ))}
      </ChipRow>
      <Field
        placeholder={t('Another amount, €')}
        value={text}
        onChangeText={type}
        keyboardType="decimal-pad"
        returnKeyType="done"
      />
      {invalid ? <Body muted>{t('Type an amount from 0.01 to {max} €.', { max: MAX_EXTRA_STORE_COST })}</Body> : null}
      <Body muted>
        {profile.travel === 'car'
          ? t('On top of this, Avanta counts the fuel for the trip at this week’s average pump prices.')
          : profile.travel === 'transit'
            ? t('On top of this, Avanta counts two city-transport tickets.')
            : t('Walking costs nothing extra, so only this amount counts.')}
      </Body>
    </View>
  );
}

export function LoadingRow({ label }: { label: string }) {
  return (
    <Row>
      <ActivityIndicator color={Colors.forest} />
      <Body muted>{label}</Body>
    </Row>
  );
}

const s = StyleSheet.create({
  notice: { gap: 4, padding: Spacing.md, borderRadius: Radius.md, backgroundColor: Colors.goldLight },
  noticeTitle: { fontSize: 14, fontWeight: '700', color: '#7A5B1E' },
  section: { gap: Spacing.md },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: Spacing.sm },
  tile: {
    width: '31.5%',
    minHeight: 92,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 3,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  tileOn: { backgroundColor: Colors.forest, borderColor: Colors.forest },
  tileText: { fontSize: 12.5, lineHeight: 16, textAlign: 'center', color: Colors.text },
  tileTextOn: { color: Colors.white },
  link: { color: Colors.forest, fontWeight: '600', fontSize: 15 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.lg,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  optionSelected: { borderColor: Colors.forest, backgroundColor: Colors.sageLight },
  optionTitle: { fontSize: 16, fontWeight: '600', color: Colors.text },
  optionHint: { fontSize: 13, color: Colors.textMuted, marginTop: 2 },
  check: { fontSize: 18, fontWeight: '700', width: 20, textAlign: 'center', color: 'transparent' },
});
