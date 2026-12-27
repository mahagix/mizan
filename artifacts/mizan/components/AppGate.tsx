import React, { ReactNode, useCallback, useEffect, useReducer, useState } from 'react';
import { AppState as RNAppState, Keyboard, Platform, StyleSheet, Text, View } from 'react-native';
import { FullWindowOverlay } from 'react-native-screens';
import { useStore } from '@/context/AppStore';
import { useColors } from '@/hooks/useColors';
import { fonts, Loading } from '@/components/ui';
import { CoverContext, LockScreen } from '@/components/LockScreen';
import { Recovery } from '@/components/Recovery';
import { ToastHost } from '@/components/ToastHost';
import { initialLock, LOCK_MESSAGES, lockReducer, Phase } from '@/lib/appLock';
import { authenticate } from '@/lib/deviceAuth';

const toPhase = (s: string | null | undefined): Phase => (s === 'background' || s === 'inactive' ? s : 'active');

/**
 * Handles data loading, load errors, the optional lock and the privacy cover.
 * Once shown, navigation stays mounted underneath so unsaved text survives.
 */
export function AppGate({ children }: { children: ReactNode }) {
  const { loaded, loadProblem, state, saveFailed, retrySave } = useStore();
  const c = useColors();
  const native = Platform.OS !== 'web';
  const lockEnabled = native && state.settings.biometricLock;
  const [lock, dispatch] = useReducer(lockReducer, toPhase(RNAppState.currentState), initialLock);
  const [authError, setAuthError] = useState<string | null>(null);
  const [contentShown, setContentShown] = useState(false);

  const locked = loaded && lockEnabled && !lock.unlocked;
  // Covers the app switcher preview, also when the lock is off.
  const covered = locked || (native && loaded && state.onboarded && lock.phase !== 'active');

  useEffect(() => {
    const onChange = (s: string) => dispatch({ type: 'phase', phase: toPhase(s), now: Date.now(), lockEnabled });
    const sub = RNAppState.addEventListener('change', onChange);
    // Catch a change that happened before we started listening.
    onChange(toPhase(RNAppState.currentState));
    return () => sub.remove();
  }, [lockEnabled]);

  useEffect(() => {
    if (loaded && !lockEnabled) dispatch({ type: 'lockOff' });
  }, [loaded, lockEnabled]);

  const unlock = useCallback(async () => {
    setAuthError(null);
    const result = await authenticate('Lås MIZAN op');
    if (result === 'success') dispatch({ type: 'unlocked' });
    else setAuthError(LOCK_MESSAGES[result]);
  }, []);

  useEffect(() => {
    if (!locked || !lock.promptDue || lock.phase !== 'active') return;
    dispatch({ type: 'promptStarted' });
    void unlock();
  }, [locked, lock.promptDue, lock.phase, unlock]);

  useEffect(() => {
    if (locked || lock.phase === 'background') Keyboard.dismiss();
  }, [locked, lock.phase]);

  // Nothing private is mounted before the first successful unlock.
  if (loaded && !locked && !contentShown) setContentShown(true);

  const cover = covered ? <LockScreen error={locked ? authError : null} onUnlock={locked ? unlock : undefined} /> : null;

  if (loadProblem) return <Recovery onAuthenticated={() => dispatch({ type: 'unlocked' })} />;
  if (!loaded) return <Loading />;
  if (locked && !contentShown) return <View style={{ flex: 1 }}>{cover}</View>;

  return (
    <View style={{ flex: 1 }}>
      <CoverContext.Provider value={cover}>
        <View style={{ flex: 1 }} accessibilityElementsHidden={covered} importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'}>
          {children}
        </View>
      </CoverContext.Provider>
      {covered ? null : <ToastHost />}
      {saveFailed ? (
        <View style={[styles.banner, { backgroundColor: c.destructive, bottom: 96 }]}>
          <Text style={[styles.bannerText, { color: c.destructiveForeground }]}>Ændringer er ikke gemt. Luk ikke appen.</Text>
          <Text onPress={retrySave} style={[styles.bannerAction, { color: c.destructiveForeground }]} testID="retry-save">Prøv igen</Text>
        </View>
      ) : null}
      {/* On iOS this sits above open pop-up screens and dialogs. */}
      {cover && Platform.OS === 'ios' ? <FullWindowOverlay>{cover}</FullWindowOverlay> : cover}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { position: 'absolute', left: 16, right: 16, borderRadius: 14, padding: 14, flexDirection: 'row', gap: 12, alignItems: 'center' },
  bannerText: { flex: 1, fontFamily: fonts.medium, fontSize: 13.5 },
  bannerAction: { fontFamily: fonts.bold, fontSize: 14 },
});
