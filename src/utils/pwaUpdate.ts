import { registerSW } from 'virtual:pwa-register';

const SW_RELOAD_GUARD_KEY = 'kra_sw_reloaded_at';

let activeRegistration: ServiceWorkerRegistration | null = null;
let updateRegistered = false;
let reloading = false;

function reloadWithGuard(force = false): void {
  if (reloading || typeof window === 'undefined') return;
  if (!force) {
    try {
      const last = Number(sessionStorage.getItem(SW_RELOAD_GUARD_KEY) || 0);
      if (Date.now() - last < 15000) return;
      sessionStorage.setItem(SW_RELOAD_GUARD_KEY, String(Date.now()));
    } catch {
      // Ignore sessionStorage restrictions
    }
  }
  reloading = true;
  window.location.reload();
}

export function initAppServiceWorker(): void {
  if (updateRegistered || typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }
  updateRegistered = true;

  const hadController = Boolean(navigator.serviceWorker.controller);

  const checkRegUpdate = () => {
    if (activeRegistration) {
      void activeRegistration.update().catch(() => {});
    } else {
      void navigator.serviceWorker
        .getRegistration()
        .then((reg) => reg?.update().catch(() => {}))
        .catch(() => {});
    }
  };

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return;
    window.dispatchEvent(new Event('kra-sw-update-available'));
    reloadWithGuard(false);
  });

  registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      activeRegistration = registration;
      void registration.update().catch(() => {});
    },
    onNeedRefresh() {
      window.dispatchEvent(new Event('kra-sw-update-available'));
    },
  });

  // Installed PWAs (especially on iOS & Android) suspend in memory across launches.
  // Check for newly deployed builds whenever the app returns to foreground or reconnects.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      checkRegUpdate();
    }
  });
  window.addEventListener('online', checkRegUpdate);
  window.addEventListener('focus', checkRegUpdate);
  window.setInterval(checkRegUpdate, 10 * 60 * 1000);
}

export async function refreshInstalledApp(
  clearCaches = true
): Promise<'reloading' | 'up_to_date' | 'unsupported'> {
  if (typeof window === 'undefined') return 'unsupported';

  try {
    if ('serviceWorker' in navigator) {
      const reg = activeRegistration || (await navigator.serviceWorker.getRegistration());
      if (reg) {
        activeRegistration = reg;
        await reg.update().catch(() => {});

        if (reg.waiting) {
          reg.waiting.postMessage({ type: 'SKIP_WAITING' });
          window.setTimeout(() => reloadWithGuard(true), 250);
          return 'reloading';
        }
      }
    }

    if (clearCaches) {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((key) => caches.delete(key)));
      }
      reloadWithGuard(true);
      return 'reloading';
    }

    return 'up_to_date';
  } catch {
    if (clearCaches) {
      reloadWithGuard(true);
      return 'reloading';
    }
    return 'up_to_date';
  }
}
