import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, Radius, Spacing } from '@/constants/theme';
import { ALLERGENS, APPLIANCES, CHAINS, CHAIN_IDS, FOOD_TAGS, PRIORITIES } from '@/data/catalog';
import { weeklyBudget } from '@/engine/list';
import { cityHasPrices } from '@/services/feed';
import { locate, matchCity } from '@/services/location';
import { formatKm } from '@/services/stores';
import { useData } from '@/state/data';
import { useProfile } from '@/state/profile';
import { SLOT_LABEL, SLOT_ORDER } from '@/data/recipes';
import type { Diet, Priority, Travel } from '@/types';

import { Badge, Body, Button, ChainDot, Chip, ChipRow, Field, Heading, Row } from './ui';

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

export function BudgetEditor() {
  const { profile, update } = useProfile();
  const [text, setText] = useState(String(profile.budget.amount));
  return (
    <View style={s.section}>
      <ChipRow>
        <Chip label="Weekly" selected={profile.budget.period === 'week'} onPress={() => update({ budget: { ...profile.budget, period: 'week' } })} />
        <Chip label="Daily" selected={profile.budget.period === 'day'} onPress={() => update({ budget: { ...profile.budget, period: 'day' } })} />
      </ChipRow>
      <Field
        label={`Budget per ${profile.budget.period === 'day' ? 'day' : 'week'} (€)`}
        keyboardType="decimal-pad"
        value={text}
        onChangeText={(t) => {
          setText(t);
          const n = parseFloat(t.replace(',', '.'));
          if (n > 0) update({ budget: { ...profile.budget, amount: n } });
        }}
      />
      {profile.budget.period === 'day' ? <Body muted>That is €{weeklyBudget(profile).toFixed(2)} a week. Avanta plans one weekly shop.</Body> : null}
      <Heading style={{ marginTop: Spacing.sm }}>People in your household</Heading>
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
      const { coords, cityName } = await locate();
      const found = index ? matchCity(cityName, index) : null;
      const city = found && cityHasPrices(found.ekatte) ? found : null;
      update({ location: coords, ...(city && { city }) });
      if (!city) {
        setMessage(cityName ? `No price data found for “${cityName}”. Pick the nearest city below.` : 'Pick your city below.');
        setPicking(true);
      }
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Could not get your location');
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
      <Button label={busy ? 'Locating…' : profile.location ? 'Update my location' : 'Use my location'} onPress={detect} disabled={busy} />
      {profile.city ? (
        <Body>
          Prices for <Text style={{ fontWeight: '700' }}>{profile.city.name}</Text>
          {profile.location ? '' : ' (no GPS position: distances unknown)'}
        </Body>
      ) : null}
      {message ? <Body muted>{message}</Body> : null}
      {!picking && profile.city ? (
        <Pressable onPress={() => setPicking(true)}>
          <Text style={s.link}>Choose another city</Text>
        </Pressable>
      ) : null}
      {picking || !profile.city ? (
        <View style={{ gap: Spacing.sm }}>
          <Field placeholder="Search city (e.g. Пловдив)" value={query} onChangeText={setQuery} autoCorrect={false} />
          <ChipRow>
            {cities.map((c) => (
              <Chip
                key={c.ekatte}
                label={c.name!}
                selected={profile.city?.ekatte === c.ekatte}
                onPress={() => {
                  update({ city: { ekatte: c.ekatte, name: c.name! } });
                  setPicking(false);
                  setMessage(null);
                }}
              />
            ))}
          </ChipRow>
        </View>
      ) : null}

      <Heading style={{ marginTop: Spacing.sm }}>Search radius</Heading>
      <ChipRow>
        {([2, 5, 10, 20] as const).map((r) => (
          <Chip key={r} label={`${r} km`} selected={profile.radiusKm === r} onPress={() => update({ radiusKm: r })} />
        ))}
      </ChipRow>
      {profile.location && storesError ? <Body muted>{storesError}</Body> : null}
      {profile.location && !storesError && stores.length ? (
        <Body muted>
          {stores.length} supported store{stores.length === 1 ? '' : 's'} within {profile.radiusKm} km. Nearest: {stores[0].name}, {formatKm(stores[0].distanceKm)}.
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
                    ? 'No prices reported in your city'
                    : profile.location
                      ? near.length
                        ? `${near.length} nearby · nearest ${formatKm(near[0].distanceKm)}`
                        : `None within ${profile.radiusKm} km`
                      : 'Prices available'}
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
      <ChipRow>
        {APPLIANCES.map((a) => (
          <Chip key={a.id} label={a.label} selected={profile.appliances.includes(a.id)} onPress={() => update({ appliances: toggle(profile.appliances, a.id) })} />
        ))}
      </ChipRow>
    </View>
  );
}

const DIETS: { id: Diet; label: string }[] = [
  { id: 'omnivore', label: 'I eat everything' },
  { id: 'pescatarian', label: 'Pescatarian' },
  { id: 'vegetarian', label: 'Vegetarian' },
  { id: 'vegan', label: 'Vegan' },
];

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
          <Chip key={d.id} label={d.label} selected={profile.diet === d.id} onPress={() => update({ diet: d.id })} />
        ))}
      </ChipRow>

      <Heading style={{ marginTop: Spacing.sm }}>I don’t eat</Heading>
      <ChipRow>
        {FOOD_TAGS.map((t) => (
          <Chip key={t.id} label={t.label} selected={profile.avoid.includes(t.id)} onPress={() => update({ avoid: toggle(profile.avoid, t.id) })} />
        ))}
      </ChipRow>

      <Heading style={{ marginTop: Spacing.sm }}>Allergies & intolerances</Heading>
      <Body muted>Always excluded. Still check the label: shop data can’t guarantee a product is allergen-free.</Body>
      <ChipRow>
        {ALLERGENS.map((a) => (
          <Chip key={a.id} label={a.label} selected={profile.allergies.includes(a.id)} onPress={() => update({ allergies: toggle(profile.allergies, a.id) })} />
        ))}
      </ChipRow>

      <Heading style={{ marginTop: Spacing.sm }}>Other ingredients to avoid</Heading>
      <Field placeholder="e.g. маслини, olives" value={dislike} onChangeText={setDislike} onSubmitEditing={add} returnKeyType="done" />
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
  const tap = (id: Priority) =>
    update({ priorities: profile.priorities.includes(id) ? profile.priorities.filter((p) => p !== id) : [...profile.priorities, id] });
  return (
    <View style={s.section}>
      <Body muted>Tap in order of importance. Tap again to remove.</Body>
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
          ? 'Some dinners are cooked double, so tomorrow’s lunch is ready.'
          : 'Avanta plans these meals for every day of the week.'}
      </Body>
    </View>
  );
}

const TRAVEL: { id: Travel; label: string }[] = [
  { id: 'walk', label: 'Walk' },
  { id: 'transit', label: 'Public transport' },
  { id: 'car', label: 'Car' },
];

export function TravelEditor() {
  const { profile, update } = useProfile();
  return (
    <View style={s.section}>
      <ChipRow>
        {TRAVEL.map((t) => (
          <Chip key={t.id} label={t.label} selected={profile.travel === t.id} onPress={() => update({ travel: t.id })} />
        ))}
      </ChipRow>
      <Heading style={{ marginTop: Spacing.sm }}>An extra shop is worth it if it saves at least</Heading>
      <ChipRow>
        {[1, 2, 3, 5, 8].map((v) => (
          <Chip key={v} label={`€${v}`} selected={profile.extraStoreCost === v} onPress={() => update({ extraStoreCost: v })} />
        ))}
      </ChipRow>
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
  section: { gap: Spacing.md },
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
