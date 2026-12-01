import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AppIconComponent } from '../../../../shared/components/app-icon/app-icon.component';

@Component({
  selector: 'app-user-session-footer',
  standalone: true,
  imports: [RouterLink, AppIconComponent],
  templateUrl: './user-session-footer.component.html',
  styleUrl: './user-session-footer.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserSessionFooterComponent {}
