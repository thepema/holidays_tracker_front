import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { AppIconComponent, AppIconName } from '../app-icon/app-icon.component';

export type StatAccent = 'emerald' | 'indigo' | 'amber' | 'slate';

@Component({
  selector: 'app-stat-card',
  standalone: true,
  imports: [AppIconComponent],
  templateUrl: './stat-card.component.html',
  styleUrl: './stat-card.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatCardComponent {
  readonly label = input.required<string>();
  readonly value = input.required<number | string>();
  readonly note = input<string>('');
  readonly icon = input<AppIconName>('calendar');
  readonly accent = input<StatAccent>('emerald');
}
