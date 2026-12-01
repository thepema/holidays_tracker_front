import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { AppIconComponent } from '../app-icon/app-icon.component';

@Component({
  selector: 'app-alert-banner',
  standalone: true,
  imports: [AppIconComponent],
  templateUrl: './alert-banner.component.html',
  styleUrl: './alert-banner.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AlertBannerComponent {
  readonly notice = input<string>('');
  readonly errorMessage = input<string>('');
  readonly dismissNotice = output<void>();
  readonly dismissError = output<void>();
}
