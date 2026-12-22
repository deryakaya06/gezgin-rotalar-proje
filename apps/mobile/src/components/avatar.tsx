import { StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { AccountType } from '@repo/shared';

import { useTheme } from '@/hooks/use-theme';

export function Avatar({ accountType, size }: { accountType?: AccountType; size: number }) {
  const theme = useTheme();
  const label = accountType === 'couple' ? 'Çift hesabı' : 'Arkadaş grubu';

  return (
    <View
      style={[
        styles.fallback,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: accountType === 'couple' ? theme.primarySoft : theme.accentSoft,
        },
      ]}
      accessibilityLabel={`${label}, profil görseli`}
    >
      <Ionicons
        name={accountType === 'couple' ? 'heart' : 'people'}
        size={size * 0.54}
        color={accountType === 'couple' ? theme.primary : theme.accent}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
