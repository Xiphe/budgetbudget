import React, { useCallback, useRef, memo } from 'react';
import {
  NumberFormatter,
  useAmountInputProps,
  useMonth,
  useMonths,
  parseBudgetInput,
} from '../../lib';
import styles from './Month.module.scss';

type Props = {
  numberFormatter: NumberFormatter;
  categoryId: string;
  value: number;
  onChange: (ev: { amount: number; id: string }) => void;
};

const HORIZONTAL_SCROLL_DURATION_MS = 380;
let horizontalAnimRaf: number | null = null;

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function animateHorizontalScroll(
  container: HTMLElement,
  targetLeft: number,
  duration = HORIZONTAL_SCROLL_DURATION_MS,
): void {
  if (horizontalAnimRaf !== null) {
    window.cancelAnimationFrame(horizontalAnimRaf);
    horizontalAnimRaf = null;
  }

  const startLeft = container.scrollLeft;
  const distance = targetLeft - startLeft;

  if (Math.abs(distance) < 1) {
    container.scrollLeft = targetLeft;
    return;
  }

  const startTime = performance.now();

  const step = (currentTime: number) => {
    const elapsed = currentTime - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const eased = easeOutCubic(progress);

    container.scrollLeft = startLeft + distance * eased;

    if (progress < 1) {
      horizontalAnimRaf = window.requestAnimationFrame(step);
    } else {
      container.scrollLeft = targetLeft;
      horizontalAnimRaf = null;
    }
  };

  horizontalAnimRaf = window.requestAnimationFrame(step);
}

/* Throttle rapid auto-repeat keystrokes to at most one focus step per animation frame */
let isNavPending = false;
function scheduleNavStep(fn: () => void): void {
  if (isNavPending) {
    return;
  }
  isNavPending = true;
  fn();
  window.requestAnimationFrame(() => {
    isNavPending = false;
  });
}

/* Select text on the next animation frame only if the input still holds focus */
function select({ target }: React.FocusEvent<HTMLInputElement>) {
  window.requestAnimationFrame(() => {
    if (document.activeElement === target) {
      target.select();
    }
  });
}

/* Resolve scrollWrapper and sticky sidebar via direct structural traversal without substring selectors */
function getLayoutContainers(input: HTMLElement): {
  scrollContainer: HTMLElement | null;
  sidebar: HTMLElement | null;
  monthsWrap: HTMLElement | null;
} {
  const monthSection = input.closest('section');
  const monthWrapper = monthSection?.parentElement;
  const monthsWrap = monthWrapper?.parentElement || null;
  const scrollInner = monthsWrap?.parentElement || null;
  const scrollContainer = scrollInner?.parentElement || null;
  const sidebar = (scrollInner?.firstElementChild as HTMLElement) || null;

  return { scrollContainer, sidebar, monthsWrap };
}

/* Batch DOM reads before writes to eliminate layout thrashing during vertical scroll checks */
function ensureInputVerticallyVisible(input: HTMLInputElement): void {
  const { scrollContainer } = getLayoutContainers(input);
  if (!scrollContainer) {
    return;
  }

  const monthSection = input.closest('section');
  const stickyHeader = monthSection?.firstElementChild as HTMLElement | null;

  const containerRect = scrollContainer.getBoundingClientRect();
  const headerBottom = stickyHeader
    ? stickyHeader.getBoundingClientRect().bottom
    : containerRect.top;
  const inputRect = input.getBoundingClientRect();

  const bottomBoundary = containerRect.bottom - 16;

  if (inputRect.top < headerBottom) {
    scrollContainer.scrollTop -= headerBottom - inputRect.top + 4;
  } else if (inputRect.bottom > bottomBoundary) {
    scrollContainer.scrollTop += inputRect.bottom - bottomBoundary + 4;
  }
}

/* Batch DOM reads before writes for both vertical and horizontal scroll adjustments */
function ensureInputVisible(input: HTMLInputElement): void {
  const { scrollContainer, sidebar } = getLayoutContainers(input);
  if (!scrollContainer) {
    return;
  }

  const monthSection = input.closest('section');
  const stickyHeader = monthSection?.firstElementChild as HTMLElement | null;

  /* Read phase */
  const containerRect = scrollContainer.getBoundingClientRect();
  const headerBottom = stickyHeader
    ? stickyHeader.getBoundingClientRect().bottom
    : containerRect.top;
  const sidebarRight = sidebar
    ? sidebar.getBoundingClientRect().right
    : containerRect.left;
  const inputRect = input.getBoundingClientRect();

  const bottomBoundary = containerRect.bottom - 16;
  const rightBoundary = containerRect.right;

  /* Write phase */
  if (inputRect.top < headerBottom) {
    scrollContainer.scrollTop -= headerBottom - inputRect.top + 4;
  } else if (inputRect.bottom > bottomBoundary) {
    scrollContainer.scrollTop += inputRect.bottom - bottomBoundary + 4;
  }

  if (inputRect.left < sidebarRight) {
    scrollContainer.scrollLeft -= sidebarRight - inputRect.left + 8;
  } else if (inputRect.right > rightBoundary) {
    scrollContainer.scrollLeft += inputRect.right - rightBoundary + 8;
  }
}

/* Collapsed categories are omitted by mapCategories, so all mounted category inputs are visible */
function getVisibleInputsIn(root: ParentNode): HTMLInputElement[] {
  return Array.from(root.querySelectorAll('input[data-category-id]'));
}

/* Collect all visible budget inputs inside the current month column */
function getVisibleMonthInputs(target: HTMLInputElement): HTMLInputElement[] {
  const monthSection = target.closest('section');
  return monthSection ? getVisibleInputsIn(monthSection) : [];
}

/* Collect budget inputs only from month columns currently visible in the horizontal viewport */
function getVisibleViewportInputs(
  target: HTMLInputElement,
): HTMLInputElement[] {
  const { scrollContainer, sidebar, monthsWrap } = getLayoutContainers(target);
  if (!scrollContainer || !monthsWrap) {
    return getVisibleMonthInputs(target);
  }

  const sidebarWidth = sidebar ? sidebar.offsetWidth : 0;
  const viewLeft = scrollContainer.scrollLeft + sidebarWidth;
  const viewRight = scrollContainer.scrollLeft + scrollContainer.clientWidth;

  const monthWrappers = monthsWrap.children;
  const visibleInputs: HTMLInputElement[] = [];

  for (let i = 0; i < monthWrappers.length; i++) {
    const wrapper = monthWrappers[i] as HTMLElement;
    const colLeft = wrapper.offsetLeft - sidebarWidth;
    const colRight = colLeft + wrapper.offsetWidth;

    if (colRight > viewLeft + 2 && colLeft < viewRight - 2) {
      const inputs = getVisibleInputsIn(wrapper);
      for (let j = 0; j < inputs.length; j++) {
        visibleInputs.push(inputs[j]);
      }
    }
  }

  return visibleInputs.length > 0
    ? visibleInputs
    : getVisibleMonthInputs(target);
}

/* Trap Tab / Shift+Tab inside visible table cells and wrap between bottom-right and top-left */
function focusNextTableCell(target: HTMLInputElement, direction: 1 | -1): void {
  const visibleInputs = getVisibleViewportInputs(target);
  if (!visibleInputs.length) {
    return;
  }

  const currentIndex = visibleInputs.indexOf(target);
  const nextIndex =
    currentIndex === -1
      ? 0
      : (currentIndex + direction + visibleInputs.length) %
      visibleInputs.length;

  const nextInput = visibleInputs[nextIndex];
  if (nextInput) {
    nextInput.focus({ preventScroll: true });
    ensureInputVisible(nextInput);
  }
}

/* Focus previous or next visible category input within the same month */
function focusAdjacentRowInput(
  target: HTMLInputElement,
  direction: 1 | -1,
): void {
  const inputs = getVisibleMonthInputs(target);
  const currentIndex = inputs.indexOf(target);
  if (currentIndex === -1) {
    return;
  }

  const nextInput = inputs[currentIndex + direction];
  if (nextInput) {
    nextInput.focus({ preventScroll: true });
    ensureInputVisible(nextInput);
  }
}

/* Focus the first or last visible input within the current month column */
function focusBoundaryRowInput(
  target: HTMLInputElement,
  boundary: 'first' | 'last',
): void {
  const inputs = getVisibleMonthInputs(target);
  if (!inputs.length) {
    return;
  }

  const targetInput =
    boundary === 'first' ? inputs[0] : inputs[inputs.length - 1];
  if (targetInput) {
    targetInput.focus({ preventScroll: true });
    ensureInputVisible(targetInput);
  }
}

/* Smoothly scroll target month column into view and focus matching category input without jump */
function focusAdjacentMonthInput(
  target: HTMLInputElement,
  categoryId: string,
  direction: 1 | -1,
): void {
  const monthSection = target.closest('section');
  const monthWrapper = monthSection?.parentElement as HTMLElement | null;
  const { scrollContainer, sidebar } = getLayoutContainers(target);

  /* Trigger InfiniteSlider loadMore if nearing the rightmost loaded month */
  if (
    direction === 1 &&
    scrollContainer &&
    (!monthWrapper?.nextElementSibling ||
      !monthWrapper.nextElementSibling.nextElementSibling)
  ) {
    scrollContainer.scrollLeft += 1;
    scrollContainer.dispatchEvent(new Event('scroll'));
  }

  const resolveAdjacent = () =>
    (direction === 1
      ? monthWrapper?.nextElementSibling
      : monthWrapper?.previousElementSibling) as HTMLElement | null;

  const tryFocus = (attemptsLeft: number) => {
    const adjacentWrapper = resolveAdjacent();
    if (!adjacentWrapper) {
      if (attemptsLeft > 0) {
        window.requestAnimationFrame(() => tryFocus(attemptsLeft - 1));
      }
      return;
    }

    if (scrollContainer && attemptsLeft === 12) {
      const sidebarWidth = sidebar ? sidebar.offsetWidth : 0;
      const viewLeft = scrollContainer.scrollLeft + sidebarWidth;
      const viewRight = scrollContainer.scrollLeft + scrollContainer.clientWidth;

      const colLeft = adjacentWrapper.offsetLeft - sidebarWidth;
      const colRight = colLeft + adjacentWrapper.offsetWidth;

      if (colLeft < viewLeft - 2) {
        animateHorizontalScroll(scrollContainer, Math.max(colLeft, 0));
      } else if (colRight > viewRight + 2) {
        const targetLeft = colRight - (scrollContainer.clientWidth - sidebarWidth);
        animateHorizontalScroll(scrollContainer, Math.max(targetLeft, 0));
      }
    }
    const nextInput = adjacentWrapper.querySelector('input[data-category-id="' + categoryId + '"]') as HTMLInputElement | null;
    if (nextInput) {
      nextInput.focus({ preventScroll: true });
      ensureInputVerticallyVisible(nextInput);
    } else if (attemptsLeft > 0) {
      window.requestAnimationFrame(() => tryFocus(attemptsLeft - 1));
    }
  };
  tryFocus(12);
}
function BudgetInput({
  onChange,
  value,
  numberFormatter,
  categoryId,
}: Props) {
  const currentMonth = useMonth();
  const months = useMonths();
  /* Keep latest months array in a ref so parse callback remains stable across renders */
  const monthsRef = useRef(months);
  monthsRef.current = months;
  const parse = useCallback(
    (val: string) =>
      parseBudgetInput(val, {
        numberFormatter,
        currentMonth,
        months: monthsRef.current,
        categoryId,
      }),
    [numberFormatter, currentMonth, categoryId],
  );
  const handleChange = useCallback(
    (amount: number) => onChange({ amount, id: categoryId }),
    [categoryId, onChange],
  );
  const handleKeyDown = useCallback(
    (ev: React.KeyboardEvent) => {
      const target = ev.target as HTMLInputElement;
      const { code, key, shiftKey, altKey, metaKey, ctrlKey, repeat } =
        ev.nativeEvent;
      if (code === 'NumpadEnter' || key === 'Escape') {
        ev.stopPropagation();
        ev.preventDefault();
        target.blur();
        return;
      }
      /* Keep Tab and Shift+Tab strictly inside the visible budget table cells */
      if (key === 'Tab' && !altKey && !metaKey && !ctrlKey) {
        ev.stopPropagation();
        ev.preventDefault();
        const dir = shiftKey ? -1 : 1;
        if (repeat) {
          scheduleNavStep(() => focusNextTableCell(target, dir));
        } else {
          focusNextTableCell(target, dir);
        }
        return;
      }
      /* Jump to first/last visible category in the month on Cmd+ArrowUp/Down or Home/End */
      if (key === 'Home' || (metaKey && !altKey && key === 'ArrowUp')) {
        focusBoundaryRowInput(target, 'first');
        return;
      }
      if (key === 'End' || (metaKey && !altKey && key === 'ArrowDown')) {
        focusBoundaryRowInput(target, 'last');
        return;
      }
      /* Let global handler process PageUp/PageDown and Option(Alt)+ArrowUp/Down scrolling */
      if (
        key === 'PageUp' ||
        key === 'PageDown' ||
        (altKey && !metaKey && (key === 'ArrowUp' || key === 'ArrowDown'))
      ) {
        return;
      }
      if (code === 'Enter' || key === 'ArrowDown') {
        ev.stopPropagation();
        ev.preventDefault();
        const dir = shiftKey ? -1 : 1;
        if (repeat) {
          scheduleNavStep(() => focusAdjacentRowInput(target, dir));
        } else {
          focusAdjacentRowInput(target, dir);
        }
        return;
      }
      if (key === 'ArrowUp') {
        ev.stopPropagation();
        ev.preventDefault();
        if (repeat) {
          scheduleNavStep(() => focusAdjacentRowInput(target, -1));
        } else {
          focusAdjacentRowInput(target, -1);
        }
        return;
      }
      /* Alt + Left/Right jumps to the same category in the previous/next month */
      if (altKey && (key === 'ArrowLeft' || key === 'ArrowRight')) {
        ev.stopPropagation();
        ev.preventDefault();
        const direction = key === 'ArrowRight' ? 1 : -1;
        if (repeat) {
          scheduleNavStep(() =>
            focusAdjacentMonthInput(target, categoryId, direction),
          );
        } else {
          focusAdjacentMonthInput(target, categoryId, direction);
        }
      }
    },
    [categoryId],
  );
  return React.createElement('input', {
    ...useAmountInputProps({
      numberFormatter,
      value,
      onKeyDown: handleKeyDown,
      parse,
      onChange: handleChange,
    }),
    'data-category-id': categoryId,
    onFocus: select,
    className: styles.budgetInput,
    type: 'string',
  });
}
export default memo(BudgetInput);