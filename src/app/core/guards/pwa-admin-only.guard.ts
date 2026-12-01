import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }

  const displayModeStandalone =
    typeof window.matchMedia === 'function' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: window-controls-overlay)').matches ||
      window.matchMedia('(display-mode: minimal-ui)').matches);

  const iosStandalone =
    'standalone' in window.navigator &&
    Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);

  return displayModeStandalone || iosStandalone;
}

/**
 * Impide acceder a rutas públicas o de usuario cuando la aplicación
 * se ejecuta instalada como PWA de escritorio, redirigiendo siempre a /administracion.
 */
export const pwaAdminOnlyGuard: CanActivateFn = () => {
  if (isStandalonePwa()) {
    return inject(Router).createUrlTree(['/administracion']);
  }
  return true;
};
