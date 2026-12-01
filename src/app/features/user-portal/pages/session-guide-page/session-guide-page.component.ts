import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AppIconComponent } from '../../../../shared/components/app-icon/app-icon.component';

@Component({
  selector: 'app-session-guide-page',
  standalone: true,
  imports: [RouterLink, AppIconComponent],
  templateUrl: './session-guide-page.component.html',
  styleUrl: './session-guide-page.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SessionGuidePageComponent {}
