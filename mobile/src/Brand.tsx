import { Image } from 'react-native';

export function Brand({ large = false }: { large?: boolean }) {
  return (
    <Image
      source={require('../assets/brand/fincore.png')}
      accessible
      accessibilityLabel="FinCore"
      resizeMode="contain"
      style={{ width: large ? 210 : 126, maxWidth: '100%', height: large ? 52 : 31 }}
    />
  );
}

