import { useLocalSearchParams } from 'expo-router';

import { AdminMeetingDetailScreen } from '@/components/portal/meetings';

export default function Screen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AdminMeetingDetailScreen id={id} />;
}
