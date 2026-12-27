import React, {
  useRef,
  useEffect,
  useState,
  useMemo,
  useCallback,
  memo,
} from 'react';
import {
  useIsVisible,
  useSetVisibleMonth,
  MonthContextProvider,
} from '../../lib';
import { ConfirmDialog } from '../../components';
import Header from './Header';
import Overview from './Overview';
import Categories from './Categories';
import { Props } from './Types';
import styles from './Month.module.scss';
import useActions from './useActions';
import format from 'date-fns/format';

/* Keep recently viewed months mounted briefly to avoid flicker when swiping back,
   then release their DOM/memory once scrolled far out of view */
const UNMOUNT_DELAY_MS = 2500;

function MonthContainer(props: Props) {
  const { date, month, prevMonth, numberFormatter, collapsedCategories } = props;
  const isVisible = useIsVisible();
  const setVisibleMonth = useSetVisibleMonth();
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);
  const [shouldRenderContent, setShouldRenderContent] = useState(false);
  const [isResetDialogOpen, setIsResetDialogOpen] = useState(false);
  const [copiedCategoryIds, setCopiedCategoryIds] = useState<Set<string>>(
    () => new Set(),
  );

  /* Register section element with the IntersectionObserver */
  useEffect(() => {
    if (!ref.current) {
      return;
    }
    return isVisible(ref.current, setVisible);
  }, [isVisible]);

  /* Update top month indicator immediately when entering/leaving the viewport */
  useEffect(() => {
    if (visible) {
      return setVisibleMonth(month.key);
    }
  }, [month.key, visible, setVisibleMonth]);

  /* Delay unmounting table DOM so swiping back feels instantaneous */
  useEffect(() => {
    if (visible) {
      setShouldRenderContent(true);
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setShouldRenderContent(false);
    }, UNMOUNT_DELAY_MS);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [visible]);

  const { setBudgeted, setBudgetedBatch, toggleRollover } = useActions(props);

  /* Memoize month calculation so unaffected months do not recompute on unrelated renders */
  const data = useMemo(
    () => (shouldRenderContent ? month.get() : undefined),
    [shouldRenderContent, month],
  );

  /* Clear copied indicator only when a category budget is actually changed */
  const handleSetBudgeted = useCallback(
    ({ amount, id }: { amount: number; id: string }) => {
      const currentCategory = data?.categories.find(
        (cat) => !cat.group && cat.uuid === id,
      );
      setBudgeted({ amount, id });

      if (currentCategory && currentCategory.budgeted === amount) {
        return;
      }

      setCopiedCategoryIds((prev) => {
        if (!prev.has(id)) {
          return prev;
        }
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    },
    [data, setBudgeted],
  );

  const stableActions = useMemo(
    () => ({
      setBudgeted: handleSetBudgeted,
      setBudgetedBatch,
      toggleRollover,
    }),
    [handleSetBudgeted, setBudgetedBatch, toggleRollover],
  );

  /* Build lookup map of non-zero budgeted categories from previous month */
  const prevBudgetsMap = useMemo(() => {
    const map = new Map<string, number>();
    if (!prevMonth) {
      return map;
    }
    prevMonth.get().categories.forEach((cat) => {
      if (!cat.group && cat.budgeted !== 0) {
        map.set(cat.uuid, cat.budgeted);
      }
    });
    return map;
  }, [prevMonth]);

  /* Check whether copyable budgets exist (previous month != 0 && current month == 0) */
  const canCopyFromPrevMonth = useMemo(() => {
    if (!data || prevBudgetsMap.size === 0) {
      return false;
    }
    return data.categories.some(
      (cat) => !cat.group && cat.budgeted === 0 && prevBudgetsMap.has(cat.uuid),
    );
  }, [data, prevBudgetsMap]);

  /* Check whether any budgets != 0 are set in the current month */
  const canResetBudgets = useMemo(() => {
    if (!data) {
      return false;
    }
    return data.categories.some((cat) => !cat.group && cat.budgeted !== 0);
  }, [data]);

  /* Copy handler for all categories (including collapsed ones) */
  const handleCopyFromPrevMonth = useCallback(() => {
    if (!data || prevBudgetsMap.size === 0) {
      return;
    }

    const updates: { categoryId: string; amount: number }[] = [];
    data.categories.forEach((cat) => {
      if (!cat.group && cat.budgeted === 0) {
        const prevAmount = prevBudgetsMap.get(cat.uuid);
        if (prevAmount !== undefined && prevAmount !== 0) {
          updates.push({ categoryId: cat.uuid, amount: prevAmount });
        }
      }
    });

    if (updates.length > 0) {
      setBudgetedBatch(updates);
      setCopiedCategoryIds((prev) => {
        const next = new Set(prev);
        updates.forEach(({ categoryId }) => next.add(categoryId));
        return next;
      });
    }
  }, [data, prevBudgetsMap, setBudgetedBatch]);

  /* Open reset confirmation modal */
  const handleOpenResetDialog = useCallback(() => {
    if (!data) {
      return;
    }
    setIsResetDialogOpen(true);
  }, [data]);

  /* Execute reset across all categories (including collapsed ones) */
  const handleConfirmResetBudgets = useCallback(() => {
    setIsResetDialogOpen(false);
    if (!data) {
      return;
    }

    const updates: { categoryId: string; amount: number }[] = [];
    data.categories.forEach((cat) => {
      if (!cat.group && cat.budgeted !== 0) {
        updates.push({ categoryId: cat.uuid, amount: 0 });
      }
    });

    setBudgetedBatch(updates);
    setCopiedCategoryIds(new Set());
  }, [data, setBudgetedBatch]);

  const handleCancelResetBudgets = useCallback(() => {
    setIsResetDialogOpen(false);
  }, []);

  const formattedMonthYear = format(date, 'MMMM yyyy');

  return (
    <MonthContextProvider value={month}>
      <div className={styles.month}>
        <section
          ref={ref}
          className={styles.monthInner}
          aria-label={formattedMonthYear}
        >
          <Header visible={visible}>
            <Overview
              month={month}
              data={data}
              numberFormatter={numberFormatter}
              canCopyFromPrevMonth={canCopyFromPrevMonth}
              onCopyFromPrevMonth={handleCopyFromPrevMonth}
              canResetBudgets={canResetBudgets}
              onResetBudgets={handleOpenResetDialog}
            />
          </Header>
          {data ? (
            <Categories
              month={month}
              date={date}
              monthKey={props.monthKey}
              dispatch={props.dispatch}
              collapsedCategories={collapsedCategories}
              categories={props.categories}
              numberFormatter={numberFormatter}
              budgetCategories={data.categories}
              copiedCategoryIds={copiedCategoryIds}
              actions={stableActions}
            />
          ) : null}
        </section>
      </div>
      <ConfirmDialog
        isOpen={isResetDialogOpen}
        title="Reset Budgets"
        confirmLabel="Reset to 0,00"
        cancelLabel="Cancel"
        danger
        onConfirm={handleConfirmResetBudgets}
        onCancel={handleCancelResetBudgets}
      >
        Reset all budgets in <strong>{formattedMonthYear}</strong> to{' '}
        <strong>0,00</strong>?<br />This will clear all budgeted amounts for this month,
        including collapsed categories.
      </ConfirmDialog>
    </MonthContextProvider>
  );
}

export default memo(MonthContainer);
