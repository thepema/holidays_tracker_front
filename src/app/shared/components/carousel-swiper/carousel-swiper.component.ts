import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  TemplateRef,
  computed,
  contentChild,
  input,
  model,
} from '@angular/core';

import { AppIconComponent } from '../app-icon/app-icon.component';

export interface CarouselSwiperItem {
  key: string;
  title?: string;
}

export interface CarouselSlideContext<T extends CarouselSwiperItem> {
  $implicit: T;
  index: number;
  isActive: boolean;
  isPrevPeek: boolean;
  isNextPeek: boolean;
}

@Component({
  selector: 'app-carousel-swiper',
  standalone: true,
  imports: [NgTemplateOutlet, AppIconComponent],
  templateUrl: './carousel-swiper.component.html',
  styleUrl: './carousel-swiper.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CarouselSwiperComponent<T extends CarouselSwiperItem = CarouselSwiperItem> {
  readonly items = input.required<readonly T[]>();
  readonly activeIndex = model<number>(0);
  readonly visibleCount = input<1 | 2>(1);
  readonly keyboardDisabled = input<boolean>(false);
  readonly showDots = input<boolean>(true);
  readonly showFooter = input<boolean>(true);

  readonly prevAriaLabel = input<string>('Ir al elemento anterior');
  readonly nextAriaLabel = input<string>('Ir al elemento siguiente');
  readonly dotsAriaLabel = input<string>('Indicadores de diapositiva');

  readonly getPeekLabel = input<((item: T) => string | null) | null>(null);
  readonly getDotHighlighted = input<((item: T, index: number) => boolean) | null>(null);
  readonly getItemLabel = input<((item: T) => string) | null>(null);

  readonly slideTemplate = contentChild<TemplateRef<CarouselSlideContext<T>>>('swiperSlide');

  readonly clampedActiveIndex = computed<number>(() => {
    const total = this.items().length;
    if (total === 0) return 0;
    const maxStart = Math.max(0, total - this.visibleCount());
    return Math.min(Math.max(0, this.activeIndex()), maxStart);
  });

  readonly canGoPrev = computed<boolean>(() => this.clampedActiveIndex() > 0);

  readonly canGoNext = computed<boolean>(() => {
    const total = this.items().length;
    return this.clampedActiveIndex() + this.visibleCount() < total;
  });

  readonly prevItem = computed<T | null>(() => {
    const idx = this.clampedActiveIndex() - 1;
    const all = this.items();
    return idx >= 0 && idx < all.length ? all[idx] : null;
  });

  readonly nextItem = computed<T | null>(() => {
    const idx = this.clampedActiveIndex() + this.visibleCount();
    const all = this.items();
    return idx >= 0 && idx < all.length ? all[idx] : null;
  });

  readonly prevButtonTitle = computed<string>(() => {
    const prev = this.prevItem();
    if (!prev) return this.prevAriaLabel();
    const label = this.resolveItemLabel(prev);
    return label ? `Ir a ${label}` : this.prevAriaLabel();
  });

  readonly nextButtonTitle = computed<string>(() => {
    const next = this.nextItem();
    if (!next) return this.nextAriaLabel();
    const label = this.resolveItemLabel(next);
    return label ? `Ir a ${label}` : this.nextAriaLabel();
  });

  isSlideActive(index: number): boolean {
    const start = this.clampedActiveIndex();
    return index >= start && index < start + this.visibleCount();
  }

  isSlidePrevPeek(index: number): boolean {
    return index === this.clampedActiveIndex() - 1;
  }

  isSlideNextPeek(index: number): boolean {
    return index === this.clampedActiveIndex() + this.visibleCount();
  }

  prev(): void {
    if (this.canGoPrev()) {
      this.activeIndex.set(Math.max(0, this.clampedActiveIndex() - 1));
    }
  }

  next(): void {
    if (this.canGoNext()) {
      const maxStart = Math.max(0, this.items().length - this.visibleCount());
      this.activeIndex.set(Math.min(maxStart, this.clampedActiveIndex() + 1));
    }
  }

  goTo(index: number): void {
    const maxStart = Math.max(0, this.items().length - this.visibleCount());
    this.activeIndex.set(Math.min(Math.max(0, index), maxStart));
  }

  protected onSlideClick(index: number, event: MouseEvent): void {
    if (!this.isSlideActive(index)) {
      event.stopPropagation();
      this.goTo(index);
    }
  }

  protected peekLabelFor(item: T): string | null {
    const fn = this.getPeekLabel();
    if (fn) return fn(item);
    return item.title ? `Ir a ${item.title}` : null;
  }

  protected isDotHighlighted(item: T, index: number): boolean {
    const fn = this.getDotHighlighted();
    return fn ? fn(item, index) : false;
  }

  protected resolveItemLabel(item: T): string {
    const fn = this.getItemLabel();
    if (fn) return fn(item);
    return item.title ?? item.key;
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    if (this.keyboardDisabled()) {
      return;
    }

    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }

    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      this.prev();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      this.next();
    } else if (event.key === 'Home') {
      event.preventDefault();
      this.goTo(0);
    }
  }
}
