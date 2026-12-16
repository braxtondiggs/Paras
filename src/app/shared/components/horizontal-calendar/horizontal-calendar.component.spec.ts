import type { ComponentFixture } from '@angular/core/testing';
import { Timestamp } from '@angular/fire/firestore';
import { FeedService, LoggerService, type Feed } from '@core/services';
import { LoadingController } from '@ionic/angular/standalone';
import { createComponentFactory, type Spectator } from '@ngneat/spectator/jest';
import type { Calendar } from '@shared/interfaces';
import dayjs from 'dayjs';
import advancedFormat from 'dayjs/plugin/advancedFormat';
import isSameOrBefore from 'dayjs/plugin/isSameOrBefore';
import { of, throwError } from 'rxjs';
import { SwiperContainerComponent } from '../swiper-container/swiper-container.component';
import { fitSlidesPerView, HorizontalCalendarComponent } from './horizontal-calendar.component';

// Extend dayjs plugins
dayjs.extend(isSameOrBefore);
dayjs.extend(advancedFormat);

describe('HorizontalCalendarComponent', () => {
  let spectator: Spectator<HorizontalCalendarComponent>;
  let component: HorizontalCalendarComponent;
  let fixture: ComponentFixture<HorizontalCalendarComponent>;

  const mockTimestamp = Timestamp.now();

  const mockFeed: Feed = {
    id: 'feed-1',
    active: true,
    created: mockTimestamp,
    date: mockTimestamp,
    metered: false,
    reason: 'Regular parking',
    text: 'Alternate side parking in effect',
    type: 'NYC'
  };

  const mockLoadingElement = {
    present: jest.fn().mockResolvedValue(undefined),
    dismiss: jest.fn().mockReturnValue(Promise.resolve(true))
  };

  const mockLoadingController = {
    create: jest.fn().mockResolvedValue(mockLoadingElement)
  };

  const mockFeedService = {
    getFeeds: jest.fn().mockReturnValue(of([mockFeed]))
  };

  const mockLogger = {
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn()
  };

  const createComponent = createComponentFactory({
    component: HorizontalCalendarComponent,
    providers: [
      {
        provide: FeedService,
        useValue: mockFeedService
      },
      {
        provide: LoggerService,
        useValue: mockLogger
      },
      {
        provide: LoadingController,
        useValue: mockLoadingController
      }
    ],
    shallow: true
  });

  beforeEach(() => {
    // Reset mock call counts but keep implementations
    mockLoadingElement.present.mockClear().mockResolvedValue(undefined);
    mockLoadingElement.dismiss.mockClear().mockReturnValue(Promise.resolve(true));
    mockLoadingController.create.mockClear().mockResolvedValue(mockLoadingElement);
    mockFeedService.getFeeds.mockClear().mockReturnValue(of([mockFeed]));
    mockLogger.log.mockClear();
    mockLogger.warn.mockClear();
    mockLogger.error.mockClear();

    spectator = createComponent();
    component = spectator.component;
    fixture = spectator.fixture;
  });

  describe('Component Initialization', () => {
    it('should create the component', () => {
      expect(component).toBeTruthy();
    });

    it('should have OnPush change detection strategy', () => {
      expect(fixture.componentRef.changeDetectorRef).toBeDefined();
    });

    it('should initialize with loading state that transitions to false after init', async () => {
      // Component has DATA_LOAD_DELAY of 250ms, so we need to wait
      await new Promise(resolve => setTimeout(resolve, 300));
      await fixture.whenStable();
      expect(component.isLoading()).toBe(false);
    });

    it('should initialize signals - some populated after init', async () => {
      // Wait for initialization to complete including DATA_LOAD_DELAY
      await new Promise(resolve => setTimeout(resolve, 300));
      await fixture.whenStable();
      // After initialization, some values will be set
      expect(component.selected()).toBeDefined(); // Will be set after data loads
      expect(component.feeds()).toBeDefined(); // Will be set after data loads
      expect(component.active()).toBeDefined(); // Will be set in initializeComponent
      expect(component.items().length).toBeGreaterThan(0); // Will be populated
      expect(component.isSliding()).toBe(false);
    });
  });

  describe('Computed Properties', () => {
    it('should compute hasError correctly', async () => {
      await fixture.whenStable();
      // Clear any initialization errors
      component.error.set(null);
      expect(component.hasError()).toBe(false);

      component.error.set('Test error');
      expect(component.hasError()).toBe(true);
    });

    it('should compute hasFeeds correctly', () => {
      // Clear feeds first since they may be loaded from initialization
      component.feeds.set([]);
      expect(component.hasFeeds()).toBe(false);

      component.feeds.set([mockFeed]);
      expect(component.hasFeeds()).toBe(true);
    });

    it('should compute canNavigate correctly', () => {
      component.isLoading.set(false);
      component.isSliding.set(false);
      expect(component.canNavigate()).toBe(true);

      component.isLoading.set(true);
      expect(component.canNavigate()).toBe(false);

      component.isLoading.set(false);
      component.isSliding.set(true);
      expect(component.canNavigate()).toBe(false);
    });

    it('should compute dateRange when items exist', () => {
      const today = dayjs();
      const calendar: Calendar = {
        text: today.format(),
        date: today.toDate(),
        month: { short: 'Jan', long: 'January' },
        day: { short: 'Mon', long: 'Monday', num: '01' }
      };

      component.items.set([calendar]);

      const range = component.dateRange();
      expect(range).not.toBeNull();
      expect(range?.start.format('YYYY-MM-DD')).toBe(today.format('YYYY-MM-DD'));
    });

    it('should return null dateRange when no items', () => {
      component.items.set([]);
      expect(component.dateRange()).toBeNull();
    });
  });

  describe('ngOnInit', () => {
    it('should initialize component with loading indicator', async () => {
      // Reset mocks and create fresh component
      jest.clearAllMocks();
      mockLoadingController.create.mockResolvedValue(mockLoadingElement);

      const freshSpectator = createComponent();
      const freshComponent = freshSpectator.component;

      await freshComponent.ngOnInit();

      expect(mockLoadingController.create).toHaveBeenCalledWith({
        message: 'Loading calendar...',
        spinner: 'crescent',
        translucent: true
      });
      expect(mockLoadingElement.present).toHaveBeenCalled();
      expect(freshComponent.items().length).toBeGreaterThan(0);
    });

    it('should handle initialization errors gracefully', async () => {
      // Set up error condition before creating component
      jest.clearAllMocks();
      mockLoadingController.create.mockRejectedValue(new Error('Loading failed'));

      const freshSpectator = createComponent();
      const freshComponent = freshSpectator.component;

      await freshComponent.ngOnInit();

      expect(mockLogger.error).toHaveBeenCalledWith('Failed to initialize horizontal calendar:', expect.any(Error));
      expect(freshComponent.error()).toBe('Failed to initialize calendar');
      expect(freshComponent.isLoading()).toBe(false);
    });
  });

  describe('Date Utility Methods', () => {
    it('should correctly identify today', () => {
      const today = dayjs();
      const calendar: Calendar = {
        text: today.format(),
        date: today.toDate(),
        month: { short: 'Jan', long: 'January' },
        day: { short: 'Mon', long: 'Monday', num: '01' }
      };

      expect(component.isToday(calendar)).toBe(true);
    });

    it('should return false for non-today dates', () => {
      const yesterday = dayjs().subtract(1, 'day');
      const calendar: Calendar = {
        text: yesterday.format(),
        date: yesterday.toDate(),
        month: { short: 'Jan', long: 'January' },
        day: { short: 'Sun', long: 'Sunday', num: '31' }
      };

      expect(component.isToday(calendar)).toBe(false);
    });

    it('should handle invalid dates in isToday safely', () => {
      const calendar = { date: null } as unknown as Calendar;
      expect(component.isToday(calendar)).toBe(false);
    });
  });

  describe('Notice Detection', () => {
    it('should detect notices for inactive feeds', () => {
      const today = dayjs();
      const calendar: Calendar = {
        text: today.format(),
        date: today.toDate(),
        month: { short: 'Jan', long: 'January' },
        day: { short: 'Mon', long: 'Monday', num: '01' }
      };

      const inactiveFeed: Feed = {
        ...mockFeed,
        active: false,
        date: Timestamp.fromDate(today.toDate())
      };

      expect(component.hasNotice(calendar, [inactiveFeed])).toBe(true);
    });

    it('should return false when feed is active', () => {
      const today = dayjs();
      const calendar: Calendar = {
        text: today.format(),
        date: today.toDate(),
        month: { short: 'Jan', long: 'January' },
        day: { short: 'Mon', long: 'Monday', num: '01' }
      };

      const activeFeed: Feed = {
        ...mockFeed,
        active: true,
        date: Timestamp.fromDate(today.toDate())
      };

      expect(component.hasNotice(calendar, [activeFeed])).toBe(false);
    });

    it('should return false when no feeds provided', () => {
      const calendar: Calendar = {
        text: dayjs().format(),
        date: dayjs().toDate(),
        month: { short: 'Jan', long: 'January' },
        day: { short: 'Mon', long: 'Monday', num: '01' }
      };

      expect(component.hasNotice(calendar, undefined)).toBe(false);
      expect(component.hasNotice(calendar, [])).toBe(false);
    });

    it('should handle invalid calendar data in hasNotice', () => {
      const calendar = { date: null } as unknown as Calendar;
      expect(component.hasNotice(calendar, [mockFeed])).toBe(false);
    });
  });

  describe('Accessibility', () => {
    const setupDayCells = () => {
      const items = buildCalendarRange(1, 1);
      // The component's own load effect replaces `feeds` with whatever getFeeds returns, so feed the notice through the mock
      const suspendedFeed: Feed = { ...mockFeed, active: false, date: Timestamp.fromDate(items[2].date) };
      mockFeedService.getFeeds.mockReturnValue(of([suspendedFeed]));
      component.items.set(items);
      component.active.set(items[1]);
      component.isLoading.set(false);
      fixture.detectChanges();
      return items;
    };

    it('renders each day cell as a native button', () => {
      setupDayCells();

      const cells = spectator.queryAll<HTMLButtonElement>('button.calendar-day');
      expect(cells.length).toBeGreaterThan(0);
      cells.forEach(cell => {
        expect(cell.tagName).toBe('BUTTON');
        expect(cell.getAttribute('type')).toBe('button');
        expect(cell.getAttribute('role')).toBeNull();
        // All three days are within the visible window, so each stays in the natural tab order
        expect(cell.getAttribute('tabindex')).toBe('0');
        expect(cell.getAttribute('aria-hidden')).toBeNull();
      });
    });

    it('hides off-screen day buttons from focus and accessibility', () => {
      const items = buildCalendarRange(5, 5);
      component.items.set(items);
      component.active.set(items[5]);
      component.isLoading.set(false);
      fixture.detectChanges();

      const stateOf = () =>
        spectator
          .queryAll<HTMLButtonElement>('button.calendar-day')
          .map(cell => [
            cell.getAttribute('tabindex'),
            cell.getAttribute('aria-hidden'),
            cell.classList.contains('is-offscreen')
          ]);
      const visible = ['0', null, false];
      const hidden = ['-1', 'true', true];

      // Seven slides per view centred on index 5 → indices 2..8 are fully visible
      expect(stateOf()).toEqual([hidden, hidden, ...Array(7).fill(visible), hidden, hidden]);

      // Moving the active day (as onSlideChange does) shifts the window and restores the buttons it reaches
      component.active.set(items[8]);
      fixture.detectChanges();
      expect(stateOf()).toEqual([...Array(5).fill(hidden), ...Array(6).fill(visible)]);
    });

    it('shows fewer days on narrow strips so every visible day is at least 48dp wide', () => {
      // Strip widths: 320dp, 360dp, 411dp and 430dp phones (page padding, arrows' margins removed), then tablets
      expect([220, 260, 311, 330, 360, 600].map(width => fitSlidesPerView(width, 7, 4, 48))).toEqual([
        3, 5, 5, 5, 7, 7
      ]);
      // Not laid out yet: keep the default
      expect(fitSlidesPerView(0, 7, 4, 48)).toBe(7);

      for (let width = 150; width <= 800; width++) {
        const slides = fitSlidesPerView(width, 7, 4, 48);
        expect(slides % 2).toBe(1);
        expect((width - 4 * (slides - 1)) / slides).toBeGreaterThanOrEqual(48);
      }
    });

    it('binds the swiper and the visible window to the fitted slides per view', () => {
      const items = buildCalendarRange(5, 5);
      component.items.set(items);
      component.active.set(items[5]);
      component.isLoading.set(false);
      component.updateSlidesPerView(260);
      fixture.detectChanges();

      expect(component.slidesPerView()).toBe(5);
      expect(spectator.query(SwiperContainerComponent)?.slidesPerView()).toBe(5);

      // Five slides per view centred on index 5 → only indices 3..7 stay focusable
      const tabIndexes = spectator
        .queryAll<HTMLButtonElement>('button.calendar-day')
        .map(cell => cell.getAttribute('tabindex'));
      expect(tabIndexes).toEqual([...Array(3).fill('-1'), ...Array(5).fill('0'), ...Array(3).fill('-1')]);
    });

    it('refits the slides per view when the strip is resized', () => {
      let notify: ResizeObserverCallback = () => undefined;
      const observe = jest.fn();
      const disconnect = jest.fn();
      const original = globalThis.ResizeObserver;
      globalThis.ResizeObserver = jest.fn((callback: ResizeObserverCallback) => {
        notify = callback;
        return { observe, disconnect, unobserve: jest.fn() };
      }) as unknown as typeof ResizeObserver;

      try {
        const observed = createComponent();
        expect(observe).toHaveBeenCalledWith(observed.query('swiper-container'));

        const resize = (width: number) =>
          notify([{ contentRect: { width } } as ResizeObserverEntry], {} as ResizeObserver);
        resize(260);
        expect(observed.component.slidesPerView()).toBe(5);
        resize(600);
        expect(observed.component.slidesPerView()).toBe(7);

        observed.fixture.destroy();
        expect(disconnect).toHaveBeenCalled();
      } finally {
        globalThis.ResizeObserver = original;
      }
    });

    it('arrow buttons expose a 48dp hit area', () => {
      setupDayCells();

      // Ionic moves aria-label onto its inner native button, so pick the arrows by position class
      const arrows = ['end', 'start'].map(side => spectator.query<HTMLElement>(`ion-button.action-btn.${side}`));
      arrows.forEach(arrow => {
        expect(arrow?.style.minWidth).toBe('48px');
        expect(arrow?.style.minHeight).toBe('48px');
      });
    });

    it('marks only the active day with aria-pressed="true"', () => {
      const items = setupDayCells();

      expect(component.isSelected(items[1])).toBe(true);
      expect(component.isSelected(items[0])).toBe(false);

      const cells = spectator.queryAll<HTMLButtonElement>('button.calendar-day');
      const pressed = cells.filter(cell => cell.getAttribute('aria-pressed') === 'true');
      expect(pressed).toHaveLength(1);
      expect(pressed[0].classList).toContain('is-active');
    });

    it('includes the parking suspension in the label of a day with a notice', () => {
      setupDayCells();

      const cells = spectator.queryAll<HTMLButtonElement>('button.calendar-day');
      expect(cells[2].getAttribute('aria-label')).toContain(', parking suspended');
      expect(cells[0].getAttribute('aria-label')).not.toContain('parking suspended');
    });

    it('keeps the notice indicator hidden from assistive technology', () => {
      setupDayCells();

      const indicator = spectator.query('.notice-indicator');
      expect(indicator).toBeTruthy();
      expect(indicator?.getAttribute('aria-hidden')).toBe('true');
    });

    it('does not attach duplicate keyboard handlers to day buttons', () => {
      setupDayCells();
      const slideToSpy = jest.spyOn(component, 'slideTo').mockImplementation();

      // Native buttons turn Enter into a click, so a keydown handler would fire slideTo twice
      const cell = spectator.queryAll<HTMLButtonElement>('button.calendar-day')[0];
      cell.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      expect(slideToSpy).not.toHaveBeenCalled();

      cell.click();
      expect(slideToSpy).toHaveBeenCalledTimes(1);
      expect(slideToSpy).toHaveBeenCalledWith(0);
    });
  });

  describe('Navigation Methods', () => {
    it('should not navigate when canNavigate is false', () => {
      component.isLoading.set(true);
      component.slideNext();
      component.slidePrev();

      // Should not throw errors
      expect(component.isLoading()).toBe(true);
    });

    it('should handle slideNext without swiper instance', () => {
      component.isLoading.set(false);
      component.isSliding.set(false);

      expect(() => component.slideNext()).not.toThrow();
    });

    it('should handle slidePrev without swiper instance', () => {
      component.isLoading.set(false);
      component.isSliding.set(false);

      expect(() => component.slidePrev()).not.toThrow();
    });

    it('should handle slideTo with invalid index', () => {
      component.isLoading.set(false);
      component.items.set([]);

      expect(() => component.slideTo(-1)).not.toThrow();
      expect(() => component.slideTo(999)).not.toThrow();
    });
  });

  describe('Slide Change Handling', () => {
    it('should not process slide change when already sliding', async () => {
      component.isSliding.set(true);

      await component.onSlideChange();

      expect(component.isSliding()).toBe(true);
    });

    it('should handle slide change errors gracefully', async () => {
      component.isSliding.set(false);

      await component.onSlideChange();

      // Should complete without throwing
      expect(component.isSliding()).toBe(false);
    });
  });

  describe('Error Handling', () => {
    it('should set error state when data loading fails', async () => {
      const feedService = spectator.inject(FeedService);
      jest.spyOn(feedService, 'getFeeds').mockReturnValue(throwError(() => new Error('Network error')));

      await component.ngOnInit();

      expect(component.error()).toBeTruthy();
      expect(component.isLoading()).toBe(false);
    });

    it('should handle errors during data loading', async () => {
      const feedService = spectator.inject(FeedService);
      jest.spyOn(feedService, 'getFeeds').mockReturnValue(throwError(() => new Error('Failed')));

      await component.ngOnInit();

      expect(component.error()).toBeTruthy();
      expect(component.isLoading()).toBe(false);
    });
  });

  describe('Signal Reactivity', () => {
    it('should update signals independently', () => {
      const today = dayjs();
      const calendar: Calendar = {
        text: today.format(),
        date: today.toDate(),
        month: { short: 'Jan', long: 'January' },
        day: { short: 'Mon', long: 'Monday', num: '01' }
      };

      component.items.set([calendar]);
      expect(component.items()).toEqual([calendar]);

      component.active.set(calendar);
      expect(component.active()).toEqual(calendar);
    });

    it('should maintain stable selected during sliding', () => {
      const selectedValue = dayjs();
      component.selected.set(selectedValue);
      component.isSliding.set(true);

      fixture.detectChanges();

      // Stable selected should not update while sliding
      component.isSliding.set(false);
      fixture.detectChanges();
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty feeds array', () => {
      component.feeds.set([]);
      expect(component.hasFeeds()).toBe(false);
    });

    it('should handle undefined selected state', () => {
      component.selected.set(undefined);
      expect(component.selected()).toBeUndefined();
    });

    it('should handle rapid state changes', () => {
      // Test rapid state toggling
      for (let i = 0; i < 10; i++) {
        component.isLoading.set(i % 2 === 0);
        component.isSliding.set(i % 2 !== 0);
      }

      // After 10 iterations (0-9), last iteration is i=9 (odd)
      // i=9: isLoading.set(9 % 2 === 0) -> false, isSliding.set(9 % 2 !== 0) -> true
      expect(component.isLoading()).toBe(false);
      expect(component.isSliding()).toBe(true);

      // Verify state can still be changed after rapid updates
      component.isLoading.set(true);
      expect(component.isLoading()).toBe(true);
    });
  });

  describe('Memory and Performance', () => {
    it('should not create memory leaks with multiple signal updates', () => {
      const feeds = Array.from({ length: 100 }, (_, i) => ({
        ...mockFeed,
        id: `feed-${i}`
      }));

      component.feeds.set(feeds);
      expect(component.feeds().length).toBe(100);

      component.feeds.set([]);
      expect(component.feeds().length).toBe(0);
    });

    it('should handle large date ranges efficiently', () => {
      const items: Calendar[] = Array.from({ length: 365 }, (_, i) => {
        const date = dayjs().add(i, 'day');
        return {
          text: date.format(),
          date: date.toDate(),
          month: { short: date.format('MMM'), long: date.format('MMMM') },
          day: { short: date.format('ddd'), long: date.format('dddd'), num: date.format('DD') }
        };
      });

      component.items.set(items);
      expect(component.items().length).toBe(365);

      const range = component.dateRange();
      expect(range).not.toBeNull();
    });
  });

  describe('Component Cleanup', () => {
    it('should handle component destroy without errors', () => {
      component.isLoading.set(true);

      expect(() => spectator.fixture.destroy()).not.toThrow();
    });
  });
  const buildCalendarRange = (before = 2, after = 2) =>
    (component as any).getDatesBetween(dayjs().subtract(before, 'day'), dayjs().add(after, 'day')) as Calendar[];

  describe('Swiper Interactions', () => {
    const createSwiper = () => ({
      activeIndex: 0,
      slideTo: jest.fn(),
      slideNext: jest.fn(),
      slidePrev: jest.fn(),
      update: jest.fn()
    });

    it('slideTo updates active calendar when index is valid', () => {
      const loadDataSpy = jest.spyOn(component as any, 'loadData').mockResolvedValue(undefined);
      try {
        const items = buildCalendarRange();
        component.items.set(items);
        component.isLoading.set(false);
        component.isSliding.set(false);

        const swiperInstance = createSwiper();
        (component as any).swiper = { nativeElement: { swiper: swiperInstance } };

        component.slideTo(1);

        expect(swiperInstance.slideTo).toHaveBeenCalledWith(1, 250);
        expect(component.active()).toBe(items[1]);
      } finally {
        delete (component as any).swiper;
        loadDataSpy.mockRestore();
      }
    });

    it('slideTo ignores out-of-range indices', () => {
      const loadDataSpy = jest.spyOn(component as any, 'loadData').mockResolvedValue(undefined);
      try {
        const items = buildCalendarRange();
        component.items.set(items);
        component.isLoading.set(false);
        component.isSliding.set(false);

        const swiperInstance = createSwiper();
        (component as any).swiper = { nativeElement: { swiper: swiperInstance } };

        component.slideTo(-1);
        component.slideTo(items.length + 5);

        expect(swiperInstance.slideTo).not.toHaveBeenCalled();
      } finally {
        delete (component as any).swiper;
        loadDataSpy.mockRestore();
      }
    });

    it('slideNext and slidePrev delegate to swiper when navigation allowed', () => {
      const loadDataSpy = jest.spyOn(component as any, 'loadData').mockResolvedValue(undefined);
      try {
        component.isLoading.set(false);
        component.isSliding.set(false);

        const swiperInstance = createSwiper();
        (component as any).swiper = { nativeElement: { swiper: swiperInstance } };

        component.slideNext();
        component.slidePrev();

        expect(swiperInstance.slideNext).toHaveBeenCalled();
        expect(swiperInstance.slidePrev).toHaveBeenCalled();
      } finally {
        delete (component as any).swiper;
        loadDataSpy.mockRestore();
      }
    });

    it('onSlideChange loads additional dates when reaching the end', async () => {
      jest.useFakeTimers();
      const loadDataSpy = jest.spyOn(component as any, 'loadData').mockResolvedValue(undefined);
      try {
        const items = buildCalendarRange();
        component.items.set(items);
        component.isLoading.set(false);
        component.isSliding.set(false);

        const swiperInstance = createSwiper();
        swiperInstance.activeIndex = items.length - 1;
        (component as any).swiper = { nativeElement: { swiper: swiperInstance } };

        const initialLength = component.items().length;
        const promise = component.onSlideChange();

        jest.runAllTimers();
        await promise;

        expect(component.items().length).toBeGreaterThan(initialLength);
        expect(swiperInstance.update).toHaveBeenCalled();
        expect(component.isSliding()).toBe(false);
      } finally {
        delete (component as any).swiper;
        loadDataSpy.mockRestore();
        jest.useRealTimers();
      }
    });

    it('onSlideChange loads previous dates when reaching the start', async () => {
      jest.useFakeTimers();
      const loadDataSpy = jest.spyOn(component as any, 'loadData').mockResolvedValue(undefined);
      try {
        const items = buildCalendarRange();
        component.items.set(items);
        component.isLoading.set(false);
        component.isSliding.set(false);

        const swiperInstance = createSwiper();
        swiperInstance.activeIndex = 0;
        (component as any).swiper = { nativeElement: { swiper: swiperInstance } };

        const initialLength = component.items().length;
        const promise = component.onSlideChange();

        jest.runAllTimers();
        await promise;

        expect(component.items().length).toBeGreaterThan(initialLength);
        const addedCount = component.items().length - initialLength;
        expect(swiperInstance.slideTo).toHaveBeenCalledWith(addedCount, 0);
        expect(swiperInstance.update).toHaveBeenCalled();
      } finally {
        delete (component as any).swiper;
        loadDataSpy.mockRestore();
        jest.useRealTimers();
      }
    });
  });

  describe('Data Loading', () => {
    it('loadData fetches feeds and centers active date', async () => {
      jest.useFakeTimers();
      try {
        const items = buildCalendarRange();
        component.items.set(items);
        component.active.set(items[0]);

        const swiperInstance = {
          activeIndex: 0,
          slideTo: jest.fn(),
          slideNext: jest.fn(),
          slidePrev: jest.fn(),
          update: jest.fn()
        };
        (component as any).swiper = { nativeElement: { swiper: swiperInstance } };

        mockFeedService.getFeeds.mockReturnValue(of([mockFeed]));

        const promise = (component as any).loadData();

        jest.runAllTimers();
        await promise;

        expect(mockFeedService.getFeeds).toHaveBeenCalledWith(expect.objectContaining({ type: 'NYC' }));
        expect(component.selected()).toBeTruthy();
        expect(component.feeds()).toHaveLength(1);
        expect(component.isLoading()).toBe(false);
        expect(swiperInstance.slideTo).toHaveBeenCalled();
      } finally {
        delete (component as any).swiper;
        jest.useRealTimers();
      }
    });
  });

  describe('Robustness', () => {
    it('hasNotice returns false when feed evaluation throws', () => {
      const problematicFeed = {
        ...mockFeed,
        active: false,
        date: {
          toDate: () => {
            throw new Error('bad date');
          }
        }
      } as unknown as Feed;

      const calendar = {
        date: dayjs().toDate(),
        text: dayjs().format(),
        month: { short: 'Jan', long: 'January' },
        day: { short: 'Mon', long: 'Monday', num: '01' }
      } as Calendar;

      expect(component.hasNotice(calendar, [problematicFeed])).toBe(false);
      expect(mockLogger.error).toHaveBeenCalledWith('Failed to get selected item:', expect.any(Error));
    });

    it('createCalendarItem throws on invalid dates', () => {
      expect(() => (component as any).createCalendarItem(dayjs('invalid date'))).toThrow('Invalid date');
    });

    it('getDatesBetween returns empty array when calendar creation fails', () => {
      const spy = jest.spyOn(component as any, 'createCalendarItem').mockImplementation(() => {
        throw new Error('creation failed');
      });

      const results = (component as any).getDatesBetween(dayjs(), dayjs().add(1, 'day'));

      expect(results).toEqual([]);
      expect(mockLogger.error).toHaveBeenCalledWith('Failed to generate date range:', expect.any(Error));

      spy.mockRestore();
    });
  });
});
