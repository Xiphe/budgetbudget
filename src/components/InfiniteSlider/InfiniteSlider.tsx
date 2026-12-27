import React, {
  ReactElement,
  useMemo,
  useEffect,
  MutableRefObject,
  useCallback,
  useRef,
  useState,
} from 'react';
import classNames from 'classnames';
import styles from './InfiniteSlider.module.scss';
import { useVisibilityObserver, IsVisibleProvider } from '../../lib';

export type ScrollTo = (scrollTo: number, behaviour?: ScrollBehavior) => void;

type Props = {
  style?: React.HTMLAttributes<HTMLDivElement>['style'];
  innerRef: MutableRefObject<HTMLDivElement | null>;
  getScrollTo?: (scrollTo: ScrollTo) => void;
  className?: string;
  onScrollRef?: MutableRefObject<((target: HTMLDivElement) => void) | null>;
  children: ReactElement | ReactElement[];
  loadMore: () => void;
};

const LOAD_MORE_THRESHOLD = 500;
const SWIPE_START_THRESHOLD = 6;
const MIN_SWIPE_INTERVAL_MS = 180;
const ANIMATION_DURATION_MS = 380;
const DEFAULT_SIDEBAR_WIDTH = 240;

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

export default function InfiniteSlider({
  children,
  style,
  innerRef: scrollContainerRef,
  getScrollTo,
  loadMore,
  onScrollRef,
  className,
}: Props) {
  const monthsWrapRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const animRafRef = useRef<number | null>(null);
  const targetIndexRef = useRef<number | null>(null);
  const activeLeftIndexRef = useRef<number>(0);
  const lastMonthWidthRef = useRef<number>(0);
  const [observerRoot, setObserverRoot] = useState<HTMLDivElement | null>(null);
  const [sidebarWidth, setSidebarWidth] = useState<number>(
    DEFAULT_SIDEBAR_WIDTH,
  );

  /* Track gesture peak velocity to distinguish new trackpad swipes from macOS momentum decay */
  const lastAbsDeltaXRef = useRef<number>(0);
  const lastTriggerTimeRef = useRef<number>(0);
  const lastDirectionRef = useRef<number>(0);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) {
      return;
    }
    setObserverRoot(container);

    const innerFlex = container.children[0] as HTMLElement | undefined;
    const sidebar = innerFlex?.children[0] as HTMLElement | undefined;
    if (sidebar && sidebar.offsetWidth > 0) {
      setSidebarWidth(sidebar.offsetWidth);
    }
  }, [scrollContainerRef]);

  /* Preserve the active month index when column widths change on window resize/maximize */
  useEffect(() => {
    const container = scrollContainerRef.current;
    const monthsWrap = monthsWrapRef.current;
    const firstMonth = monthsWrap?.children[0] as HTMLElement | undefined;
    if (!container || !firstMonth) {
      return;
    }

    lastMonthWidthRef.current = firstMonth.offsetWidth;

    const resizeObserver = new ResizeObserver(() => {
      const currentMonthWidth = firstMonth.offsetWidth;
      if (!currentMonthWidth || currentMonthWidth === lastMonthWidthRef.current) {
        return;
      }

      lastMonthWidthRef.current = currentMonthWidth;

      if (animRafRef.current !== null) {
        window.cancelAnimationFrame(animRafRef.current);
        animRafRef.current = null;
      }

      container.scrollLeft = activeLeftIndexRef.current * currentMonthWidth;
      if (onScrollRef && onScrollRef.current) {
        onScrollRef.current(container);
      }
    });

    resizeObserver.observe(firstMonth);
    return () => {
      resizeObserver.disconnect();
    };
  }, [scrollContainerRef, onScrollRef]);

  const animateScrollTo = useCallback(
    (targetLeft: number, duration = ANIMATION_DURATION_MS) => {
      const container = scrollContainerRef.current;
      if (!container) {
        return;
      }

      if (animRafRef.current !== null) {
        window.cancelAnimationFrame(animRafRef.current);
        animRafRef.current = null;
      }

      const startLeft = container.scrollLeft;
      const distance = targetLeft - startLeft;

      if (Math.abs(distance) < 1) {
        container.scrollLeft = targetLeft;
        targetIndexRef.current = null;
        return;
      }

      const startTime = performance.now();

      const step = (currentTime: number) => {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const eased = easeOutCubic(progress);

        container.scrollLeft = startLeft + distance * eased;

        if (progress < 1) {
          animRafRef.current = window.requestAnimationFrame(step);
        } else {
          container.scrollLeft = targetLeft;
          animRafRef.current = null;
          targetIndexRef.current = null;
        }
      };

      animRafRef.current = window.requestAnimationFrame(step);
    },
    [scrollContainerRef],
  );

  useEffect(() => {
    if (!getScrollTo) {
      return;
    }

    getScrollTo(
      () => (scrollTo: number, behaviour: ScrollBehavior = 'auto') => {
        const container = scrollContainerRef.current;
        const monthsWrap = monthsWrapRef.current;
        if (!container || !monthsWrap) {
          return;
        }
        const innerFlex = container.children[0] as HTMLElement | undefined;
        const currentSidebarWidth =
          (innerFlex?.children[0] as HTMLElement | undefined)?.offsetWidth ||
          sidebarWidth;
        const target = monthsWrap.children[scrollTo] as HTMLElement | undefined;

        if (target) {
          const destination = Math.max(
            target.offsetLeft - currentSidebarWidth,
            0,
          );
          targetIndexRef.current = scrollTo;
          activeLeftIndexRef.current = scrollTo;

          if (behaviour === 'smooth') {
            animateScrollTo(destination);
          } else {
            if (animRafRef.current !== null) {
              window.cancelAnimationFrame(animRafRef.current);
              animRafRef.current = null;
            }
            window.requestAnimationFrame(() => {
              container.scrollLeft = destination;
              targetIndexRef.current = null;
            });
          }
        }
      },
    );
  }, [getScrollTo, scrollContainerRef, animateScrollTo, sidebarWidth]);

  /* Intercept horizontal trackpad wheel events: 1 swipe gesture = 1 month step */
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) {
      return;
    }

    const handleWheel = (ev: WheelEvent) => {
      if (Math.abs(ev.deltaX) <= Math.abs(ev.deltaY)) {
        lastAbsDeltaXRef.current = 0;
        return;
      }

      ev.preventDefault();

      const absDeltaX = Math.abs(ev.deltaX);
      const direction = ev.deltaX > 0 ? 1 : -1;
      const now = performance.now();

      const isAccelerating = absDeltaX > lastAbsDeltaXRef.current + 2;
      const isDirectionChanged =
        direction !== lastDirectionRef.current && lastDirectionRef.current !== 0;

      lastAbsDeltaXRef.current = absDeltaX;

      if (absDeltaX < SWIPE_START_THRESHOLD) {
        return;
      }

      if (!isAccelerating && !isDirectionChanged) {
        return;
      }

      if (now - lastTriggerTimeRef.current < MIN_SWIPE_INTERVAL_MS) {
        return;
      }

      const monthsWrap = monthsWrapRef.current;
      const firstMonth = monthsWrap?.children[0] as HTMLElement | undefined;
      if (!monthsWrap || !firstMonth) {
        return;
      }

      const monthWidth = firstMonth.offsetWidth;
      if (!monthWidth) {
        return;
      }

      lastTriggerTimeRef.current = now;
      lastDirectionRef.current = direction;

      const baseIndex =
        targetIndexRef.current !== null
          ? targetIndexRef.current
          : Math.round(container.scrollLeft / monthWidth);

      const maxIndex = Math.max(monthsWrap.children.length - 1, 0);
      const nextIndex = Math.min(Math.max(baseIndex + direction, 0), maxIndex);

      targetIndexRef.current = nextIndex;
      activeLeftIndexRef.current = nextIndex;
      const targetLeft = nextIndex * monthWidth;

      /* Start smooth scroll animation directly from current position */
      animateScrollTo(targetLeft);
    };

    container.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      container.removeEventListener('wheel', handleWheel);
    };
  }, [scrollContainerRef, animateScrollTo]);

  const onScroll = useCallback(() => {
    if (rafRef.current !== null) {
      return;
    }

    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      const currentTarget = scrollContainerRef.current;
      if (!currentTarget) {
        return;
      }

      const monthsWrap = monthsWrapRef.current;
      const firstMonth = monthsWrap?.children[0] as HTMLElement | undefined;
      if (
        firstMonth &&
        firstMonth.offsetWidth > 0 &&
        animRafRef.current === null
      ) {
        activeLeftIndexRef.current = Math.round(
          currentTarget.scrollLeft / firstMonth.offsetWidth,
        );
      }

      if (onScrollRef && onScrollRef.current) {
        onScrollRef.current(currentTarget);
      }

      if (
        currentTarget.clientWidth + currentTarget.scrollLeft >
        currentTarget.scrollWidth - LOAD_MORE_THRESHOLD
      ) {
        loadMore();
      }
    });
  }, [scrollContainerRef, loadMore, onScrollRef]);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) {
      return;
    }
    container.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => {
      container.removeEventListener('scroll', onScroll);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
      if (animRafRef.current !== null) {
        window.cancelAnimationFrame(animRafRef.current);
      }
    };
  }, [scrollContainerRef, onScroll]);

  /* Exclude the sticky sidebar width from the left intersection boundary */
  const isVisible = useVisibilityObserver(
    useMemo(
      () => ({
        rootMargin: `0px 0px 0px -${sidebarWidth}px`,
        threshold: 0.15,
        root: observerRoot,
      }),
      [observerRoot, sidebarWidth],
    ),
  );

  return React.createElement(
    'div',
      {
        ref: monthsWrapRef,
        style,
        className: classNames(className, styles.slider),
      },
    React.createElement(IsVisibleProvider, { value: isVisible }, children),
  );
}