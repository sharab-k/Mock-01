import { Pressable, StyleSheet } from 'react-native';
import { router, type Href } from 'expo-router';
import { ChevronRight, MessageSquareWarning, ScrollText, Users2 } from 'lucide-react-native';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

// Menu rows for Complaints, Parents teacher meetings and Rules. Parents live under /parent/*,
// admissions admins under /office/*, super admins under /admin/*.
const BASE = { parent: '/parent', admissions: '/office', super: '/admin' } as const;

export function PortalMenuLinks({ role }: { role: keyof typeof BASE }) {
  const theme = useTheme();
  const base = BASE[role];
  const items = [
    { label: 'Complaints', path: 'complaints', Icon: MessageSquareWarning },
    { label: 'Parents teacher meetings', path: 'meetings', Icon: Users2 },
    { label: 'Rules and regulations', path: 'rules', Icon: ScrollText },
  ];
  return (
    <>
      {items.map(({ label, path, Icon }) => (
        <Pressable key={path} onPress={() => router.push(`${base}/${path}` as Href)}>
          <Card style={styles.row}>
            <Icon size={18} color={theme.textMuted} />
            <ThemedText variant="bodyMedium" style={{ flex: 1 }}>{label}</ThemedText>
            <ChevronRight size={16} color={theme.textMuted} />
          </Card>
        </Pressable>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
});
