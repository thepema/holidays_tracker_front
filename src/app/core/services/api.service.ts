import { Injectable, inject, signal } from '@angular/core';
import {
  HttpClient,
  HttpErrorResponse,
  HttpHeaders,
  HttpParams,
} from '@angular/common/http';
import { Observable, catchError, defer, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AdminOffice,
  AdminTeam,
  AdminUser,
  OfficeHoliday,
  UserFormPayload,
} from '../models/user.model';
import { VacationDay } from '../models/vacation.model';

export type { AdminUser, UserFormPayload };

const ADMIN_TOKEN_STORAGE_KEY = 'holidays_tracker_admin_token';

export interface AdminSessionsSummaryResponse {
  pendientes: AdminUser[];
  solicitados: AdminUser[];
  totalPendientes: number;
  totalSolicitados: number;
  totalPendientesYSolicitados: number;
  totalAutenticados: number;
}

export interface SessionActivationResponse {
  usuario: {
    id: number;
    codigo?: string;
    nombre: string;
    apellidos: string;
    email: string;
    cargo: string;
    tipo_vacaciones: string;
    oficinaId?: number | null;
    oficinaNombre?: string | null;
  };
  token: string;
  codigoRecuperacion: string;
}

export interface UserApiTokenResponse {
  apiToken: string;
  headerName: string;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = this.resolveBaseUrl();
  private readonly adminTokenSignal = signal<string>(this.readInitialAdminToken());

  readonly adminToken = this.adminTokenSignal.asReadonly();

  hasValidAdminToken(): boolean {
    const current = this.adminTokenSignal().trim();
    if (!current) {
      return false;
    }
    if (this.isAdminTokenExpired(current)) {
      this.clearAdminToken();
      return false;
    }
    return true;
  }

  setAdminToken(token: string): boolean {
    const cleanToken = token.trim();
    if (!cleanToken || this.isAdminTokenExpired(cleanToken)) {
      this.clearAdminToken();
      return false;
    }
    this.saveTokenToSessionStorage(cleanToken);
    this.adminTokenSignal.set(cleanToken);
    return true;
  }

  clearAdminToken(): void {
    this.removeTokenFromSessionStorage();
    if (this.adminTokenSignal() !== '') {
      this.adminTokenSignal.set('');
    }
  }

  login(password: string): Observable<{ token: string; tokenType: string; expiresIn: number }> {
    return this.http.post<{ token: string; tokenType: string; expiresIn: number }>(
      `${this.baseUrl}/api/admin/login`,
      { password }
    );
  }

  activateSession(codigo: string): Observable<SessionActivationResponse> {
    return this.http.post<SessionActivationResponse>(
      `${this.baseUrl}/api/sesiones/activar`,
      { codigo },
      { withCredentials: true }
    );
  }

  getUsers(): Observable<{ usuarios: AdminUser[] }> {
    return this.withAdminAuth((headers) =>
      this.http.get<{ usuarios: AdminUser[] }>(`${this.baseUrl}/api/usuarios`, { headers })
    );
  }

  getPendingUsers(): Observable<{ usuarios: AdminUser[] }> {
    return this.withAdminAuth((headers) =>
      this.http.get<{ usuarios: AdminUser[] }>(`${this.baseUrl}/api/usuarios/pendientes`, {
        headers,
      })
    );
  }

  getSessionsSummary(): Observable<AdminSessionsSummaryResponse> {
    return this.withAdminAuth((headers) =>
      this.http.get<AdminSessionsSummaryResponse>(`${this.baseUrl}/api/sesiones/resumen`, {
        headers,
      })
    );
  }

  createUser(user: UserFormPayload): Observable<{ usuario: AdminUser }> {
    return this.withAdminAuth((headers) =>
      this.http.post<{ usuario: AdminUser }>(`${this.baseUrl}/api/usuarios`, user, { headers })
    );
  }

  updateUser(userId: number, user: Partial<AdminUser>): Observable<{ usuario: AdminUser }> {
    return this.withAdminAuth((headers) =>
      this.http.patch<{ usuario: AdminUser }>(`${this.baseUrl}/api/usuarios/${userId}`, user, {
        headers,
      })
    );
  }

  getTeams(): Observable<{ equipos: AdminTeam[] }> {
    return this.withAdminAuth((headers) =>
      this.http.get<{ equipos: AdminTeam[] }>(`${this.baseUrl}/api/equipos`, { headers })
    );
  }

  createTeam(payload: { nombre: string; usuarioIds?: number[] }): Observable<{ equipo: AdminTeam }> {
    return this.withAdminAuth((headers) =>
      this.http.post<{ equipo: AdminTeam }>(`${this.baseUrl}/api/equipos`, payload, { headers })
    );
  }

  updateTeam(
    equipoId: number,
    payload: { nombre?: string; usuarioIds?: number[] }
  ): Observable<{ equipo: AdminTeam }> {
    return this.withAdminAuth((headers) =>
      this.http.patch<{ equipo: AdminTeam }>(`${this.baseUrl}/api/equipos/${equipoId}`, payload, {
        headers,
      })
    );
  }

  deleteTeam(equipoId: number): Observable<{ eliminado: boolean; id: number }> {
    return this.withAdminAuth((headers) =>
      this.http.delete<{ eliminado: boolean; id: number }>(
        `${this.baseUrl}/api/equipos/${equipoId}`,
        { headers }
      )
    );
  }

  getOffices(): Observable<{ oficinas: AdminOffice[] }> {
    return this.withAdminAuth((headers) =>
      this.http.get<{ oficinas: AdminOffice[] }>(`${this.baseUrl}/api/oficinas`, { headers })
    );
  }

  createOffice(payload: {
    nombre: string;
    usuarioIds?: number[] | undefined;
  }): Observable<{ oficina: AdminOffice }> {
    return this.withAdminAuth((headers) =>
      this.http.post<{ oficina: AdminOffice }>(`${this.baseUrl}/api/oficinas`, payload, { headers })
    );
  }

  updateOffice(
    oficinaId: number,
    payload: { nombre?: string; usuarioIds?: number[] }
  ): Observable<{ oficina: AdminOffice }> {
    return this.withAdminAuth((headers) =>
      this.http.patch<{ oficina: AdminOffice }>(
        `${this.baseUrl}/api/oficinas/${oficinaId}`,
        payload,
        { headers }
      )
    );
  }

  deleteOffice(oficinaId: number): Observable<{ eliminado: boolean; id: number }> {
    return this.withAdminAuth((headers) =>
      this.http.delete<{ eliminado: boolean; id: number }>(
        `${this.baseUrl}/api/oficinas/${oficinaId}`,
        { headers }
      )
    );
  }

  createOfficeCalendar(oficinaId: number, anio: number): Observable<{ oficina: AdminOffice }> {
    return this.withAdminAuth((headers) =>
      this.http.post<{ oficina: AdminOffice }>(
        `${this.baseUrl}/api/oficinas/${oficinaId}/calendarios`,
        { anio },
        { headers }
      )
    );
  }

  deleteOfficeCalendar(
    oficinaId: number,
    calendarioId: number
  ): Observable<{ eliminado: boolean; oficina: AdminOffice }> {
    return this.withAdminAuth((headers) =>
      this.http.delete<{ eliminado: boolean; oficina: AdminOffice }>(
        `${this.baseUrl}/api/oficinas/${oficinaId}/calendarios/${calendarioId}`,
        { headers }
      )
    );
  }

  addOfficeHoliday(
    oficinaId: number,
    payload: { fecha: string; nombre: string; anio?: number }
  ): Observable<{ oficina: AdminOffice }> {
    return this.withAdminAuth((headers) =>
      this.http.post<{ oficina: AdminOffice }>(
        `${this.baseUrl}/api/oficinas/${oficinaId}/festivos`,
        payload,
        { headers }
      )
    );
  }

  deleteOfficeHoliday(
    oficinaId: number,
    festivoId: number
  ): Observable<{ eliminado: boolean; id: number; oficina: AdminOffice }> {
    return this.withAdminAuth((headers) =>
      this.http.delete<{ eliminado: boolean; id: number; oficina: AdminOffice }>(
        `${this.baseUrl}/api/oficinas/${oficinaId}/festivos/${festivoId}`,
        { headers }
      )
    );
  }

  getVacations(params?: {
    mes?: number;
    anio?: number;
    equipoId?: number | null;
    oficinaId?: number | null;
    usuarios?: number[];
  }): Observable<{ vacaciones: VacationDay[] }> {
    let queryParams = new HttpParams();
    if (params?.anio) {
      queryParams = queryParams.set('anio', String(params.anio));
    }
    if (params?.mes) {
      queryParams = queryParams.set('mes', String(params.mes));
    }
    if (params?.equipoId) {
      queryParams = queryParams.set('equipoId', String(params.equipoId));
    }
    if (params?.oficinaId) {
      queryParams = queryParams.set('oficinaId', String(params.oficinaId));
    }
    if (params?.usuarios?.length) {
      for (const userId of params.usuarios) {
        if (Number.isInteger(userId) && userId > 0) {
          queryParams = queryParams.append('usuarios', String(userId));
        }
      }
    }
    return this.withAdminAuth((headers) =>
      this.http.get<{ vacaciones: VacationDay[] }>(`${this.baseUrl}/api/vacaciones`, {
        headers,
        params: queryParams,
      })
    );
  }

  getVacationYears(): Observable<{ anios: number[] }> {
    return this.withAdminAuth((headers) =>
      this.http.get<{ anios: number[] }>(`${this.baseUrl}/api/vacaciones/anios`, { headers })
    );
  }

  getAdminHolidays(params?: {
    anio?: number;
    mes?: number;
    oficinaId?: number | null;
    equipoId?: number | null;
  }): Observable<{ festivos: OfficeHoliday[] }> {
    let queryParams = new HttpParams();
    if (params?.anio) {
      queryParams = queryParams.set('anio', String(params.anio));
    }
    if (params?.mes) {
      queryParams = queryParams.set('mes', String(params.mes));
    }
    if (params?.oficinaId) {
      queryParams = queryParams.set('oficinaId', String(params.oficinaId));
    }
    if (params?.equipoId) {
      queryParams = queryParams.set('equipoId', String(params.equipoId));
    }
    return this.withAdminAuth((headers) =>
      this.http.get<{ festivos: OfficeHoliday[] }>(`${this.baseUrl}/api/festivos`, {
        headers,
        params: queryParams,
      })
    );
  }

  addVacations(
    usuarioId: number,
    fechas: string[]
  ): Observable<{ guardadas: number; vacaciones: VacationDay[] }> {
    return this.withAdminAuth((headers) =>
      this.http.post<{ guardadas: number; vacaciones: VacationDay[] }>(
        `${this.baseUrl}/api/vacaciones`,
        { usuarioId, fechas },
        { headers }
      )
    );
  }

  deleteVacationAdmin(vacacionId: number): Observable<{ eliminado: boolean; id: number }> {
    return this.withAdminAuth((headers) =>
      this.http.delete<{ eliminado: boolean; id: number }>(
        `${this.baseUrl}/api/vacaciones/${vacacionId}`,
        { headers }
      )
    );
  }

  sendVacationReminders(): Observable<{ total: number; enviadas: number; fallidas: number }> {
    return this.withAdminAuth((headers) =>
      this.http.post<{ total: number; enviadas: number; fallidas: number }>(
        `${this.baseUrl}/api/vacaciones/recordatorio`,
        {},
        { headers }
      )
    );
  }

  sendBulkInvitations(): Observable<{
    total: number;
    enviadas: number;
    fallidas: number;
    omitidas: number;
  }> {
    return this.withAdminAuth((headers) =>
      this.http.post<{
        total: number;
        enviadas: number;
        fallidas: number;
        omitidas: number;
      }>(`${this.baseUrl}/api/sesiones/invitaciones`, {}, { headers })
    );
  }

  inviteUser(usuarioId: number): Observable<{ enviada: boolean }> {
    return this.withAdminAuth((headers) =>
      this.http.post<{ enviada: boolean }>(
        `${this.baseUrl}/api/usuarios/${usuarioId}/invitacion`,
        {},
        { headers }
      )
    );
  }

  closeSession(usuarioId: number): Observable<{ cerrado: boolean; usuarioId: number }> {
    return this.withAdminAuth((headers) =>
      this.http.post<{ cerrado: boolean; usuarioId: number }>(
        `${this.baseUrl}/api/sesiones/cerrar`,
        { usuarioId },
        { headers }
      )
    );
  }

  requestSessionByEmailOrCode(identificador: string): Observable<unknown> {
    return this.http.post(`${this.baseUrl}/api/sesiones/solicitar`, {
      identificador,
      email: identificador,
      codigo: identificador,
    });
  }

  getCurrentSession(): Observable<{
    autenticado: boolean;
    usuario: SessionActivationResponse['usuario'];
  }> {
    return this.http.get<{
      autenticado: boolean;
      usuario: SessionActivationResponse['usuario'];
    }>(`${this.baseUrl}/api/sesiones/me`, { withCredentials: true });
  }

  getUserApiToken(): Observable<UserApiTokenResponse> {
    return this.http.get<UserApiTokenResponse>(`${this.baseUrl}/api/sesiones/api-token`, {
      withCredentials: true,
    });
  }

  getMcpEndpointUrl(): string {
    const configured = environment.apiUrl.replace(/\/$/, '');
    if (configured) {
      return `${configured}/mcp`;
    }
    if (typeof window !== 'undefined') {
      return `${window.location.origin}/mcp`;
    }
    return '/mcp';
  }

  recoverSessionWithToken(
    codigoRecuperacion: string,
    email?: string
  ): Observable<SessionActivationResponse> {
    return this.http.post<SessionActivationResponse>(
      `${this.baseUrl}/api/sesiones/recuperar`,
      {
        codigoRecuperacion: codigoRecuperacion.trim(),
        ...(email && email.trim() ? { email: email.trim() } : {}),
      },
      { withCredentials: true }
    );
  }

  requestSessionByEmail(
    email: string
  ): Observable<{ requiereVerificacion?: boolean; solicitado?: boolean; mensaje?: string }> {
    return this.http.post<{
      requiereVerificacion?: boolean;
      solicitado?: boolean;
      mensaje?: string;
    }>(
      `${this.baseUrl}/api/sesiones/solicitar`,
      {
        email: email.trim(),
      },
      { withCredentials: true }
    );
  }

  confirmSessionRequestWithCode(
    email: string,
    codigoVerificacion: string
  ): Observable<{ solicitado?: boolean; mensaje?: string }> {
    return this.http.post<{ solicitado?: boolean; mensaje?: string }>(
      `${this.baseUrl}/api/sesiones/solicitar/confirmar`,
      {
        email: email.trim(),
        codigoVerificacion: codigoVerificacion.trim(),
      },
      { withCredentials: true }
    );
  }

  getUserVacations(): Observable<{ vacaciones: VacationDay[] }> {
    return this.http.get<{ vacaciones: VacationDay[] }>(`${this.baseUrl}/api/vacaciones`, {
      withCredentials: true,
    });
  }

  getUserHolidays(): Observable<{
    oficinaId: number | null;
    oficinaNombre: string | null;
    festivos: OfficeHoliday[];
  }> {
    return this.http.get<{
      oficinaId: number | null;
      oficinaNombre: string | null;
      festivos: OfficeHoliday[];
    }>(`${this.baseUrl}/api/festivos`, { withCredentials: true });
  }

  saveUserVacations(
    fechas: string[]
  ): Observable<{ guardadas: number; vacaciones: VacationDay[] }> {
    return this.http.post<{ guardadas: number; vacaciones: VacationDay[] }>(
      `${this.baseUrl}/api/vacaciones`,
      { fechas },
      { withCredentials: true }
    );
  }

  updateUserVacationDate(
    vacacionId: number,
    fecha: string
  ): Observable<{ vacacion: VacationDay }> {
    return this.http.patch<{ vacacion: VacationDay }>(
      `${this.baseUrl}/api/vacaciones/${vacacionId}`,
      { fecha },
      { withCredentials: true }
    );
  }

  deleteUserVacation(vacacionId: number): Observable<{ eliminado: boolean; id: number }> {
    return this.http.delete<{ eliminado: boolean; id: number }>(
      `${this.baseUrl}/api/vacaciones/${vacacionId}`,
      {
        withCredentials: true,
      }
    );
  }

  // En local contra un backend HTTPS remoto usamos '' para pasar por el proxy y mantener cookies same-origin.
  private resolveBaseUrl(): string {
    const configured = environment.apiUrl.replace(/\/$/, '');
    if (
      typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') &&
      configured.startsWith('https://')
    ) {
      return '';
    }
    return configured;
  }

  private withAdminAuth<T>(
    requestFactory: (headers: HttpHeaders) => Observable<T>
  ): Observable<T> {
    return defer(() => {
      const token = this.adminTokenSignal().trim();
      if (!token) {
        return throwError(
          () =>
            new HttpErrorResponse({
              status: 401,
              statusText: 'Unauthorized',
              error: { error: 'No hay una sesión de administrador activa.' },
            })
        );
      }

      if (this.isAdminTokenExpired(token)) {
        this.clearAdminToken();
        return throwError(
          () =>
            new HttpErrorResponse({
              status: 401,
              statusText: 'Unauthorized',
              error: { error: 'La sesión de administrador ha expirado. Vuelve a iniciar sesión.' },
            })
        );
      }

      const headers = new HttpHeaders({ Authorization: `Bearer ${token}` });
      return requestFactory(headers).pipe(
        catchError((error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 401) {
            this.clearAdminToken();
          }
          return throwError(() => error);
        })
      );
    });
  }

  private isAdminTokenExpired(token: string): boolean {
    const parts = token.split('.');
    if (parts.length !== 2 || !parts[0]) {
      return false;
    }

    try {
      const base64 = parts[0].replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
      if (typeof atob !== 'function') {
        return false;
      }
      const claims = JSON.parse(atob(padded)) as { exp?: unknown };
      if (typeof claims?.exp === 'number' && Number.isFinite(claims.exp)) {
        return claims.exp <= Math.floor(Date.now() / 1000);
      }
    } catch {
      return false;
    }

    return false;
  }

  private readInitialAdminToken(): string {
    try {
      if (typeof sessionStorage !== 'undefined') {
        const stored = (sessionStorage.getItem(ADMIN_TOKEN_STORAGE_KEY) ?? '').trim();
        if (!stored) {
          return '';
        }
        if (this.isAdminTokenExpired(stored)) {
          sessionStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
          return '';
        }
        return stored;
      }
    } catch {
      // sessionStorage no disponible
    }
    return '';
  }

  private saveTokenToSessionStorage(token: string): void {
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, token);
      }
    } catch {
      // sessionStorage no disponible
    }
  }

  private removeTokenFromSessionStorage(): void {
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
      }
    } catch {
      // sessionStorage no disponible
    }
  }
}
