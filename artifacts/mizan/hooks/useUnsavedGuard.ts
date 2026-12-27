import { useCallback, useEffect, useState } from 'react';
import { router, useNavigation, usePreventRemove } from 'expo-router';
import { confirmAction } from '@/components/confirm';

/**
 * Asks before an editor with changed values is closed (back button or swipe).
 * Call the returned function instead of router.back() after saving or deleting.
 */
export function useUnsavedGuard(values: unknown[]) {
  const navigation = useNavigation();
  const snapshot = JSON.stringify(values);
  const [initial] = useState(snapshot);
  // The guard must be switched off before navigating, so leaving happens in an effect.
  const [leave, setLeave] = useState<{ go: () => void } | null>(null);

  usePreventRemove(snapshot !== initial && !leave, ({ data }) => {
    confirmAction('Kassér ændringer?', 'Det, du har skrevet, er ikke gemt.', () => setLeave({ go: () => navigation.dispatch(data.action) }), 'Kassér');
  });

  useEffect(() => {
    leave?.go();
  }, [leave]);

  return useCallback(() => setLeave({ go: () => router.back() }), []);
}
