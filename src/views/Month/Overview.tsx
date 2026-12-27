import React, { useEffect, useState, memo } from 'react';
import cx from 'classnames';
import classNames from 'classnames';
import format from 'date-fns/format';
import subMonths from 'date-fns/subMonths';
import styles from './Month.module.scss';
import { Props as CommonProps } from './Types';
import { MonthData, DetailedMonthData } from '../../budget';

function ListItem({
  amount,
  title,
  className,
}: {
  amount: string;
  title: string;
  className?: string;
}) {
  return (
    <li aria-label={`${amount} ${title}`} className={className}>
      <span>{amount}</span>
      <span>{title}</span>
    </li>
  );
}

type Props = {
  month: MonthData;
  data?: DetailedMonthData;
  canCopyFromPrevMonth?: boolean;
  onCopyFromPrevMonth?: () => void;
  canResetBudgets?: boolean;
  onResetBudgets?: () => void;
} & Pick<CommonProps, 'numberFormatter'>;

function Overview({
  month: { name, date },
  data,
  numberFormatter,
  canCopyFromPrevMonth,
  onCopyFromPrevMonth,
  canResetBudgets,
  onResetBudgets,
}: Props) {
  const budgetClasses = data
    ? classNames(
      data.toBudget !== 0 && styles.bigBudget,
      data.toBudget < 0 && styles.negative,
    )
    : '';
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const i = setTimeout(() => setVisible(Boolean(data)), 50);
    return () => clearTimeout(i);
  }, [data]);

  const prevMonthName = format(subMonths(date, 1), 'MMM');

  return (
    <div>
      <h3 className={styles.title}>{name}</h3>
      {data && (
        <>
          <ul
            className={cx(
              styles.headTable,
              visible && styles.headTableVisible,
              data.uncategorized.amount === 0 && styles.headTableNoUncategorized,
            )}
          >
            <ListItem
              amount={numberFormatter.format(data.availableThisMonth.amount)}
              title="Available Funds"
            />
            <ListItem
              amount={numberFormatter.format(data.overspendPrevMonth)}
              title={`Overspend in ${prevMonthName}`}
            />
            {data.uncategorized.amount !== 0 && (
              <ListItem
                amount={numberFormatter.format(data.uncategorized.amount)}
                title="Uncategorized"
              />
            )}
            <ListItem
              amount={numberFormatter.format(
                data.total.budgeted === 0 ? 0 : data.total.budgeted * -1,
              )}
              title="Budgeted"
            />
            <ListItem
              className={budgetClasses}
              amount={numberFormatter.format(data.toBudget)}
              title={data.toBudget >= 0 ? 'To Budget' : 'Overbudgeted'}
            />
          </ul>
          <div className={classNames(styles.budgetTotals)}>
            <div>
              {canCopyFromPrevMonth && onCopyFromPrevMonth && (
                <button
                  type="button"
                  className={styles.headerActionButton}
                  onClick={onCopyFromPrevMonth}
                  data-tooltip={`Copy from ${prevMonthName}`}
                  aria-label={`Copy budgets from ${prevMonthName}`}
                >
                  →
                </button>
              )}
              {canResetBudgets && onResetBudgets && (
                <button
                  type="button"
                  className={classNames(
                    styles.headerActionButton,
                    styles.resetBudgetButton,
                  )}
                  onClick={onResetBudgets}
                  data-tooltip={`Reset ${name} to 0,00`}
                  aria-label={`Reset all budgets in ${name}`}
                >
                  ×
                </button>
              )}
              {' '}
              Budgeted
              <br />
              <span>{numberFormatter.format(data.total.budgeted)}</span>
            </div>
            <div>
              Spend
              <br />
              <span>{numberFormatter.format(data.total.spend)}</span>
            </div>
            <div>
              Balance
              <br />
              <span>{numberFormatter.format(data.total.balance)}</span>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default memo(Overview);
