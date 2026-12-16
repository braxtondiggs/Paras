import { DatePipe, NgClass } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  OnInit,
  signal,
  ViewChild
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { IonButton, IonIcon, IonItem, IonLabel, IonRippleEffect, LoadingController } from '@ionic/angular/standalone';

import { addIcons } from 'ionicons';
import { arrowBack, arrowForward } from 'ionicons/icons';

import dayjs, { Dayjs } from 'dayjs';
import advancedFormat from 'dayjs/plugin/advancedFormat';

import { FeedService, LoggerService, type Feed } from '@core/services';
import { Calendar } from '@shared/interfaces';
import { CardDetailComponent } from '../card-detail/card-detail.component';
import { SwiperContainerComponent } from '../swiper-container/swiper-container.component';
import { SwiperSlideComponent } from '../swiper-container/swiper-slide.component';
import * as calendarUtils from './calendar.utils';
import { CALENDAR_CONFIG, type CalendarErrorHandler } from './calendar.utils';

// Swiper instance interface
interface SwiperInstance {
  activeIndex: number;
  slideTo(index: number, speed?: number): void;
  slideNext(): void;
  slidePrev(): void;
  update(): void;
}

/** Minimum touch target (dp) for every interactive control in the strip, per Android's guideline */
const TOUCH_TARGET_SIZE = 48;

/**
 * Most slides of at least `minSlideWidth` that fit in `stripWidth` (with `gap` between them), capped at
 * `maxSlides` and rounded down to an odd count so the centred active day has as many days on each side.
 * An unmeasured strip (width 0) keeps `maxSlides`.
 */
export function fitSlidesPerView(stripWidth: number, maxSlides: number, gap: number, minSlideWidth: number): number {
  if (!(stripWidth > 0)) return maxSlides;
  const fit = Math.min(maxSlides, Math.floor((stripWidth + gap) / (minSlideWidth + gap)));
  return Math.max(1, fit % 2 === 0 ? fit - 1 : fit);
}

@Component({
  standalone: true,
  imports: [
    CardDetailComponent,
    IonRippleEffect,
    IonButton,
    IonIcon,
    IonItem,
    IonLabel,
    NgClass,
    DatePipe,
    SwiperContainerComponent,
    SwiperSlideComponent
  ],
  selector: 'app-horizontal-calendar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './horizontal-calendar.component.html',
  styleUrls: ['./horizontal-calendar.component.scss']
})
export class HorizontalCalendarComponent implements OnInit {
  @ViewChild('swiper', { static: false })
  public readonly swiper?: SwiperContainerComponent;

  // Injected dependencies
  private readonly feedService = inject(FeedService);
  private readonly logger = inject(LoggerService);
  private readonly loadingController = inject(LoadingController);
  private readonly destroyRef = inject(DestroyRef);
  private readonly logError: CalendarErrorHandler = (message, error) => this.logger.error(message, error);
  private readonly createCalendarItem = calendarUtils.createCalendarItem;

  // Reactive state signals
  readonly isLoading = signal<boolean>(true);
  readonly selected = signal<Feed | Dayjs | undefined>(undefined);
  readonly feeds = signal<Feed[]>([]);
  readonly active = signal<Calendar | undefined>(undefined);

  // Stable selected - simple signal that updates only when needed
  readonly stableSelected = signal<Feed | Dayjs | undefined>(undefined);
  readonly items = signal<Calendar[]>([]);
  readonly error = signal<string | null>(null);
  readonly isSliding = signal<boolean>(false);

  // Internal state for preventing concurrent updates
  private isUpdatingSwiper = false;

  // Computed properties for derived state
  readonly dateRange = computed(() => calendarUtils.getDateRange(this.items()));

  readonly hasError = computed(() => !!this.error());
  readonly hasFeeds = computed(() => this.feeds().length > 0);
  readonly canNavigate = computed(() => !this.isLoading() && !this.isSliding());

  /** Minimum hit area (dp) for the arrow buttons, per Android's touch target guideline */
  readonly touchTargetSize = TOUCH_TARGET_SIZE;

  readonly spaceBetween = CALENDAR_CONFIG.SPACE_BETWEEN;

  /**
   * Days shown at once: up to SLIDES_PER_VIEW, fewer when the strip is too narrow for each day button to be
   * 48dp wide (5 on most phones). Updated from the strip's measured width; see observeStripWidth().
   */
  readonly slidesPerView = signal<number>(CALENDAR_CONFIG.SLIDES_PER_VIEW);

  /** Slides fully visible on each side of the centred active day (7 per view → 3, 5 → 2) */
  private readonly visibleHalfWindow = computed(() => Math.floor(this.slidesPerView() / 2));

  /** Index of the active day in `items`; the swiper keeps it centred */
  private readonly activeIndex = computed(() => {
    const activeText = this.active()?.text;
    return this.items().findIndex(item => item.text === activeText);
  });

  /**
   * Whether the day at `index` is one of the fully visible slides (active ± visibleHalfWindow). Partially visible
   * neighbours are taken out of the tab order and the accessibility tree so they aren't reported as
   * undersized touch targets. With no active day yet, every day stays interactive.
   */
  public readonly isInView = (index: number): boolean => {
    const activeIndex = this.activeIndex();
    return activeIndex < 0 || Math.abs(index - activeIndex) <= this.visibleHalfWindow();
  };

  // Day cell helpers used by the template; the date/feed logic lives in calendar.utils.ts
  public readonly hasNotice = (calendar: Calendar, feeds: Feed[] | undefined): boolean =>
    calendarUtils.hasNotice(calendar, feeds, this.logError);
  public readonly dayLabel = (calendar: Calendar): string =>
    calendarUtils.dayLabel(calendar, this.hasNotice(calendar, this.feeds()));
  public readonly isSelected = (calendar: Calendar): boolean => calendarUtils.isSelected(calendar, this.active());
  public readonly isToday = (calendar: Calendar): boolean => calendarUtils.isToday(calendar, this.logError);

  // Loading state management
  private loadingElement?: HTMLIonLoadingElement;

  constructor() {
    // Register icons for better performance
    addIcons({ arrowBack, arrowForward });

    // Extend dayjs with plugins once (calendar.utils registers isSameOrBefore)
    dayjs.extend(advancedFormat);

    afterNextRender(() => this.observeStripWidth());

    // Set up reactive effect for data loading
    effect(() => {
      const active = this.active();
      const dateRange = this.dateRange();

      if (active && dateRange && !this.isLoading()) {
        this.loadData().catch(error => {
          this.logger.error('Effect data loading failed:', error);
          this.handleError('Failed to load calendar data');
        });
      }
    });

    // Set up reactive effect for stable selected updates
    effect(() => {
      const selected = this.selected();
      const isActivelySliding = this.isSliding() || this.isUpdatingSwiper;

      // Only update stable selected when not actively sliding
      if (!isActivelySliding) {
        this.stableSelected.set(selected);
      }
    });
  }

  async ngOnInit(): Promise<void> {
    try {
      await this.initializeComponent();
    } catch (error) {
      this.logger.error('Failed to initialize horizontal calendar:', error);
      this.handleError('Failed to initialize calendar');
    }
  }

  /**
   * Initialize the component with loading state and default data
   */
  private async initializeComponent(): Promise<void> {
    // Show loading indicator
    this.loadingElement = await this.loadingController.create({
      message: 'Loading calendar...',
      spinner: 'crescent',
      translucent: true
    });
    await this.loadingElement.present();

    // Initialize calendar dates
    const initialDates = this.getDatesBetween();
    this.items.set(initialDates);
    this.active.set(initialDates[CALENDAR_CONFIG.INITIAL_SLIDE]);

    // Load initial data
    await this.loadData();
  }

  /**
   * Fit the number of visible days to the strip's width whenever it is laid out or resized
   */
  private observeStripWidth(): void {
    const strip = this.swiper?.nativeElement;
    if (!strip || typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver(([entry]) => {
      if (entry) this.updateSlidesPerView(entry.contentRect.width);
    });
    observer.observe(strip);
    this.destroyRef.onDestroy(() => observer.disconnect());
  }

  /**
   * Set how many days the strip shows for a strip `width` (px), keeping each day button at least 48dp wide
   */
  public updateSlidesPerView(width: number): void {
    this.slidesPerView.set(
      fitSlidesPerView(width, CALENDAR_CONFIG.SLIDES_PER_VIEW, CALENDAR_CONFIG.SPACE_BETWEEN, TOUCH_TARGET_SIZE)
    );
  }

  /**
   * Centralized error handling
   */
  private handleError(message: string): void {
    this.error.set(message);
    this.isLoading.set(false);
    this.loadingElement?.dismiss().catch(err => this.logger.error('Failed to dismiss loading', err));
  }

  /**
   * Handle slide change events from swiper
   */
  async onSlideChange(): Promise<void> {
    const swiperInstance = this.getSwiperInstance();
    if (!swiperInstance) return;

    const index = swiperInstance.activeIndex;
    if (typeof index !== 'number') return;

    try {
      // Prevent concurrent slide processing or swiper updates
      if (this.isSliding() || this.isUpdatingSwiper) return;

      this.isSliding.set(true);
      const items = this.items();

      // Update active date
      const newActive = items[index];
      if (newActive) {
        this.active.set(newActive);
      }

      // Load more dates if approaching boundaries
      await this.handleBoundarySliding(index, items.length);
    } catch (error) {
      this.logger.error('Failed to handle slide change:', error);
      this.handleError('Failed to update calendar');
    } finally {
      this.isSliding.set(false);
    }
  }

  /**
   * Navigate to a specific slide index
   */
  public slideTo(index: number, speed = CALENDAR_CONFIG.SLIDE_ANIMATION_DURATION): void {
    if (!this.canNavigate() || !this.isValidIndex(index)) return;

    const swiperInstance = this.getSwiperInstance();
    if (!swiperInstance) return;

    try {
      swiperInstance.slideTo(index, speed);
      this.updateActiveDate(index);
    } catch (error) {
      this.logger.error('Failed to slide to index:', index, error);
    }
  }

  /**
   * Navigate to next slide
   */
  public slideNext(): void {
    if (!this.canNavigate()) return;

    const swiperInstance = this.getSwiperInstance();
    if (!swiperInstance) return;

    try {
      swiperInstance.slideNext();
    } catch (error) {
      this.logger.error('Failed to slide next:', error);
    }
  }

  /**
   * Navigate to previous slide
   */
  public slidePrev(): void {
    if (!this.canNavigate()) return;

    const swiperInstance = this.getSwiperInstance();
    if (!swiperInstance) return;

    try {
      swiperInstance.slidePrev();
    } catch (error) {
      this.logger.error('Failed to slide previous:', error);
    }
  }

  /**
   * Get swiper instance safely
   */
  private getSwiperInstance(): SwiperInstance | null {
    return this.swiper?.nativeElement?.swiper || null;
  }

  /**
   * Check if index is valid for current items array
   */
  private isValidIndex(index: number): boolean {
    const items = this.items();
    return index >= 0 && index < items.length;
  }

  /**
   * Update active date when sliding to specific index
   */
  private updateActiveDate(index: number): void {
    const items = this.items();
    const newActive = items[index];
    if (newActive) {
      this.active.set(newActive);
    }
  }

  /**
   * Handle sliding near boundaries to load more dates
   */
  private async handleBoundarySliding(index: number, itemsLength: number): Promise<void> {
    const threshold = CALENDAR_CONFIG.LOAD_MORE_THRESHOLD;

    if (itemsLength - threshold <= index) {
      await this.slideEnd();
    } else if (index <= threshold) {
      await this.slideStart();
    }
  }

  /**
   * Add more dates to the end when scrolling right
   */
  private async slideEnd(): Promise<void> {
    const items = this.items();
    const lastItem = items[items.length - 1];
    if (!lastItem || this.isUpdatingSwiper) return;

    try {
      this.isUpdatingSwiper = true;
      const startDate = dayjs(lastItem.text).add(1, 'day');
      const endDate = startDate.add(CALENDAR_CONFIG.ADD_DAYS_ON_SCROLL, 'day');
      const newItems = this.getDatesBetween(startDate, endDate);

      this.items.set([...items, ...newItems]);
      this.updateSwiperAfterDelay();
    } catch (error) {
      this.logger.error('Failed to load more dates at end:', error);
    } finally {
      this.isUpdatingSwiper = false;
    }
  }

  /**
   * Add more dates to the beginning when scrolling left
   */
  private async slideStart(): Promise<void> {
    const items = this.items();
    const firstItem = items[0];
    if (!firstItem || this.isUpdatingSwiper) return;

    try {
      this.isUpdatingSwiper = true;
      const swiperInstance = this.getSwiperInstance();
      const currentIndex = swiperInstance?.activeIndex ?? 0;

      const endDate = dayjs(firstItem.text).subtract(1, 'day');
      const startDate = endDate.subtract(CALENDAR_CONFIG.ADD_DAYS_ON_SCROLL - 1, 'day');
      const newItems = this.getDatesBetween(startDate, endDate);

      // Update items array
      this.items.set([...newItems, ...items]);

      // Update swiper and maintain position
      this.updateSwiperWithPositionCorrection(currentIndex, newItems.length);
    } catch (error) {
      this.logger.error('Failed to load more dates at start:', error);
    } finally {
      this.isUpdatingSwiper = false;
    }
  }

  /**
   * Update swiper after a delay to ensure DOM updates
   */
  private updateSwiperAfterDelay(): void {
    setTimeout(() => {
      const swiperInstance = this.getSwiperInstance();
      swiperInstance?.update();
    }, CALENDAR_CONFIG.DEBOUNCE_DELAY);
  }

  /**
   * Update swiper and correct position after adding items to the beginning
   */
  private updateSwiperWithPositionCorrection(currentIndex: number, addedCount: number): void {
    const swiperInstance = this.getSwiperInstance();
    if (!swiperInstance) return;

    swiperInstance.update();

    setTimeout(() => {
      const newIndex = currentIndex + addedCount;
      swiperInstance.slideTo(newIndex, 0); // No animation to prevent jumping
    }, CALENDAR_CONFIG.DEBOUNCE_DELAY);
  }

  /** Generate calendar dates between start and end dates (default: the initial preload range) */
  private getDatesBetween(startDate?: Dayjs, endDate?: Dayjs): Calendar[] {
    return calendarUtils.getDatesBetween(startDate, endDate, this.logError, date => this.createCalendarItem(date));
  }

  /**
   * Load feed data for the current date range
   */
  private async loadData(): Promise<void> {
    const active = this.active();
    const dateRange = this.dateRange();

    if (!dateRange || !active) {
      this.finalizeLoading();
      return;
    }

    try {
      this.error.set(null);

      await new Promise<void>((resolve, reject) => {
        this.feedService
          .getFeeds({
            startDate: dateRange.start,
            endDate: dateRange.end,
            type: 'NYC'
          })
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: (feeds: Feed[]) => {
              try {
                this.processLoadedData(active, feeds);
                this.scheduleLoadingCompletion(resolve);
              } catch (error) {
                reject(error);
              }
            },
            error: (error: unknown) => {
              this.logger.error('Failed to load calendar data:', error);
              this.handleError('Failed to load parking data');
              reject(error);
            }
          });
      });
    } catch (error) {
      this.logger.error('Failed to load calendar data:', error);
      this.handleError('Failed to load parking data');
    }
  }

  /**
   * Process the loaded feed data
   */
  private processLoadedData(active: Calendar, feeds: Feed[]): void {
    const selectedItem = calendarUtils.getSelectedItem(active, feeds, this.logError);
    const newSelected = selectedItem ?? dayjs(active.date);

    this.selected.set(newSelected);
    this.feeds.set(feeds);

    // Set stable selected immediately on initial load since we're not sliding
    this.stableSelected.set(newSelected);
  }

  /**
   * Schedule loading completion with smooth transition
   */
  private scheduleLoadingCompletion(resolve: () => void): void {
    setTimeout(async () => {
      this.finalizeLoading();
      this.centerOnActiveDate();
      resolve();
    }, CALENDAR_CONFIG.DATA_LOAD_DELAY);
  }

  /**
   * Finalize loading state and dismiss loader
   */
  private finalizeLoading(): void {
    this.isLoading.set(false);
    this.loadingElement?.dismiss().catch(err => this.logger.error('Failed to dismiss loading', err));
  }

  /**
   * Center swiper on active date (initial load only)
   */
  private centerOnActiveDate(): void {
    setTimeout(() => {
      // Prevent jumping during navigation or updates
      if (this.isSliding() || this.isUpdatingSwiper) return;

      const items = this.items();
      const active = this.active();
      const swiperInstance = this.getSwiperInstance();

      if (items.length > 0 && active && swiperInstance) {
        const activeIndex = items.findIndex(item => dayjs(item.date).isSame(dayjs(active.date), 'day'));

        if (activeIndex >= 0) {
          // Temporarily set updating flag to prevent conflicts
          this.isUpdatingSwiper = true;
          swiperInstance.slideTo(activeIndex, 0); // No animation on initial load

          // Reset flag after a short delay
          setTimeout(() => {
            this.isUpdatingSwiper = false;
          }, CALENDAR_CONFIG.DEBOUNCE_DELAY);
        }
      }
    }, 100);
  }
}
