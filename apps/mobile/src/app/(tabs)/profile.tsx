import { guest, changeGuest } from '@/store';
import { ThemeSwitch } from '@/components/brand';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { signOut } from 'firebase/auth';

import { ProfileSummary } from '@/components/profile-summary';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ContentColumn, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { auth } from '@/firebase';
import { useTheme } from '@/hooks/use-theme';

export default function ProfileScreen() {
  const { user, profile } = useAuth();
  const router = useRouter();
  const theme = useTheme();
  const scheme = useColorScheme();

  const memberSince = profile?.createdAt?.toDate
    ? profile.createdAt
        .toDate()
        .toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })
    : '—';

  const rows = [
    { icon: 'mail-outline' as const, label: 'E-posta', value: user?.email ?? '—' },
    { icon: 'calendar-outline' as const, label: 'Üyelik tarihi', value: memberSince },
    {
      icon: (scheme === 'dark' ? 'moon-outline' : 'sunny-outline') as 'moon-outline' | 'sunny-outline',
      label: 'Tema',
      value: `${scheme === 'dark' ? 'Koyu' : 'Açık'}`,
    },
    {
      icon: 'shield-checkmark-outline' as const,
      label: 'Oturum',
      value: guest
        ? 'Misafir · Kayıtlar yalnızca bu tarayıcıda'
        : 'Açık — uygulama kapatılıp açılsa da korunur',
    },
  ];

  function handleLogout() {
    // Yönlendirmeyi _layout'taki Stack.Protected yapar.
    if (guest) return changeGuest(false);
    signOut(auth);
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.titleRow}>
            <ThemedText type="subtitle" style={styles.title}>
              Profil
            </ThemedText>
            <ThemeSwitch />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Lider tablosu"
              hitSlop={6}
              onPress={() => router.push('/leaderboard')}
              style={({ pressed }) => [
                styles.headerButton,
                { backgroundColor: theme.backgroundElement },
                pressed && styles.pressed,
              ]}
            >
              <Ionicons name="trophy-outline" size={20} color={theme.text} />
            </Pressable>
          </View>

          <ProfileSummary uid={user?.uid} profile={profile}>
            <View style={styles.searchWrap}>
              <Button title="Gezgin Ara" variant="outline" onPress={() => router.push('/search')} />
            </View>
          </ProfileSummary>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="İstatistiklerim: ziyaretlerin, grafikler ve zevk profilin"
            onPress={() => router.push('/stats')}
            style={({ pressed }) => pressed && styles.pressed}
          >
            <Card style={styles.statsLink}>
              <View style={[styles.statsIcon, { backgroundColor: theme.primarySoft }]}>
                <Ionicons name="bar-chart-outline" size={22} color={theme.primary} />
              </View>
              <View style={styles.statsText}>
                <ThemedText type="defaultSemiBold">İstatistiklerim</ThemedText>
                <ThemedText type="caption" themeColor="textSecondary">
                  Ziyaretlerin, grafikler ve zevk profilin
                </ThemedText>
              </View>
              <Ionicons name="chevron-forward" size={20} color={theme.textSecondary} />
            </Card>
          </Pressable>

          <Card style={styles.rows}>
            {rows.map((row, index) => (
              <View
                key={row.label}
                style={[
                  styles.row,
                  index > 0 && {
                    borderTopColor: theme.border,
                    borderTopWidth: StyleSheet.hairlineWidth,
                  },
                ]}
              >
                <Ionicons name={row.icon} size={20} color={theme.highlight} />
                <View style={styles.rowText}>
                  <ThemedText type="caption" themeColor="textSecondary">
                    {row.label}
                  </ThemedText>
                  <ThemedText type="small">{row.value}</ThemedText>
                </View>
              </View>
            ))}
          </Card>

          <Button title="Çıkış Yap" variant="outline" onPress={handleLogout} />
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { ...ContentColumn, flex: 1 },
  content: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.five,
    gap: Spacing.four,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  title: { flex: 1 },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.6 },
  statsLink: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  statsIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  statsText: { flex: 1, gap: 2 },
  searchWrap: { alignSelf: 'stretch', marginTop: Spacing.three },
  rows: { paddingVertical: 0 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.three,
  },
  rowText: { flex: 1, gap: 2 },
});
