import { useState, type ComponentType } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  BudgetEditor,
  ChainsEditor,
  FoodEditor,
  KitchenEditor,
  LocationEditor,
  MealsEditor,
  PrioritiesEditor,
  TravelEditor,
} from '@/components/preferences';
import { BackButton, Body, Button, Card, Heading, Row, Screen, Title } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { weeklyBudget } from '@/engine/list';
import { useData } from '@/state/data';
import { useProfile } from '@/state/profile';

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
  const { profile, reset } = useProfile();
  const { index, refresh } = useData();

  const confirmReset = () => {
    if (Platform.OS === 'web') return reset();
    Alert.alert('Start over?', 'This clears your preferences and list.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Start over', style: 'destructive', onPress: reset },
    ]);
  };

  return (
    <Screen tabs={false}>
      <BackButton />
      <Title>Profile</Title>
      <Section
        title="Budget & household"
        summary={`€${profile.budget.amount} per ${profile.budget.period}${profile.budget.period === 'day' ? ` (€${weeklyBudget(profile).toFixed(0)}/week)` : ''} · ${profile.household} ${profile.household === 1 ? 'person' : 'people'}`}
        Editor={BudgetEditor}
      />
      <Section title="Location" summary={`${profile.city?.name ?? 'No city'} · ${profile.radiusKm} km radius`} Editor={LocationEditor} />
      <Section title="Stores" summary={`${profile.chains.length} chains selected`} Editor={ChainsEditor} />
      <Section title="Kitchen" summary={`${profile.appliances.length} appliances`} Editor={KitchenEditor} />
      <Section
        title="Food"
        summary={[profile.diet, ...profile.avoid.map((a) => `no ${a}`), ...profile.allergies.map((a) => `${a} allergy`)].join(' · ')}
        Editor={FoodEditor}
      />
      <Section title="Meals at home" summary={profile.meals.join(', ')} Editor={MealsEditor} />
      <Section title="Priorities" summary={profile.priorities.join(' › ') || 'None'} Editor={PrioritiesEditor} />
      <Section title="Getting to the shops" summary={`${profile.travel} · extra store worth €${profile.extraStoreCost}`} Editor={TravelEditor} />

      <Card tone="sage">
        <Heading>About the prices</Heading>
        <Body>
          Supermarkets with large turnover must report their prices every day to the Consumer Protection Commission (КЗП). Avanta uses that open data from
          kolkostruva.bg{index ? `, last report ${index.date}` : ''}. Prices can differ from the shelf, and promo dates aren’t included.
        </Body>
        <Button label="Refresh prices & stores" variant="secondary" onPress={refresh} />
      </Card>

      <Button label="Start over" variant="ghost" onPress={confirmReset} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  chevron: { fontSize: 24, color: Colors.forest, width: 24, textAlign: 'center' },
});
