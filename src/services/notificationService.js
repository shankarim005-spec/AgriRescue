import { supabase, isSupabaseConfigured } from '../lib/supabaseClient.js';

const LOCAL_NOTIFS_KEY = 'agriresq_local_notifications';
let memoryNotifications = [];

function getLocalNotifications() {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return memoryNotifications;
  }
  try {
    const raw = localStorage.getItem(LOCAL_NOTIFS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return memoryNotifications;
  }
}

function saveLocalNotifications(list) {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    memoryNotifications = list;
    return;
  }
  try {
    localStorage.setItem(LOCAL_NOTIFS_KEY, JSON.stringify(list));
  } catch (err) {
    console.warn('[AgriResQ Notifications] Storage error:', err);
  }
}

/**
 * Fetch all notifications for the active user, merging remote Supabase records
 * and local application notices while deduplicating by ID.
 */
export async function fetchUserNotifications(userId) {
  if (!userId) return [];

  let dbNotifs = [];
  if (isSupabaseConfigured) {
    try {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(50);

      if (!error && Array.isArray(data)) {
        dbNotifs = data;
      }
    } catch (err) {
      console.warn('[AgriResQ Notifications] Remote fetch warning:', err);
    }
  }

  // Merge with local notifications for this user
  const localList = getLocalNotifications().filter((n) => n.user_id === userId || !n.user_id);
  const seenIds = new Set(dbNotifs.map((n) => n.id));
  const merged = [...dbNotifs];

  for (const item of localList) {
    if (!seenIds.has(item.id)) {
      seenIds.add(item.id);
      merged.push(item);
    }
  }

  // Sort newest first
  merged.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
  return merged;
}

/**
 * Mark a single notification as read
 */
export async function markNotificationAsRead(notificationId) {
  if (!notificationId) return;

  if (isSupabaseConfigured && !String(notificationId).startsWith('notif-') && !String(notificationId).startsWith('local-')) {
    try {
      await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', notificationId);
    } catch (err) {
      console.warn('[AgriResQ Notifications] Mark read DB error:', err);
    }
  }

  const list = getLocalNotifications();
  const idx = list.findIndex((n) => n.id === notificationId);
  if (idx !== -1) {
    list[idx].is_read = true;
    saveLocalNotifications(list);
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('agriresq:notification_updated', { detail: { id: notificationId } })
    );
  }
}

/**
 * Mark all notifications as read for current user
 */
export async function markAllNotificationsAsRead(userId) {
  if (!userId) return;

  if (isSupabaseConfigured) {
    try {
      await supabase.rpc('mark_all_notifications_read');
    } catch {
      try {
        await supabase
          .from('notifications')
          .update({ is_read: true })
          .eq('user_id', userId);
      } catch (e) {
        console.warn('[AgriResQ Notifications] Mark all read DB error:', e);
      }
    }
  }

  const list = getLocalNotifications().map((n) =>
    n.user_id === userId || !n.user_id ? { ...n, is_read: true } : n
  );
  saveLocalNotifications(list);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('agriresq:notification_updated', { detail: { all: true, userId } })
    );
  }
}

/**
 * Dispatch an in-app client notification.
 * Dispatches a reactive event so the navbar notification bell updates immediately.
 */
export function addClientNotification({
  userId,
  title,
  message,
  type = 'info',
  referenceId = null,
  referenceType = null,
}) {
  if (!userId || !title) return null;

  const notif = {
    id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    user_id: userId,
    title: String(title).trim(),
    message: String(message || '').trim(),
    type, // 'info' | 'booking' | 'emergency' | 'verification' | 'system'
    reference_id: referenceId,
    reference_type: referenceType,
    is_read: false,
    created_at: new Date().toISOString(),
  };

  // Best-effort remote persistence if client session belongs to target user
  if (isSupabaseConfigured) {
    try {
      supabase
        .from('notifications')
        .insert({
          user_id: userId,
          title: notif.title,
          message: notif.message,
          type: notif.type,
          reference_id: referenceId && !String(referenceId).startsWith('local-') ? referenceId : null,
          reference_type: referenceType,
          is_read: false,
        })
        .then(({ error }) => {
          if (error) {
            // Non-critical; local fallback is already recorded
            console.debug('[AgriResQ Notifications] DB sync note:', error.message);
          }
        })
        .catch(() => {});
    } catch {
      // Quiet failover
    }
  }

  const list = getLocalNotifications();
  list.unshift(notif);
  saveLocalNotifications(list.slice(0, 50));

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('agriresq:notification_created', { detail: notif })
    );
  }

  return notif;
}
