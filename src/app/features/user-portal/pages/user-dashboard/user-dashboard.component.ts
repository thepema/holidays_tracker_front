import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NotificationService } from '../../../../core/services/notification.service';
import {
  RequestedVacationItem,
  UserStateService,
} from '../../../../core/services/user-state.service';
import { AlertBannerComponent } from '../../../../shared/components/alert-banner/alert-banner.component';
import { AppIconComponent } from '../../../../shared/components/app-icon/app-icon.component';
import { ModalShellComponent } from '../../../../shared/components/modal-shell/modal-shell.component';
import {
  formatDateLongEs,
  formatWeekdayEs,
} from '../../../../shared/utils/calendar.utils';
import { UserSessionFooterComponent } from '../../components/user-session-footer/user-session-footer.component';
import {
  CarouselMonthSheet,
  UserCalendarDayCell,
  UserVacationCalendarComponent,
} from '../../components/user-vacation-calendar/user-vacation-calendar.component';

export type { CarouselMonthSheet, RequestedVacationItem, UserCalendarDayCell };

@Component({
  selector: 'app-user-dashboard',
  standalone: true,
  imports: [
    FormsModule,
    AlertBannerComponent,
    AppIconComponent,
    ModalShellComponent,
    UserSessionFooterComponent,
    UserVacationCalendarComponent,
  ],
  templateUrl: './user-dashboard.component.html',
  styleUrl: './user-dashboard.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserDashboardComponent implements OnInit, OnDestroy {
  protected readonly state = inject(UserStateService);
  protected readonly notifications = inject(NotificationService);

  private readonly calendar = viewChild(UserVacationCalendarComponent);

  readonly sessionExpired = output<void>();

  readonly mcpModalOpen = signal<boolean>(false);
  readonly copiedField = signal<'token' | 'url' | 'prompt' | null>(null);
  private copiedFieldTimer: ReturnType<typeof setTimeout> | null = null;

  readonly mcpAgentPrompt = computed<string>(() => {
    const tokenDisplay = this.state.apiToken() || '<TU_API_TOKEN>';
    const urlDisplay = this.state.mcpEndpointUrl();
    return `Crea un plugin para conectar el servidor MCP "holidays-tracker" con la URL ${urlDisplay} y autenticación mediante la cabecera x-api-key con el valor ${tokenDisplay}.`;
  });

  readonly pendingSelectedList = computed<
    Array<{ dateKey: string; formattedDate: string; weekday: string }>
  >(() => {
    const dates = [...this.state.selectedDatesSet()].sort();
    return dates.map((dateKey) => {
      const [y, m, d] = dateKey.split('-').map(Number);
      const dateObj = new Date(y, m - 1, d);
      return {
        dateKey,
        formattedDate: formatDateLongEs(dateObj),
        weekday: formatWeekdayEs(dateObj),
      };
    });
  });

  ngOnInit(): void {
    this.state.loadDashboard(() => this.sessionExpired.emit());
  }

  ngOnDestroy(): void {
    this.clearCopiedFieldTimer();
  }

  protected handleRefresh(): void {
    this.state.refreshVacations(() => this.sessionExpired.emit());
  }

  protected handleSubmitVacations(): void {
    this.state.submitSelectedVacations(() => this.sessionExpired.emit());
  }

  protected handleStartEditVacation(item: RequestedVacationItem): void {
    if (this.state.startEditVacation(item)) {
      this.calendar()?.goToDateMonth(item.fecha);
    }
  }

  protected handleSaveModifiedVacation(): void {
    this.state.saveModifiedVacation(() => this.sessionExpired.emit());
  }

  protected handleDeleteVacation(item: RequestedVacationItem): void {
    this.state.deleteRequestedVacation(item, () => this.sessionExpired.emit());
  }

  protected openMcpModal(): void {
    this.mcpModalOpen.set(true);
  }

  protected closeMcpModal(): void {
    this.mcpModalOpen.set(false);
  }

  protected handleFetchApiToken(): void {
    this.state.fetchApiToken(() => this.sessionExpired.emit());
  }

  protected copyApiToken(): void {
    const token = this.state.apiToken();
    if (!token) return;
    void this.copyText(token, 'token', 'API Key copiada al portapapeles.');
  }

  protected copyMcpUrl(): void {
    void this.copyText(
      this.state.mcpEndpointUrl(),
      'url',
      'URL del servidor MCP copiada al portapapeles.'
    );
  }

  protected copyAgentPrompt(): void {
    const token = this.state.apiToken();
    if (!token) return;
    void this.copyText(
      this.mcpAgentPrompt(),
      'prompt',
      'Prompt para el agente de IA copiado al portapapeles.'
    );
  }

  private async copyText(
    text: string,
    field: 'token' | 'url' | 'prompt',
    noticeMessage: string
  ): Promise<void> {
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
      this.notifications.showError(
        'Tu navegador no permite copiar automáticamente al portapapeles.'
      );
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      this.copiedField.set(field);
      this.clearCopiedFieldTimer();
      this.copiedFieldTimer = setTimeout(() => {
        this.copiedFieldTimer = null;
        this.copiedField.set(null);
      }, 2000);
      this.notifications.showNotice(noticeMessage);
    } catch {
      this.notifications.showError('No se pudo copiar al portapapeles.');
    }
  }

  private clearCopiedFieldTimer(): void {
    if (this.copiedFieldTimer !== null) {
      clearTimeout(this.copiedFieldTimer);
      this.copiedFieldTimer = null;
    }
  }
}
