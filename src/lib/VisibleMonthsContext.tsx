import React, {
  useContext,
  createContext,
  FC,
  useState,
  useCallback,
} from 'react';

type VisibleMonthSetter = (monthKey: string) => () => void;
const EMPTY_SET = new Set<string>();
const VisibleMonthsContext = createContext<Set<string>>(EMPTY_SET);
const SetVisibleMonthsContext = createContext<null | VisibleMonthSetter>(null);

export const VisibleMothContextProvider: FC = ({ children }) => {
  const [visibleMonths, setVisibleMonths] = useState<Set<string>>(EMPTY_SET);
  const setVisibleMonth: VisibleMonthSetter = useCallback((monthKey: string) => {
    setVisibleMonths((existing) => {
      if (existing.has(monthKey)) return existing;
      const next = new Set(existing);
      next.add(monthKey);
      return next;
    });
    return () => {
      setVisibleMonths((existing) => {
        if (!existing.has(monthKey)) return existing;
        const next = new Set(existing);
        next.delete(monthKey);
        return next;
      });
    };
  }, []);
  return (
    <SetVisibleMonthsContext.Provider value={setVisibleMonth}>
      <VisibleMonthsContext.Provider value={visibleMonths}>
        {children}
      </VisibleMonthsContext.Provider>
    </SetVisibleMonthsContext.Provider>
  );
};

export function useSetVisibleMonth() {
  const setter = useContext(SetVisibleMonthsContext);
  if (!setter) {
    throw new Error(
      'Unexpected use of useSetVisibleMonth outside of VisibleMothContextProvider',
    );
  }
  return setter;
}

export function useVisibleMonths() {
  const months = useContext(VisibleMonthsContext);
  if (!months) {
    throw new Error(
      'Unexpected use of useVisibleMonths outside of VisibleMothContextProvider',
    );
  }
  return months;
}
