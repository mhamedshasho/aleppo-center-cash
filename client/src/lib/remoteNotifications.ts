type RemoteNotification = {
  workspaceId: string;
  action: string;
  entity: string;
  title: string;
  body: string;
};

/**
 * Remote push delivery used to call a Supabase Edge Function that is not part
 * of this repository. Neon Data API does not provide a drop-in Edge Functions
 * replacement. Keep the call explicit and non-failing until a server-side
 * OneSignal sender is configured; local notifications continue to work.
 */
export async function sendRemoteNotification(_notification: RemoteNotification) {
  console.warn("[AleppoCenterCash] remote push is not configured on Neon yet");
  return false;
}
