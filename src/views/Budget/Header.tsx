import React, {
  useMemo,
  Fragment,
  useRef,
  useEffect,
  MutableRefObject,
  useCallback,
} from 'react';
import classNames from 'classnames';
import addMonths from 'date-fns/addMonths';
import format from 'date-fns/format';
import { Header } from '../../components';
import { useVisibleMonths, formatDateKey, useMonths, getToday } from '../../lib';
import styles from './Budget.module.scss';

type Props = {
  onClick: (key: string) => void;
  scrollRef: MutableRefObject<((target: HTMLDivElement) => void) | null>;
  scrollContainerRef?: MutableRefObject<HTMLDivElement | null>;
};

function isHTMLElement(target: EventTarget): target is HTMLElement {
  return typeof (target as any).nodeName === 'string';
}

function isHTMLButtonElement(elm: HTMLElement): elm is HTMLButtonElement {
  return elm.nodeName === 'BUTTON';
}

function findButton(
  target: EventTarget | HTMLElement | null,
): null | HTMLButtonElement {
  if (!target || !isHTMLElement(target)) {
    return null;
  }
  if (isHTMLButtonElement(target)) {
    return target;
  }
  return findButton(target.parentElement);
}

export default function BudgetHeader({
  scrollRef,
  scrollContainerRef,
  onClick,
}: Props) {
  const months: { date: Date; key: string }[] = useMonths();
  const handleClick = useCallback(
    ({ target }: React.MouseEvent<HTMLButtonElement, MouseEvent>) => {
      const button = findButton(target);
      if (button) {
        onClick(button.name);
      }
    },
    [onClick],
  );
  const headerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const updatePosition = (target: HTMLDivElement) => {
      if (headerRef.current === null) {
        return;
      }
      const outer = headerRef.current;
      const inner = headerRef.current.children[0] as HTMLDivElement;
      const innerFlex = target.children[0] as HTMLElement | undefined;
      const sidebar = innerFlex?.children[0] as HTMLElement | undefined;
      const monthsWrap = innerFlex?.children[1] as HTMLElement | undefined;
      const firstChild = monthsWrap?.children[0] as HTMLElement | undefined;

      if (!firstChild || !inner || inner.children.length < 15) {
        return;
      }

      /* Avoid layout thrashing by using offset metrics instead of getBoundingClientRect() */
      const sidebarWidth = sidebar?.offsetWidth || 0;
      const scrollViewWidth = Math.max(target.clientWidth - sidebarWidth, 0);
      const scrollItemWidth = firstChild.offsetWidth;
      if (!scrollItemWidth) {
        return;
      }

      const visibleItems = scrollViewWidth / scrollItemWidth;
      const scrolled = target.scrollLeft / scrollItemWidth;
      const outerWidth = outer.clientWidth;

      const firstMonth = inner.children[1] as HTMLSpanElement;
      const oneYearLater = inner.children[14] as HTMLSpanElement;
      const oneYearWidth = oneYearLater.offsetLeft - firstMonth.offsetLeft;
      const oneMonthWidth = oneYearWidth / 12;

      const offsetX = Math.max(
        oneMonthWidth * scrolled -
          outerWidth / 2 +
          oneMonthWidth +
          (oneMonthWidth / 2) * (visibleItems - 1),
        0,
      );

      /* GPU-accelerated translation instead of layout-triggering 'left' property */
      inner.style.transform = `translate3d(-${offsetX}px, 0, 0)`;
    };

    scrollRef.current = updatePosition;

    /* Recalculate header offset smoothly on window resize */
    const container = scrollContainerRef?.current;
    if (!container) {
      return;
    }

    const resizeObserver = new ResizeObserver(() => {
      updatePosition(container);
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
    };
  }, [scrollRef, scrollContainerRef]);

  const moreMonths = useMemo(() => {
    if (!months.length) {
      return [];
    }
    let add = addMonths(months[months.length - 1].date, 1);
    return months.concat(
      Array(13)
        .fill('')
        .map(() => {
          const more = {
            date: add,
            key: formatDateKey(add),
          };
          add = addMonths(add, 1);
          return more;
        }),
    );
  }, [months]);

  const visibleMonthKeys = useVisibleMonths();

  if (!moreMonths.length) {
    return <Header />;
  }

  const first = moreMonths[0].date;

  return (
    <Header>
      <div className={styles.monthList} ref={headerRef}>
        <div className={styles.monthListInner}>
          {moreMonths.map(({ date, key }) => (
            <Fragment key={key}>
              {date === first || date.getMonth() === 0 ? (
                <span
                  className={classNames(
                    styles.monthListEntry,
                    styles.monthListEntryYear,
                  )}
                >
                  {format(date, 'yyyy')}
                </span>
              ) : null}
              <button
                name={key}
                className={classNames(
                  styles.monthListEntry,
                  visibleMonthKeys.has(key) &&
                    styles.currentMonthListEntry,
                )}
                onClick={handleClick}
              >
                {format(date, 'MMM')}
              </button>
            </Fragment>
          ))}
        </div>
      </div>
      <button
        name={formatDateKey(getToday())}
        className={styles.todayButton}
        onClick={handleClick}
      >
        Today
      </button>
    </Header>
  );
}
