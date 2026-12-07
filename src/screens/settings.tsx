import { useState, type ComponentType } from 'react';
import { router } from 'expo-router';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { openLink } from '@/services/open-link';

import {
  BudgetEditor,
  ChainsEditor,
  FoodEditor,
  KitchenEditor,
  LanguageEditor,
  LocationEditor,
  MealsEditor,
  PrioritiesEditor,
  TravelEditor,
  dietLabel,
  travelLabel,
} from '@/components/preferences';
import { ALLERGENS, FOOD_TAGS, PRIORITIES } from '@/data/catalog';
import { RECIPE_BY_ID, SLOT_LABEL } from '@/data/recipes';
import { formatEuro } from '@/engine/pricing';
import { BackButton, Body, Button, Card, Chip, Heading, Row, Screen, Title } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { PRIVACY_URL } from '@/constants/links';
import { weeklyBudget } from '@/engine/list';
import { useData } from '@/state/data';
import { useProfile } from '@/state/profile';
import { formatDate, getLang, nameOf, t, tn } from '@/i18n';
import { usePurchases } from '@/state/purchases';

/** Recipes the user marked with "I like this" on the recipe page. */
function LikedRecipesEditor() {
  const { profile, update } = useProfile();
  const liked = (profile.likedRecipes ?? []).filter((id) => RECIPE_BY_ID[id]);
  if (!liked.length) return <Body muted style={{ fontSize: 14 }}>{t('Open a recipe and tap “I like this”. Avanta then plans it more often.')}</Body>;
  return (
    <View style={{ gap: Spacing.sm }}>
      <Body muted style={{ fontSize: 14 }}>{t('Planned more often, as long as they fit your food choices, kitchen and budget.')}</Body>
      {liked.map((id) => (
        <Row key={id} style={{ justifyContent: 'space-between' }}>
          <Pressable onPress={() => router.push({ pathname: '/recipe/[id]', params: { id } })} accessibilityRole="button" style={{ flex: 1 }}>
            <Text style={styles.likedName}>♥ {nameOf(RECIPE_BY_ID[id])}</Text>
          </Pressable>
          <Chip label={t('Remove')} onPress={() => update({ likedRecipes: liked.filter((x) => x !== id) })} />
        </Row>
      ))}
    </View>
  );
}

function Section({ title, summary, Editor }: { title: string; summary: string; Editor: ComponentType }) {
  const [open, setOpen] = useState(false);
  return (
    <Card>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <Heading>{title}</Heading>
            <Body muted style={{ fontSize: 14 }} >{summary}</Body>
          </View>
          <Text style={styles.chevron}>{open ? '−' : '+'}</Text>
        </Row>
      </Pressable>
      {open ? (
        <View style={{ marginTop: Spacing.sm }}>
          <Editor />
        </View>
      ) : null}
    </Card>
  );
}

export function Settings() {
  const { profile, reset: resetProfile } = useProfile();
  const { clear: clearPurchases } = usePurchases();
  const { index, refresh, clearChecked } = useData();
  const reset = () => {
    resetProfile();
    clearPurchases();
    clearChecked();
  };

  const confirmReset = () => {
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.(`${t('Start over?')}\n${t('This deletes everything Avanta saved on this phone: preferences, list and spending.')}`)) reset();
      return;
    }
    Alert.alert(t('Start over?'), t('This deletes everything Avanta saved on this phone: preferences, list and spending.'), [
      { text: t('Cancel'), style: 'cancel' },
      { text: t('Start over'), style: 'destructive', onPress: reset },
    ]);
  };

  return (
    <Screen tabs={false}>
      <BackButton />
      <Title>{t('Profile')}</Title>
      <Section title={t('Language')} summary={getLang() === 'bg' ? 'Български' : 'English'} Editor={LanguageEditor} />
      <Section
        title={t('Budget & household')}
        summary={`${profile.budget.period === 'day' ? t('{amount} per day', { amount: formatEuro(profile.budget.amount) }) : t('{amount} per week', { amount: formatEuro(profile.budget.amount) })}${profile.budget.period === 'day' ? ` (${t('{amount} per week', { amount: formatEuro(weeklyBudget(profile), 0) })})` : ''} · ${tn(profile.household, '{n} person', '{n} people')}`}
        Editor={BudgetEditor}
      />
      <Section title={t('Location')} summary={`${profile.city?.name ?? t('No city')} · ${t('{n} km radius', { n: profile.radiusKm })}`} Editor={LocationEditor} />
      <Section title={t('Stores')} summary={tn(profile.chains.length, '{n} chain selected', '{n} chains selected')} Editor={ChainsEditor} />
      <Section title={t('Kitchen')} summary={tn(profile.appliances.length, '{n} appliance', '{n} appliances')} Editor={KitchenEditor} />
      <Section
        title={t('Food')}
        summary={[
          dietLabel(profile.diet),
          ...profile.avoid.map((a) => t('no {what}', { what: FOOD_TAGS.find((x) => x.id === a)!.label.toLowerCase() })),
          ...profile.allergies.map((a) => t('{what} allergy', { what: ALLERGENS.find((x) => x.id === a)!.label })),
        ].join(' · ')}
        Editor={FoodEditor}
      />
      <Section title={t('Meals at home')} summary={profile.meals.map((m) => SLOT_LABEL[m]).join(', ')} Editor={MealsEditor} />
      <Section
        title={t('Liked recipes')}
        summary={(profile.likedRecipes ?? []).length ? tn((profile.likedRecipes ?? []).length, '{n} recipe', '{n} recipes') : t('None yet')}
        Editor={LikedRecipesEditor}
      />
      <Section title={t('Priorities')} summary={profile.priorities.map((p) => PRIORITIES.find((x) => x.id === p)!.label).join(' › ') || t('None')} Editor={PrioritiesEditor} />
      <Section
        title={t('Getting to the shops')}
        summary={`${travelLabel(profile.travel)} · ${t('extra store worth {amount}', { amount: formatEuro(profile.extraStoreCost, Number.isInteger(profile.extraStoreCost) ? 0 : 2) })}`}
        Editor={TravelEditor}
      />

      <Card tone="sage">
        <Heading>{t('About the prices')}</Heading>
        <Body>
          {t('Supermarkets with large turnover must report their prices every day to the Consumer Protection Commission (КЗП). Avanta uses that open data from kolkostruva.bg.')}{' '}
          {index ? t('Last report: {date}.', { date: formatDate(new Date(`${index.date}T12:00:00`), { day: 'numeric', month: 'long', year: 'numeric' }) }) : ''}{' '}
          {t('Prices can differ from the shelf. Promo end dates come from the chains’ own websites, where they publish them.')}{' '}
          {t('Store locations © OpenStreetMap contributors.')}
        </Body>
        <Button label={t('Refresh prices & stores')} variant="secondary" onPress={refresh} />
      </Card>

      <Button label={t('Privacy policy')} variant="ghost" onPress={() => openLink(PRIVACY_URL)} />
      <Button label={t('Start over')} variant="ghost" onPress={confirmReset} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  likedName: { fontSize: 15, fontWeight: '600', color: Colors.forest },
  chevron: { fontSize: 24, color: Colors.forest, width: 24, textAlign: 'center' },
});
