import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal,
} from '@angular/core';
import {
  AdminOffice,
  AdminTeam,
  OfficeHoliday,
} from '../../../../core/models/user.model';
import {
  CalendarDayCell,
  CalendarVacationUser,
  VacationDay,
  computeInitials,
  formatDateKey,
  getUserColor,
} from '../../../../core/models/vacation.model';
import { AppIconComponent } from '../../../../shared/components/app-icon/app-icon.component';
import {
  CalendarCellEvent,
  MonthCalendarGridComponent,
} from '../../../../shared/components/month-calendar-grid/month-calendar-grid.component';
import {
  buildMonthBaseCells,
  formatFullDateEs,
  formatMonthTitle,
} from '../../../../shared/utils/calendar.utils';

@Component({
  selector: 'app-vacation-calendar',
  standalone: true,
  imports: [AppIconComponent, MonthCalendarGridComponent],
  templateUrl: './vacation-calendar.component.html',
  styleUrl: './vacation-calendar.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VacationCalendarComponent {
  readonly vacations = input.required<VacationDay[]>();
  readonly teams = input<AdminTeam[]>([]);
  readonly offices = input<AdminOffice[]>([]);
  readonly holidays = input<OfficeHoliday[]>([]);
  readonly currentYear = input<number>(new Date().getFullYear());
  readonly currentMonth = input<number>(new Date().getMonth() + 1);
  readonly loading = input<boolean>(false);
  readonly selectedTeamId = input<number | null>(null);
  readonly selectedOfficeId = input<number | null>(null);
  readonly deletingVacationId = input<number | null>(null);

  readonly monthChange = output<{ year: number; month: number }>();
  readonly deleteVacation = output<{ vacacionId: number; fullName: string; fecha: string }>();

  protected readonly selectedDateKey = signal<string | null>(null);

  protected readonly selectedTeamName = computed<string | null>(() => {
    const id = this.selectedTeamId();
    if (id === null) {
      return null;
    }
    return this.teams().find((t) => t.id === id)?.nombre ?? null;
  });

  protected readonly selectedOfficeName = computed<string | null>(() => {
    const id = this.selectedOfficeId();
    if (id === null) {
      return null;
    }
    return this.offices().find((o) => o.id === id)?.nombre ?? null;
  });

  protected readonly monthTitle = computed<string>(() =>
    formatMonthTitle(new Date(this.currentYear(), this.currentMonth() - 1, 1))
  );

  protected readonly calendarCells = computed<CalendarDayCell[]>(() => {
    const year = this.currentYear();
    const monthIndex = this.currentMonth() - 1;

    const holidaysByDate = new Map<string, OfficeHoliday[]>();
    for (const h of this.holidays()) {
      if (!h.fecha) continue;
      let list = holidaysByDate.get(h.fecha);
      if (!list) {
        list = [];
        holidaysByDate.set(h.fecha, list);
      }
      if (
        !list.some(
          (item) =>
            item.id === h.id &&
            item.oficinaId === h.oficinaId &&
            item.nombre === h.nombre
        )
      ) {
        list.push(h);
      }
    }

    const usersByDate = new Map<string, Map<number, CalendarVacationUser>>();

    for (const vac of this.vacations()) {
      if (!vac.fecha) {
        continue;
      }

      const codigo = (vac.codigo || '').trim();
      const nombre = (vac.nombre || '').trim();
      const apellidos = (vac.apellidos || '').trim();
      const cargo = (vac.cargo || '').trim();
      const email = (vac.email || '').trim();
      const fullName = `${nombre} ${apellidos}`.trim() || `Usuario #${vac.usuarioId}`;
      const initials = computeInitials(nombre || fullName, apellidos);
      const color = getUserColor(vac.usuarioId, fullName);

      let dateMap = usersByDate.get(vac.fecha);
      if (!dateMap) {
        dateMap = new Map<number, CalendarVacationUser>();
        usersByDate.set(vac.fecha, dateMap);
      }

      if (!dateMap.has(vac.usuarioId)) {
        dateMap.set(vac.usuarioId, {
          usuarioId: vac.usuarioId,
          ...(vac.id ? { vacacionId: vac.id } : {}),
          ...(codigo ? { codigo } : {}),
          nombre,
          apellidos,
          fullName,
          initials,
          cargo,
          email,
          equipos: vac.equipos ?? [],
          color,
        });
      }
    }

    return buildMonthBaseCells(year, monthIndex).map((baseCell) => {
      if (!baseCell.dateKey) {
        return {
          ...baseCell,
          holidays: [],
          vacationCount: 0,
          userNames: [],
          users: [],
        };
      }

      const dateUsersMap = usersByDate.get(baseCell.dateKey);
      const dayUsers = dateUsersMap ? [...dateUsersMap.values()] : [];
      const dayHolidays = holidaysByDate.get(baseCell.dateKey) ?? [];

      return {
        ...baseCell,
        isHoliday: dayHolidays.length > 0,
        holidays: dayHolidays,
        vacationCount: dayUsers.length,
        userNames: dayUsers.map((u) => u.fullName),
        users: dayUsers,
      };
    });
  });

  protected readonly monthVacationUsers = computed<CalendarVacationUser[]>(() => {
    const unique = new Map<number, CalendarVacationUser>();
    for (const cell of this.calendarCells()) {
      for (const user of cell.users) {
        if (!unique.has(user.usuarioId)) {
          unique.set(user.usuarioId, user);
        }
      }
    }
    return [...unique.values()];
  });

  protected readonly monthVacationDaysCount = computed<number>(() =>
    this.calendarCells().filter((cell) => cell.vacationCount > 0).length
  );

  protected readonly selectedCell = computed<CalendarDayCell | null>(() => {
    const key = this.selectedDateKey();
    if (!key) {
      return null;
    }
    const found = this.calendarCells().find((cell) => cell.dateKey === key) ?? null;
    return found && (found.vacationCount > 0 || found.isHoliday) ? found : null;
  });

  protected readonly selectedDateFormatted = computed<string>(() => {
    const cell = this.selectedCell();
    return cell?.date ? formatFullDateEs(cell.date) : '';
  });

  protected readonly isCellActionable = (cell: CalendarDayCell): boolean =>
    cell.vacationCount > 0 || cell.isHoliday;

  protected readonly getCellClasses = (cell: CalendarDayCell): Record<string, boolean> => ({
    'has-vacations': cell.vacationCount > 0,
    'is-selected': this.selectedDateKey() === cell.dateKey,
  });

  protected readonly getCellAriaLabel = (cell: CalendarDayCell): string | null => {
    if (!cell.dayNumber || !this.isCellActionable(cell)) {
      return null;
    }
    return (
      'Día ' +
      cell.dayNumber +
      (cell.isHoliday ? ', festivo: ' + this.holidayTooltip(cell.holidays) : '') +
      (cell.vacationCount > 0
        ? ', ' + cell.vacationCount + ' de vacaciones: ' + cell.userNames.join(', ')
        : '')
    );
  };

  protected readonly isCellPressed = (cell: CalendarDayCell): boolean =>
    this.selectedDateKey() === cell.dateKey;

  protected holidayTooltip(holidays: OfficeHoliday[]): string {
    return holidays
      .map((h) => (h.oficinaNombre ? `${h.nombre} (${h.oficinaNombre})` : h.nombre))
      .join(' · ');
  }

  protected changeMonth(offset: number): void {
    const nextDate = new Date(this.currentYear(), this.currentMonth() - 1 + offset, 1);
    this.selectedDateKey.set(null);
    this.monthChange.emit({
      year: nextDate.getFullYear(),
      month: nextDate.getMonth() + 1,
    });
  }

  protected goToToday(): void {
    const now = new Date();
    const targetYear = now.getFullYear();
    const targetMonth = now.getMonth() + 1;
    const isAlreadyCurrentMonth =
      this.currentYear() === targetYear && this.currentMonth() === targetMonth;

    if (!isAlreadyCurrentMonth) {
      this.selectedDateKey.set(null);
      this.monthChange.emit({ year: targetYear, month: targetMonth });
      return;
    }

    const todayKey = formatDateKey(now);
    const hasTodayVacations = this.vacations().some((v) => v.fecha === todayKey);
    const hasTodayHolidays = this.holidays().some((h) => h.fecha === todayKey);
    this.selectedDateKey.set(hasTodayVacations || hasTodayHolidays ? todayKey : null);
  }

  protected onDayClick(ev: CalendarCellEvent<CalendarDayCell>): void {
    this.selectDay(ev.cell);
  }

  protected selectDay(cell: CalendarDayCell): void {
    if (!cell.dateKey || (cell.vacationCount === 0 && !cell.isHoliday)) {
      return;
    }
    if (this.selectedDateKey() === cell.dateKey) {
      this.selectedDateKey.set(null);
    } else {
      this.selectedDateKey.set(cell.dateKey);
    }
  }

  protected closeDetail(): void {
    this.selectedDateKey.set(null);
  }

  protected onDeleteUserVacation(user: CalendarVacationUser, dateKey: string | null): void {
    if (!user.vacacionId || !dateKey || this.deletingVacationId() === user.vacacionId) {
      return;
    }
    if (confirm(`¿Eliminar el día de vacaciones (${dateKey}) de ${user.fullName}?`)) {
      this.deleteVacation.emit({
        vacacionId: user.vacacionId,
        fullName: user.fullName,
        fecha: dateKey,
      });
    }
  }
}
