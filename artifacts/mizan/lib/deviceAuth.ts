import * as LocalAuthentication from 'expo-local-authentication';
import { createAuthenticator } from './authenticate';

/** The only place that opens the Face ID / passcode prompt. */
export const authenticate = createAuthenticator((promptMessage) =>
  LocalAuthentication.authenticateAsync({ promptMessage, cancelLabel: 'Annuller', fallbackLabel: 'Brug kode' }),
);

export async function biometricsReady(): Promise<boolean> {
  return (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync());
}
