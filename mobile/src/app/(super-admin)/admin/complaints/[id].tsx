import { useLocalSearchParams } from 'expo-router';

import { AdminComplaintDetailScreen } from '@/components/portal/complaints';

export default function Screen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AdminComplaintDetailScreen id={id} />;
}
