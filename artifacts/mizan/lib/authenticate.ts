/** One authentication prompt at a time, with a simple result. */
export type AuthResult = 'success' | 'cancelled' | 'failed' | 'unavailable';

type Prompt = (message: string) => Promise<{ success: boolean; error?: string }>;

const CANCELLED = ['user_cancel', 'system_cancel', 'app_cancel', 'user_fallback'];
const UNAVAILABLE = ['not_enrolled', 'passcode_not_set', 'not_available'];

export function createAuthenticator(prompt: Prompt) {
  let running: Promise<AuthResult> | null = null;
  return (message: string): Promise<AuthResult> => {
    // A second request joins the prompt that is already open.
    running ??= Promise.resolve()
      .then(() => prompt(message))
      .then((r): AuthResult => {
        if (r.success === true) return 'success';
        if (CANCELLED.includes(r.error ?? '')) return 'cancelled';
        return UNAVAILABLE.includes(r.error ?? '') ? 'unavailable' : 'failed';
      })
      .catch((): AuthResult => 'failed')
      .finally(() => {
        running = null;
      });
    return running;
  };
}
