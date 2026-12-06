import { Image } from 'react-native';

/** Horizontal Avanta logo: forest symbol and wordmark, for cream backgrounds. Source: assets/brand/logo-horizontal.svg. */
const SOURCE = require('@/assets/images/logo-horizontal.png');
const ASPECT = 541 / 132;

export function Logo({ height = 24 }: { height?: number }) {
  return <Image source={SOURCE} style={{ height, width: height * ASPECT }} accessibilityRole="image" accessibilityLabel="Avanta" />;
}
