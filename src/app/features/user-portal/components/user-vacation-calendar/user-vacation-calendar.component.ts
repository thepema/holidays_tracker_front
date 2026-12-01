import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  OnDestroy,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { UserStateService } from '../../../../core/services/user-state.service';
import { AppIconComponent } from '../../../../shared/components/app-icon/app-icon.component';
import {
  CarouselSwiperComponent,
  CarouselSwiperItem,
} from '../../../../shared/components/carousel-swiper/carousel-swiper.component';
import {
  CalendarCellEvent,
  MonthCalendarGridComponent,
} from '../../../../shared/components/month-calendar-grid/month-calendar-grid.component';
import {
  BaseCalendarDayCell,
  buildMonthBaseCells,
  formatMonthTitle,
  formatShortMonthTitle,
} from '../../../../shared/utils/calendar.utils';

export interface UserCalendarDayCell extends BaseCalendarDayCell {
  sheetIndex: number;
  holidayName?: string;
  isRequested: boolean;
  requestedId?: number;
  isSelected: boolean;
  isDragPreview: boolean;
  isEditingOrigin: boolean;
  isEditingTarget: boolean;
  canInteract: boolean;
}

export interface CarouselMonthSheet extends CarouselSwiperItem {
  index: number;
  year: number;
  month: number; // 0..11
  key: string; // YYYY-MM
  title: string;
  shortTitle: string;
  requestedCount: number;
  selectedCount: number;
  availableWeekdaysCount: number;
  cells: UserCalendarDayCell[];
}

@Component({
  selector: 'app-user-vacation-calendar',
  standalone: true,
  imports: [AppIconComponent, CarouselSwiperComponent, MonthCalendarGridComponent],
  templateUrl: './user-vacation-calendar.component.html',
  styleUrl: './user-vacation-calendar.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserVacationCalendarComponent implements OnDestroy {
  private static readonly DRAG_HOLD_DELAY_MS = 500;

  protected readonly state = inject(UserStateService);

  readonly keyboardDisabled = input<boolean>(false);
  readonly activeCarouselIndex = signal<number>(0);
  readonly visibleMonthsCount = signal<1 | 2>(1);

  readonly isDragging = signal<boolean>(false);
  readonly dragStartKey = signal<string | null>(null);
  readonly dragCurrentKey = signal<string | null>(null);
  private pointerDownKey: string | null = null;
  private lastHoveredKey: string | null = null;
  private dragHoldTimer: ReturnType<typeof setTimeout> | null = null;
  private dragMovedAcrossCells = false;

  readonly pendingSelectedCount = computed<number>(() => this.state.selectedDatesSet().size);

  readonly dragPreviewDatesSet = computed<ReadonlySet<string>>(() => {
    if (!this.isDragging()) {
      return new Set<string>();
    }
    const start = this.dragStartKey();
    const current = this.dragCurrentKey();
    if (!start || !current) {
      return new Set<string>();
    }

    const effectiveEnd = current >= start ? current : start;
    const range = this.state.computeWeekdaysForward(start, effectiveEnd);
    return new Set<string>(range);
  });

  /**
   * Definición de meses disponibles:
   * - Desde el mes actual hasta final del año actual (diciembre).
   * - Y si estamos en el mes de noviembre (month === 10, o dic), se muestran además los 3 primeros meses del año siguiente (enero, febrero, marzo).
   */
  readonly carouselMonths = computed<CarouselMonthSheet[]>(() => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth(); // 0 = Enero ... 10 = Noviembre, 11 = Diciembre
    const today = this.state.todayKey();
    const requestedMap = this.state.requestedByDateMap();
    const holidayMap = this.state.holidayByDateMap();
    const selectedSet = this.state.selectedDatesSet();
    const previewSet = this.dragPreviewDatesSet();
    const editingItem = this.state.editingVacation();
    const editingTarget = this.state.editingNewDate();

    const monthSpecs: Array<{ year: number; month: number }> = [];

    for (let m = currentMonth; m <= 11; m++) {
      monthSpecs.push({ year: currentYear, month: m });
    }

    if (currentMonth >= 10) {
      for (let m = 0; m < 3; m++) {
        monthSpecs.push({ year: currentYear + 1, month: m });
      }
    }

    return monthSpecs.map((spec, index) => {
      const firstDay = new Date(spec.year, spec.month, 1);
      const title = formatMonthTitle(firstDay);
      const shortTitle = formatShortMonthTitle(firstDay, spec.year);

      let requestedCount = 0;
      let selectedCount = 0;
      let availableWeekdaysCount = 0;

      const cells: UserCalendarDayCell[] = buildMonthBaseCells(
        spec.year,
        spec.month,
        today
      ).map((baseCell) => {
        if (!baseCell.dateKey) {
          return {
            ...baseCell,
            sheetIndex: index,
            isRequested: false,
            isSelected: false,
            isDragPreview: false,
            isEditingOrigin: false,
            isEditingTarget: false,
            canInteract: false,
          };
        }

        const dateKey = baseCell.dateKey;
        const holidayObj = holidayMap.get(dateKey);
        const isHoliday = Boolean(holidayObj);
        const requestedObj = requestedMap.get(dateKey);
        const isRequested = Boolean(requestedObj);
        const isSelected = selectedSet.has(dateKey);
        const isDragPreview = previewSet.has(dateKey);
        const isEditingOrigin = editingItem?.fecha === dateKey;
        const isEditingTarget = Boolean(editingItem && editingTarget === dateKey);

        if (isRequested) requestedCount++;
        if (isSelected) selectedCount++;
        if (!baseCell.isPast && !baseCell.isWeekend && !isHoliday && !isRequested) {
          availableWeekdaysCount++;
        }

        const canInteract =
          !baseCell.isPast && !baseCell.isWeekend && !isHoliday && (!isRequested || isEditingOrigin);

        return {
          ...baseCell,
          sheetIndex: index,
          isHoliday,
          ...(holidayObj ? { holidayName: holidayObj.nombre } : {}),
          isRequested,
          requestedId: requestedObj?.id,
          isSelected,
          isDragPreview,
          isEditingOrigin,
          isEditingTarget,
          canInteract,
        };
      });

      return {
        index,
        year: spec.year,
        month: spec.month,
        key: `${spec.year}-${String(spec.month + 1).padStart(2, '0')}`,
        title,
        shortTitle,
        requestedCount,
        selectedCount,
        availableWeekdaysCount,
        cells,
      };
    });
  });

  readonly visibleCarouselMonths = computed<CarouselMonthSheet[]>(() => {
    const all = this.carouselMonths();
    if (all.length === 0) return [];
    const count = this.visibleMonthsCount();
    const maxStart = Math.max(0, all.length - count);
    const startIdx = Math.min(Math.max(0, this.activeCarouselIndex()), maxStart);
    return all.slice(startIdx, startIdx + count);
  });

  readonly prevMonthSheet = computed<CarouselMonthSheet | null>(() => {
    const idx = this.activeCarouselIndex() - 1;
    const all = this.carouselMonths();
    return idx >= 0 && idx < all.length ? all[idx] : null;
  });

  readonly nextMonthSheet = computed<CarouselMonthSheet | null>(() => {
    const idx = this.activeCarouselIndex() + this.visibleMonthsCount();
    const all = this.carouselMonths();
    return idx >= 0 && idx < all.length ? all[idx] : null;
  });

  readonly canGoPrevMonth = computed<boolean>(() => this.activeCarouselIndex() > 0);

  readonly canGoNextMonth = computed<boolean>(() => {
    const total = this.carouselMonths().length;
    const count = this.visibleMonthsCount();
    return this.activeCarouselIndex() + count < total;
  });

  readonly firstSelectedMonthIndex = computed<number | null>(() => {
    const found = this.carouselMonths().find((m) => m.selectedCount > 0);
    return found ? found.index : null;
  });

  protected readonly isMonthDotHighlighted = (sheet: CarouselMonthSheet): boolean =>
    sheet.selectedCount > 0;

  protected readonly getCellClasses = (cell: UserCalendarDayCell): Record<string, boolean> => ({
    'is-requested': cell.isRequested,
    'is-selected': cell.isSelected,
    'is-drag-preview': cell.isDragPreview,
    'is-editing-origin': cell.isEditingOrigin,
    'is-editing-target': cell.isEditingTarget,
    'is-interactive': cell.canInteract && this.isSlideActive(cell.sheetIndex),
  });

  protected readonly getCellTitle = (cell: UserCalendarDayCell): string | null =>
    cell.isHoliday ? 'Festivo: ' + (cell.holidayName || 'Día festivo') : null;

  protected readonly getCellAriaLabel = (cell: UserCalendarDayCell): string | null => {
    if (!cell.dayNumber) {
      return null;
    }
    return (
      'Día ' +
      cell.dayNumber +
      (cell.isHoliday
        ? ' (Día festivo: ' + (cell.holidayName || 'Festivo') + ', no seleccionable)'
        : cell.isRequested
          ? ' (Vacaciones ya pedidas)'
          : cell.isSelected
            ? ' (Seleccionado, pulsa de nuevo para quitar)'
            : '')
    );
  };

  ngOnDestroy(): void {
    this.clearDragHoldTimer();
  }

  isSlideActive(index: number): boolean {
    const start = this.activeCarouselIndex();
    const count = this.visibleMonthsCount();
    return index >= start && index < start + count;
  }

  prevCarouselMonth(): void {
    if (this.canGoPrevMonth()) {
      this.activeCarouselIndex.update((i) => Math.max(0, i - 1));
    }
  }

  nextCarouselMonth(): void {
    if (this.canGoNextMonth()) {
      const maxStart = Math.max(0, this.carouselMonths().length - this.visibleMonthsCount());
      this.activeCarouselIndex.update((i) => Math.min(maxStart, i + 1));
    }
  }

  goToCarouselMonth(index: number): void {
    const total = this.carouselMonths().length;
    const count = this.visibleMonthsCount();
    const maxStart = Math.max(0, total - count);
    this.activeCarouselIndex.set(Math.min(Math.max(0, index), maxStart));
  }

  goToCurrentMonth(): void {
    this.goToCarouselMonth(0);
  }

  goToFirstSelectedMonth(): void {
    const idx = this.firstSelectedMonthIndex();
    if (idx !== null) {
      this.goToCarouselMonth(idx);
    }
  }

  goToDateMonth(dateKey: string): void {
    const monthKey = dateKey.slice(0, 7);
    const found = this.carouselMonths().find((m) => m.key === monthKey);
    if (found) {
      this.goToCarouselMonth(found.index);
    }
  }

  toggleVisibleMonthsCount(count: 1 | 2): void {
    this.visibleMonthsCount.set(count);
    const total = this.carouselMonths().length;
    const maxStart = Math.max(0, total - count);
    if (this.activeCarouselIndex() > maxStart) {
      this.activeCarouselIndex.set(maxStart);
    }
  }

  clearMonthSelection(monthKey: string, event?: MouseEvent): void {
    event?.stopPropagation();
    this.state.clearMonthSelection(monthKey);
  }

  @HostListener('window:keydown.escape')
  onEscapeKey(): void {
    if (!this.keyboardDisabled() && this.state.editingVacation()) {
      this.state.cancelEditVacation();
    }
  }

  onGridDayMouseDown(ev: CalendarCellEvent<UserCalendarDayCell>): void {
    this.onDayMouseDown(ev.cell, ev.cell.sheetIndex, ev.event);
  }

  onDayMouseDown(cell: UserCalendarDayCell, sheetIndex: number, event: MouseEvent): void {
    if (event.button !== 0 || !cell.dateKey) {
      return;
    }

    if (!this.isSlideActive(sheetIndex)) {
      event.preventDefault();
      this.goToCarouselMonth(sheetIndex);
      return;
    }

    if (this.state.editingVacation()) {
      if (this.state.selectEditingTargetFromCalendar(cell)) {
        event.preventDefault();
      }
      return;
    }

    if (cell.isPast || cell.isWeekend || cell.isHoliday) {
      return;
    }

    if (cell.isRequested) {
      this.state.notifyAlreadyRequestedCell();
      return;
    }

    event.preventDefault();
    this.clearDragHoldTimer();

    const startDateKey = cell.dateKey;
    this.pointerDownKey = startDateKey;
    this.lastHoveredKey = startDateKey;
    this.dragMovedAcrossCells = false;

    this.dragHoldTimer = setTimeout(() => {
      this.dragHoldTimer = null;
      if (!this.pointerDownKey) {
        return;
      }
      this.isDragging.set(true);
      this.dragStartKey.set(this.pointerDownKey);
      const hovered = this.lastHoveredKey;
      if (hovered && hovered >= this.pointerDownKey) {
        this.dragCurrentKey.set(hovered);
        if (hovered !== this.pointerDownKey) {
          this.dragMovedAcrossCells = true;
        }
      } else {
        this.dragCurrentKey.set(this.pointerDownKey);
      }
    }, UserVacationCalendarComponent.DRAG_HOLD_DELAY_MS);
  }

  onDayMouseEnter(cell: UserCalendarDayCell): void {
    if (!cell.dateKey) {
      return;
    }
    this.lastHoveredKey = cell.dateKey;

    if (!this.isDragging()) {
      return;
    }
    const startKey = this.dragStartKey();
    if (!startKey) {
      return;
    }
    if (cell.dateKey !== startKey) {
      this.dragMovedAcrossCells = true;
    }
    if (cell.dateKey >= startKey) {
      this.dragCurrentKey.set(cell.dateKey);
    } else {
      this.dragCurrentKey.set(startKey);
    }
  }

  @HostListener('window:mouseup')
  onGlobalMouseUp(): void {
    const hadPendingPress = this.pointerDownKey !== null;
    const pressedKey = this.pointerDownKey;
    const wasDragging = this.isDragging();

    this.clearDragHoldTimer();
    this.pointerDownKey = null;
    this.lastHoveredKey = null;

    if (!hadPendingPress && !wasDragging) {
      return;
    }

    if (!wasDragging) {
      if (pressedKey) {
        this.state.toggleSingleDaySelection(pressedKey);
      }
      return;
    }

    const startKey = this.dragStartKey();
    const currentKey = this.dragCurrentKey();
    const wasRangeDrag =
      this.dragMovedAcrossCells && currentKey && startKey && currentKey > startKey;

    this.isDragging.set(false);
    this.dragStartKey.set(null);
    this.dragCurrentKey.set(null);
    this.dragMovedAcrossCells = false;

    if (!startKey) {
      return;
    }

    if (wasRangeDrag && currentKey) {
      this.state.addRangeSelection(startKey, currentKey);
    } else {
      this.state.toggleSingleDaySelection(startKey);
    }
  }

  private clearDragHoldTimer(): void {
    if (this.dragHoldTimer !== null) {
      clearTimeout(this.dragHoldTimer);
      this.dragHoldTimer = null;
    }
  }
}
