import React, { MutableRefObject, useCallback, Dispatch, memo } from 'react';
import { Sidebar, Row } from '../../components';
import { Category } from '../../moneymoney';
import styles from './CategorySidebar.module.scss';
import { Action, ACTION_SETTINGS_SET_CATEGORY_COLLAPSED } from '../../budget';
import { mapCategories } from '../../lib';

type Props = {
  categories: Category[];
  innerRef?: MutableRefObject<HTMLDivElement | null>;
  budgetName: string;
  collapsedCategories?: string[];
  dispatch: Dispatch<Action>;
};

function CategorySidebar({
  categories,
  innerRef,
  budgetName,
  collapsedCategories = [],
  dispatch,
}: Props) {
  const showCategory = useCallback(
    (ev: React.MouseEvent<HTMLButtonElement, MouseEvent>) => {
      dispatch({
        type: ACTION_SETTINGS_SET_CATEGORY_COLLAPSED,
        payload: {
          id: ev.currentTarget.name,
          collapsed: false,
        },
      });
    },
    [dispatch],
  );

  const hideCategory = useCallback(
    (ev: React.MouseEvent<HTMLButtonElement, MouseEvent>) => {
      dispatch({
        type: ACTION_SETTINGS_SET_CATEGORY_COLLAPSED,
        payload: {
          id: ev.currentTarget.name,
          collapsed: true,
        },
      });
    },
    [dispatch],
  );

  return (
    <div className={styles.sidebarWrap}>
      <div className={styles.sidebarHeader}>
        <h3>{budgetName}</h3>
      </div>
      <Sidebar innerRef={innerRef} className={styles.categorySidebar}>
        {mapCategories(
          categories,
          collapsedCategories,
          ({ uuid, name, group, indentation, icon }, i, groupClosed) => {
            return (
              <Row
                key={uuid}
                indent={indentation}
                leaf={!group}
                odd={!(i % 2)}
                groupClosed={groupClosed}
                className={styles.row}
              >
                {!group && (
                  <span
                    style={{ backgroundImage: `url(${icon})` }}
                    className={styles.icon}
                  />
                )}
                <span className={styles.title}>{name}</span>
                {group && (
                  <>
                    <span className={styles.spacer} />
                    {collapsedCategories.includes(uuid) ? (
                      <button
                        className={styles.showHide}
                        name={uuid}
                        onClick={showCategory}
                      >
                        Show
                      </button>
                    ) : (
                      <button
                        className={styles.showHide}
                        name={uuid}
                        onClick={hideCategory}
                      >
                        Hide
                      </button>
                    )}
                  </>
                )}
              </Row>
            );
          },
        )}
      </Sidebar>
    </div>
  );
}

export default memo(CategorySidebar);
