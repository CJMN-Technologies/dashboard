import { supabase } from './supabase';

export interface PushNotificationPayload {
  station: string;
  title: string;
  body: string;
  priority?: 'default' | 'high';
  data?: Record<string, any>;
}

/**
 * Dispatches an Expo Push Notification to all active Ground Control Staff
 * assigned to a target station or corridor-wide.
 */
export async function sendPushToStationOfficers({
  station,
  title,
  body,
  priority = 'high',
  data = {},
}: PushNotificationPayload) {
  try {
    // 1. Fetch registered push tokens for Ground Control Staff assigned to this station
    let query = supabase
      .schema('iam')
      .from('users')
      .select('push_token, station_name, full_name')
      .eq('role', 'Ground Control Staff')
      .not('push_token', 'is', null);

    if (station && station !== 'All Stations') {
      const clean = station.replace(' Station', '').trim();
      query = query.or(`station_name.eq.${clean},station_name.eq.All Stations,station_name.is.null`);
    }

    const { data: officers, error } = await query;

    if (error || !officers || officers.length === 0) {
      console.debug('[Push] No active push tokens registered for target station:', station);
      return { success: false, count: 0, reason: 'No registered tokens found' };
    }

    const tokens = officers.map((o: any) => o.push_token).filter(Boolean);

    if (tokens.length === 0) {
      return { success: false, count: 0 };
    }

    // 2. Prepare Expo Push API message array
    const messages = tokens.map((token: string) => ({
      to: token,
      sound: 'default',
      title: title || `🚨 LRT-2 ALERT: ${station}`,
      body: body || 'Tactical crowd-control intervention dispatched by Command Center.',
      priority: priority,
      channelId: 'lrt2-urgent-alerts',
      data: { ...data, station, timestamp: new Date().toISOString() },
    }));

    // 3. Dispatch to Expo Push Server
    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(messages),
    });

    const result = await response.json();
    console.log(`[Push] Dispatched ${messages.length} notification(s) via Expo Push API:`, result);

    return {
      success: true,
      count: messages.length,
      result,
    };
  } catch (err: any) {
    console.warn('[Push] Error dispatching push notifications:', err);
    return { success: false, error: err.message };
  }
}
