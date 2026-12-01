import { Routes } from '@angular/router';
import { pwaAdminOnlyGuard } from './core/guards/pwa-admin-only.guard';
import { AdminPortalPageComponent } from './features/admin/pages/admin-portal-page/admin-portal-page.component';
import { InvitationActivationComponent } from './features/invitation/pages/invitation-activation/invitation-activation.component';
import { SessionGuidePageComponent } from './features/user-portal/pages/session-guide-page/session-guide-page.component';
import { UserPortalPageComponent } from './features/user-portal/pages/user-portal-page/user-portal-page.component';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    canActivate: [pwaAdminOnlyGuard],
    component: UserPortalPageComponent,
    title: 'Holidays Tracker · Portal de Vacaciones',
  },
  {
    path: 'vacaciones',
    canActivate: [pwaAdminOnlyGuard],
    component: UserPortalPageComponent,
    title: 'Holidays Tracker · Mis Vacaciones',
  },
  {
    path: 'guia-acceso',
    canActivate: [pwaAdminOnlyGuard],
    component: SessionGuidePageComponent,
    title: 'Holidays Tracker · Guía de Inicio de Sesión y Acceso',
  },
  {
    path: 'invitacion/:codigo_invitacion',
    canActivate: [pwaAdminOnlyGuard],
    component: InvitationActivationComponent,
    title: 'Holidays Tracker · Activar invitación',
  },
  {
    path: 'invitacion',
    canActivate: [pwaAdminOnlyGuard],
    component: InvitationActivationComponent,
    title: 'Holidays Tracker · Activar invitación',
  },
  {
    path: 'administracion',
    component: AdminPortalPageComponent,
    title: 'Holidays Tracker · Administración',
  },
  {
    path: '**',
    redirectTo: '',
  },
];
