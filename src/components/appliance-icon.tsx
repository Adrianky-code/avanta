import { Image, type ImageSourcePropType } from 'react-native';

import type { Appliance } from '@/types';

/** Line icons, black on transparent; tinted where they are shown. */
const ICONS: Record<Appliance, ImageSourcePropType> = {
  stove_electric: require('@/assets/images/appliances/stove_electric.png'),
  stove_gas: require('@/assets/images/appliances/stove_gas.png'),
  oven: require('@/assets/images/appliances/oven.png'),
  airfryer: require('@/assets/images/appliances/airfryer.png'),
  microwave: require('@/assets/images/appliances/microwave.png'),
  multicooker: require('@/assets/images/appliances/multicooker.png'),
  grill: require('@/assets/images/appliances/grill.png'),
  toaster: require('@/assets/images/appliances/toaster.png'),
  fridge: require('@/assets/images/appliances/fridge.png'),
  freezer: require('@/assets/images/appliances/freezer.png'),
};

export function ApplianceIcon({ id, color, size = 30 }: { id: Appliance; color: string; size?: number }) {
  return <Image source={ICONS[id]} style={{ width: size, height: size, tintColor: color }} accessibilityElementsHidden importantForAccessibility="no" />;
}
