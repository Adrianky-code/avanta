import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge, Body, Card, ChainDot, Divider, Heading, Row, Screen, Title } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { APPLIANCES, CHAINS, ITEM_BY_ID } from '@/data/catalog';
import { RECIPE_BY_ID, SLOT_LABEL } from '@/data/recipes';
import { servingCost } from '@/engine/planner';
import { formatAmount, formatEuro } from '@/engine/pricing';
import { useData } from '@/state/data';
import { useProfile } from '@/state/profile';

function BackButton() {
  return (
    <Pressable
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/meals'))}
      accessibilityRole="button"
      accessibilityLabel="Back"
      style={styles.back}>
      <Text style={styles.backText}>‹ Back</Text>
    </Pressable>
  );
}

export function RecipeScreen() {
  const { id, portions: portionsParam } = useLocalSearchParams<{ id: string; portions?: string }>();
  const { profile } = useProfile();
  const { plan, unitCost, recommendation } = useData();
  const recipe = RECIPE_BY_ID[id];
  const facts = plan?.facts[recipe?.id ?? ''];
  const portions = Math.max(1, parseInt(portionsParam ?? '', 10) || profile.household || 1);

  if (!recipe || !plan || !facts) {
    return (
      <Screen tabs={false}>
        <BackButton />
        <Body muted>This recipe doesn’t fit your current settings.</Body>
      </Screen>
    );
  }

  const storeOf = (itemId: string) => recommendation?.best.lines.find((l) => l.line.item.id === itemId)?.priced?.chain;
  const usable = recipe.needs?.filter((a) => profile.appliances.includes(a)) ?? [];
  const skippedOptional = recipe.ingredients.filter((i) => i.optional && !facts.ingredients.some((f) => f.item.id === i.item));

  return (
    <Screen tabs={false}>
      <BackButton />
      <View style={{ gap: 4 }}>
        <Text style={styles.slots}>{recipe.slots.map((s) => SLOT_LABEL[s]).join(' · ')}</Text>
        <Title>{recipe.en}</Title>
        <Body muted>{recipe.bg}</Body>
      </View>

      <Row style={{ flexWrap: 'wrap', gap: Spacing.sm }}>
        <Badge label={`${recipe.minutes} min`} tone="sage" />
        <Badge label={`${formatEuro(servingCost(plan, recipe.id, unitCost))} per serving`} />
        <Badge label={`${facts.kcal} kcal`} tone="sage" />
        <Badge label={`${facts.protein} g protein`} tone="sage" />
      </Row>
      {usable.length ? (
        <Body muted style={{ fontSize: 14 }}>
          With your {usable.map((a) => APPLIANCES.find((x) => x.id === a)?.label.toLowerCase()).join(' or ')}.
        </Body>
      ) : null}

      <Card>
        <Heading>Ingredients for {portions} {portions === 1 ? 'serving' : 'servings'}</Heading>
        {facts.ingredients.map((ing, i) => {
          const chain = storeOf(ing.item.id);
          return (
            <View key={ing.item.id}>
              {i ? <Divider /> : null}
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.ingredient}>
                    {ing.item.en}
                    {ing.optional ? <Text style={styles.optional}>  optional</Text> : null}
                  </Text>
                  <Body muted style={{ fontSize: 13 }}>{ing.item.bg}</Body>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.amount}>{formatAmount(ing.qty * portions, ing.item.unit)}</Text>
                  {chain ? (
                    <Row style={{ gap: 4 }}>
                      <ChainDot color={CHAINS[chain].color} />
                      <Body muted style={{ fontSize: 12 }}>{CHAINS[chain].name}</Body>
                    </Row>
                  ) : ing.optional ? (
                    <Body muted style={{ fontSize: 12 }}>if you have it</Body>
                  ) : null}
                </View>
              </Row>
            </View>
          );
        })}
        <Body muted style={{ fontSize: 13 }}>Plus salt, pepper and spices.</Body>
        {skippedOptional.length ? (
          <Body muted style={{ fontSize: 13 }}>Left out for you: {skippedOptional.map((i) => ITEM_BY_ID[i.item].en.toLowerCase()).join(', ')}.</Body>
        ) : null}
      </Card>

      <Card>
        <Heading>Method</Heading>
        {recipe.steps.map((step, i) => (
          <Row key={i} style={{ alignItems: 'flex-start', gap: Spacing.md }}>
            <View style={styles.stepNum}>
              <Text style={styles.stepNumText}>{i + 1}</Text>
            </View>
            <Body style={{ flex: 1 }}>{step}</Body>
          </Row>
        ))}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  backText: { fontSize: 17, fontWeight: '600', color: Colors.forest },
  slots: { fontSize: 13, fontWeight: '700', color: Colors.gold, textTransform: 'uppercase', letterSpacing: 0.8 },
  ingredient: { fontSize: 16, fontWeight: '600', color: Colors.text },
  optional: { fontSize: 13, fontWeight: '400', color: Colors.textMuted },
  amount: { fontSize: 15, fontWeight: '700', color: Colors.text },
  stepNum: { width: 26, height: 26, borderRadius: 13, backgroundColor: Colors.sageLight, alignItems: 'center', justifyContent: 'center' },
  stepNumText: { fontWeight: '700', color: Colors.forest },
});
