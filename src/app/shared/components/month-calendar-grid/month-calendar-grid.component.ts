import { NgClass, NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  contentChild,
  input,
  output,
} from '@angular/core';
import { BaseCalendarDayCell, WEEK_DAYS } from '../../utils/calendar.utils';

export type CalendarGridMode = 'overview' | 'picker';

export interface CalendarCellEvent<T extends BaseCalendarDayCell> {
  cell: T;
  event: MouseEvent;
}

@Component({
  selector: 'app-month-calendar-grid',
  standalone: true,
  imports: [NgClass, NgTemplateOutlet],
  templateUrl: './month-calendar-grid.component.html',
  styleUrl: './month-calendar-grid.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MonthCalendarGridComponent<T extends BaseCalendarDayCell = BaseCalendarDayCell> {
  readonly cells = input.required<readonly T[]>();
  readonly mode = input<CalendarGridMode>('overview');
  readonly compact = input<boolean>(false);
  readonly interactive = input<boolean>(true);
  readonly useButtons = input<boolean>(false);

  readonly isCellActionable = input<(cell: T) => boolean>(() => false);
  readonly getCellClasses = input<((cell: T) => Record<string, boolean>) | null>(null);
  readonly getCellAriaLabel = input<((cell: T) => string | null) | null>(null);
  readonly getCellTitle = input<((cell: T) => string | null) | null>(null);
  readonly isCellPressed = input<((cell: T) => boolean | null) | null>(null);

  readonly dayClick = output<CalendarCellEvent<T>>();
  readonly dayMouseDown = output<CalendarCellEvent<T>>();
  readonly dayMouseEnter = output<T>();

  readonly dayTemplate = contentChild<TemplateRef<{ $implicit: T }>>('dayCell');

  protected readonly weekDays = WEEK_DAYS;

  protected extraClasses(cell: T): Record<string, boolean> {
    const fn = this.getCellClasses();
    return fn ? fn(cell) : {};
  }

  protected cellAriaLabel(cell: T): string | null {
    const fn = this.getCellAriaLabel();
    return fn ? fn(cell) : null;
  }

  protected cellTitle(cell: T): string | null {
    const fn = this.getCellTitle();
    return fn ? fn(cell) : null;
  }

  protected cellPressed(cell: T): boolean | null {
    const fn = this.isCellPressed();
    return fn ? fn(cell) : null;
  }

  protected onCellClick(cell: T, event: MouseEvent): void {
    this.dayClick.emit({ cell, event });
  }

  protected onCellMouseDown(cell: T, event: MouseEvent): void {
    this.dayMouseDown.emit({ cell, event });
  }

  protected onCellMouseEnter(cell: T): void {
    this.dayMouseEnter.emit(cell);
  }
}
