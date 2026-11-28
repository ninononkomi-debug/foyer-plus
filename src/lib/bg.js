// Nouveautés du conjoint même application fermée : un service Android interroge le serveur ~ toutes les 15 min.
import { supabase } from './supabase.js';
import { isNative } from './security.js';
import { ApkInstaller } from './update.js';
import { SUPABASE_URL, SUPABASE_ANON_KEY, LOCAL_MODE } from '../config.js';

export const bgStatus = { state: 'off' }; // off | ok | sql (code SQL pas encore ajouté) | err
const KEY = (uid) => `orly:bgsecret:${uid}`;

export async function setupBg(store) {
  if (!isNative || LOCAL_MODE || !store.user?.id) return bgStatus;
  try {
    let secret = localStorage.getItem(KEY(store.user.id));
    if (!secret) {
      const { data, error } = await supabase.rpc('bg_register');
      if (error) { bgStatus.state = /bg_register|function|schema cache/i.test(error.message || '') ? 'sql' : 'err'; bgStatus.msg = error.message; return bgStatus; }
      secret = data;
      localStorage.setItem(KEY(store.user.id), secret);
    }
    await ApkInstaller.bgConfig({ url: SUPABASE_URL, anon: SUPABASE_ANON_KEY, secret, since: store.lastPull });
    bgStatus.state = 'ok';
  } catch (e) { bgStatus.state = 'err'; bgStatus.msg = String(e?.message || e); }
  return bgStatus;
}

export function bgForeground(store, fg) {
  if (!isNative || bgStatus.state !== 'ok') return;
  ApkInstaller.bgState({ fg, since: store.lastPull }).catch(() => {});
}

export async function batteryOk() {
  if (!isNative) return true;
  try { return (await ApkInstaller.batteryStatus()).value; } catch (e) { return true; }
}
export function askBattery() { if (isNative) ApkInstaller.askBattery().catch(() => {}); }
