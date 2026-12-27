import React, {
  Dispatch,
  useRef,
  useState,
  useCallback,
  useEffect,
  memo,
} from 'react';
import isSameMonth from 'date-fns/isSameMonth';
import differenceInCalendarMonths from 'date-fns/differenceInCalendarMonths';
import { BudgetState, Action, useBudgetData } from '../../budget';
import { Content, InfiniteSlider, ScrollTo } from '../../components';
import {
  HeaderHeightProvider,
  VisibleMothContextProvider,
  getToday,
  MonthsContextProvider,
  NumberFormatter,
  formatDateKey,
} from '../../lib';
import Month from '../Month';
import BudgetHeader from './Header';
import CategorySidebar from '../CategorySidebar/CategorySidebar';
import styles from './Budget.module.scss';
import { MoneyMoneyRes } from '../../moneymoney';

const EMPTY_CATEGORIES: never[] = [];

type Props = {
  state: BudgetState;
  dispatch: Dispatch<Action>;
  moneyMoney: MoneyMoneyRes;
  numberFormatter: NumberFormatter;
};

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

function Budget({
  state,
  dispatch,
  moneyMoney,
  numberFormatter,
}: Props) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const onSliderScrollRef = useRef<((target: HTMLDivElement) => void) | null>(
    null,
  );
  const [scrollTo, setScrollTo] = useState<ScrollTo | null>(null);
  const { months, extendFuture, categories } = useBudgetData(state, moneyMoney);
  const safeCategories = categories || EMPTY_CATEGORIES;

  const handleHeaderMonthClick = useCallback(
    (key: string) => {
      if (!scrollTo) {
        return;
      }
      const index = months.findIndex(({ key: k }) => key === k);
      if (index === -1) {
        const target = new Date(key);
        const last = months[months.length - 1].date;
        const difference = differenceInCalendarMonths(target, last);
        extendFuture(difference + 2);
        window.requestAnimationFrame(() => {
          scrollTo(months.length + difference - 1);
        });
      } else {
        scrollTo(index);
      }
    },
    [months, extendFuture, scrollTo],
  );

  /* Step one month left or right smoothly via keyboard */
  const stepMonth = useCallback(
    (direction: 1 | -1) => {
      const container = scrollContainerRef.current;
      if (!container || !scrollTo) {
        return;
      }
      const innerFlex = container.children[0] as HTMLElement | undefined;
      const monthsWrap = innerFlex?.children[1] as HTMLElement | undefined;
      const firstMonth = monthsWrap?.children[0] as HTMLElement | undefined;
      if (!monthsWrap || !firstMonth || !firstMonth.offsetWidth) {
        return;
      }

      const monthWidth = firstMonth.offsetWidth;
      const currentIndex = Math.round(container.scrollLeft / monthWidth);
      const nextIndex = Math.max(currentIndex + direction, 0);

      if (nextIndex >= months.length - 2) {
        extendFuture(12);
      }
      scrollTo(nextIndex, 'smooth');
    },
    [scrollTo, months.length, extendFuture],
  );

  /* Scroll vertically to top, bottom, by one viewport page, or by single row step */
  const scrollVertical = useCallback(
    (mode: 'top' | 'bottom' | 'pageUp' | 'pageDown' | 'stepUp' | 'stepDown') => {
      const container = scrollContainerRef.current;
      if (!container) {
        return;
      }

      const pageStep = Math.max(container.clientHeight * 0.8, 120);
      const firstRow = container.querySelector<HTMLElement>('[data-row]');
      const rowStep = firstRow?.offsetHeight || 36;

      switch (mode) {
        case 'top':
          container.scrollTo({ top: 0, behavior: 'smooth' });
          break;
        case 'bottom':
          container.scrollTo({
            top: container.scrollHeight,
            behavior: 'smooth',
          });
          break;
        case 'pageUp':
          container.scrollBy({ top: -pageStep, behavior: 'smooth' });
          break;
        case 'pageDown':
          container.scrollBy({ top: pageStep, behavior: 'smooth' });
          break;
        case 'stepUp':
          container.scrollBy({ top: -rowStep, behavior: 'auto' });
          break;
        case 'stepDown':
          container.scrollBy({ top: rowStep, behavior: 'auto' });
          break;
      }
    },
    [],
  );

  /* Store latest keyboard callbacks in a ref so the global listener attaches only once */
  const keyHandlersRef = useRef({
    handleHeaderMonthClick,
    stepMonth,
    scrollVertical,
  });
  keyHandlersRef.current = {
    handleHeaderMonthClick,
    stepMonth,
    scrollVertical,
  };

  useEffect(() => {
    const handleKeyDown = (ev: KeyboardEvent) => {
      const inInput = isEditableElement(ev.target);
      const {
        handleHeaderMonthClick: goToMonth,
        stepMonth: moveMonth,
        scrollVertical: moveVertical,
      } = keyHandlersRef.current;

      /* Jump to Today on Cmd+T (always) or plain 't' (when outside inputs) */
      if (
        (ev.key === 't' || ev.key === 'T') &&
        ((ev.metaKey && !ev.ctrlKey && !ev.altKey) ||
          (!inInput && !ev.metaKey && !ev.ctrlKey && !ev.altKey))
      ) {
        ev.preventDefault();
        goToMonth(formatDateKey(getToday()));
        return;
      }

      /* Vertical jump to top/bottom via Cmd+ArrowUp/Down or Home/End */
      if (
        ev.key === 'Home' ||
        (ev.metaKey && !ev.altKey && ev.key === 'ArrowUp')
      ) {
        ev.preventDefault();
        moveVertical('top');
        return;
      }

      if (
        ev.key === 'End' ||
        (ev.metaKey && !ev.altKey && ev.key === 'ArrowDown')
      ) {
        ev.preventDefault();
        moveVertical('bottom');
        return;
      }

      /* Vertical page scroll via PageUp/PageDown or Option(Alt)+ArrowUp/Down */
      if (
        ev.key === 'PageUp' ||
        (ev.altKey && !ev.metaKey && ev.key === 'ArrowUp')
      ) {
        ev.preventDefault();
        moveVertical('pageUp');
        return;
      }

      if (
        ev.key === 'PageDown' ||
        (ev.altKey && !ev.metaKey && ev.key === 'ArrowDown')
      ) {
        ev.preventDefault();
        moveVertical('pageDown');
        return;
      }

      /* Plain ArrowUp/ArrowDown when outside inputs scrolls the table vertically */
      if (!inInput && !ev.metaKey && !ev.ctrlKey && !ev.altKey) {
        if (ev.key === 'ArrowUp') {
          ev.preventDefault();
          moveVertical('stepUp');
          return;
        }
        if (ev.key === 'ArrowDown') {
          ev.preventDefault();
          moveVertical('stepDown');
          return;
        }
      }

      /* Navigate months via Alt+ArrowLeft/Right (always) or ArrowLeft/Right (outside inputs) */
      if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') {
        if (ev.altKey || (!inInput && !ev.metaKey && !ev.ctrlKey)) {
          ev.preventDefault();
          moveMonth(ev.key === 'ArrowRight' ? 1 : -1);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (scrollTo) {
      const today = getToday();
      const todayIndex = months.findIndex(({ date }) => isSameMonth(today, date));
      if (todayIndex !== -1) {
        /* Place previous month on the left so current month sits on the right (2-col) or center (3-col) */
        scrollTo(Math.max(todayIndex - 1, 0), 'auto');
      }
    }
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, [scrollTo]);

  const loadMore = useCallback(() => {
    extendFuture(12);
  }, [extendFuture]);

  return (
    <MonthsContextProvider value={months}>
      <VisibleMothContextProvider>
        <HeaderHeightProvider>
          <Content
            header={
              <BudgetHeader
                onClick={handleHeaderMonthClick}
                scrollRef={onSliderScrollRef}
                scrollContainerRef={scrollContainerRef}
              />
            }
          >
            <div ref={scrollContainerRef} className={styles.scrollWrapper}>
              <div className={styles.scrollInner}>
                <CategorySidebar
                  budgetName={state.name}
                  dispatch={dispatch}
                  collapsedCategories={state.settings.collapsedCategories}
                  categories={safeCategories}
                />
                <InfiniteSlider
                  innerRef={scrollContainerRef}
                  onScrollRef={onSliderScrollRef}
                  className={styles.budgetSlider}
                  loadMore={loadMore}
                  getScrollTo={setScrollTo}
                >
                  {months.map((month, idx) => (
                    <Month
                      key={month.key}
                      monthKey={month.key}
                      date={month.date}
                      dispatch={dispatch}
                      collapsedCategories={state.settings.collapsedCategories}
                      month={month}
                      prevMonth={idx > 0 ? months[idx - 1] : undefined}
                      categories={safeCategories}
                      numberFormatter={numberFormatter}
                    />
                  ))}
                </InfiniteSlider>
              </div>
            </div>
          </Content>
        </HeaderHeightProvider>
      </VisibleMothContextProvider>
    </MonthsContextProvider>
  );
}

export default memo(Budget);
