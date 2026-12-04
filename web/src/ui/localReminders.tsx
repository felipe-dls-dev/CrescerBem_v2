// Avisos neste aparelho (Ajustes → Avisos neste aparelho): remédio na hora e consulta daqui a pouco, com o app aberto ou usado há
// pouco. O navegador não deixa um site agendar avisos com o app fechado (isso exigiria um servidor); para isso há o Google Agenda.
// Os avisos são discretos ("Remédio", "Consulta"): nenhum nome aparece na tela de bloqueio.

import { useEffect, useState, useSyncExternalStore } from 'react';
import { PREF_KEYS, Prefs, subscribePrefs } from '../data/prefs';
import { repos } from '../data/repo';
import { now, today } from '../domain/dates';
import { decodeNotified, dueReminders, encodeNotified, pruneNotified, type DueReminder } from '../domain/reminders';
import { Card, showToast } from './components';
import { Icon } from './icons';

const CHECK_EVERY_MS = 30_000;
const KEY = PREF_KEYS.remindersNotified;

export const notificationsSupported = (): boolean => typeof Notification !== 'undefined';

const readNotified = (): Map<string, string> => {
  try {
    return decodeNotified(localStorage.getItem(KEY));
  } catch {
    return new Map();
  }
};
const writeNotified = (map: Map<string, string>) => {
  try {
    localStorage.setItem(KEY, encodeNotified(map));
  } catch {
    /* sem armazenamento: o aviso pode repetir, mas não quebra nada */
  }
};

/** Mostra o aviso pelo service worker (o único jeito no Android) ou, se não houver, direto pela página. */
async function show(r: DueReminder): Promise<void> {
  const options: NotificationOptions = { body: r.body, tag: r.key, data: { url: r.url } };
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    if (registration) return await registration.showNotification(r.title, options);
  } catch {
    /* cai para o aviso da página */
  }
  const n = new Notification(r.title, options);
  n.onclick = () => {
    window.focus();
    window.location.hash = r.url;
    n.close();
  };
}

/** Confere o que está na hora e avisa uma vez só por lembrete. */
export async function checkReminders(): Promise<number> {
  if (!notificationsSupported() || Notification.permission !== 'granted' || !Prefs.getLocalReminders()) return 0;
  const [medications, appointments] = await Promise.all([repos.db.medications.toArray(), repos.db.appointments.toArray()]);
  const known = pruneNotified(readNotified(), today());
  const due = dueReminders({ now: now(), medications, appointments, notified: new Set(known.keys()) });
  for (const r of due) {
    known.set(r.key, today());
    await show(r);
  }
  writeNotified(known);
  return due.length;
}

/** Fica conferindo enquanto o app está aberto (e logo que ele volta à tela). */
export function useLocalReminders(): void {
  const enabled = useSyncExternalStore(subscribePrefs, () => Prefs.getLocalReminders());
  useEffect(() => {
    if (!enabled) return;
    void checkReminders();
    const timer = window.setInterval(() => void checkReminders(), CHECK_EVERY_MS);
    const onVisible = () => document.visibilityState === 'visible' && void checkReminders();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [enabled]);
}

export function LocalRemindersCard() {
  const enabled = useSyncExternalStore(subscribePrefs, () => Prefs.getLocalReminders());
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(notificationsSupported() ? Notification.permission : 'unsupported');

  const turnOn = async () => {
    if (!notificationsSupported()) return;
    const result = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    setPermission(result);
    if (result === 'granted') {
      Prefs.setLocalReminders(true);
      showToast('Avisos ligados neste aparelho.');
    } else {
      showToast('O navegador não permitiu os avisos. Você pode liberar nas configurações do site.');
    }
  };

  const active = enabled && permission === 'granted';
  return (
    <Card>
      <h2>Avisos neste aparelho</h2>
      <p>
        O Crescer Bem avisa na hora do remédio e perto da consulta, <strong>com o app aberto ou usado há pouco</strong>. Com o app fechado, o navegador não deixa um site
        agendar avisos: para isso use o Google Agenda, logo abaixo. Os avisos são discretos: dizem só “Remédio” ou “Consulta”, sem nomes.
      </p>
      {permission === 'unsupported' ? (
        <p className="small-text muted">Este navegador não mostra avisos.</p>
      ) : permission === 'denied' ? (
        <p className="small-text" role="status">
          O navegador bloqueou os avisos deste site. Para usar, libere nas configurações do site e volte aqui.
        </p>
      ) : (
        <p className="small-text" role="status">
          {active ? 'Ligados.' : 'Desligados.'}
        </p>
      )}
      {permission !== 'unsupported' && permission !== 'denied' && (
        <div className="btn-row">
          {active ? (
            <button type="button" className="btn tonal" onClick={() => Prefs.setLocalReminders(false)}>
              Desligar os avisos
            </button>
          ) : (
            <button type="button" className="btn" onClick={() => void turnOn()}>
              <Icon name="check" size={20} />
              Ligar os avisos
            </button>
          )}
        </div>
      )}
    </Card>
  );
}
