import React, {
  createContext,
  FC,
  useContext,
  useState,
  useCallback,
  useMemo,
  useRef,
} from 'react';

type RegisterHeaderHeight = (
  id: number,
  header: HTMLElement | null,
  isVisible?: boolean,
) => void;
const HeaderHeightContext = createContext<null | RegisterHeaderHeight>(null);

export const HeaderHeightProvider: FC = ({ children }) => {
  const headers = useRef<{ [k: number]: HTMLElement }>({});
  const heights = useRef<Map<HTMLElement, number>>(new Map());
  const visibleSet = useRef<Set<HTMLElement>>(new Set());
  const [height, setHeight] = useState<number>(0);

  const recalculateMax = useCallback(() => {
    let maxH = 0;
    heights.current.forEach((h, elm) => {
      if (visibleSet.current.has(elm) && h > maxH) maxH = h;
    });
    setHeight((prev) => (maxH > 0 && maxH !== prev ? maxH : prev));
  }, []);

  const observer = useMemo(
    () =>
      new ResizeObserver((entries) => {
        requestAnimationFrame(() => {
          for (let i = 0; i < entries.length; i++) {
            heights.current.set(
              entries[i].target as HTMLElement,
              entries[i].contentRect.height,
            );
          }
          recalculateMax();
        });
      }),
    [recalculateMax],
  );
  const registerHeader = useCallback<RegisterHeaderHeight>(
    (id, header, isVisible = true) => {
      if (header === null) {
        const prevElm = headers.current[id];
        if (prevElm) {
          observer.unobserve(prevElm);
          heights.current.delete(prevElm);
          visibleSet.current.delete(prevElm);
          delete headers.current[id];
          recalculateMax();
        }
        return;
      }
      if (headers.current[id] !== header) {
        observer.observe(header);
        headers.current[id] = header;
      }
      if (isVisible) {
        visibleSet.current.add(header);
      } else {
        visibleSet.current.delete(header);
      }
      recalculateMax();
    },
    [headers, observer, recalculateMax],
  );

  return (
    <HeaderHeightContext.Provider value={registerHeader}>
      <div style={{ '--month-header-height': `${height}px` } as any}>
        {children}
      </div>
    </HeaderHeightContext.Provider>
  );
};

let i = 0;
export function useRegisterHeader(isVisible = true) {
  const id = useMemo(() => i++, []);
  const registerHeader = useContext(HeaderHeightContext);
  const callback = useCallback(
    (elm: HTMLElement | null) => {
      registerHeader!(id, elm, isVisible);
    },
    [registerHeader, id, isVisible],
  );
  if (!registerHeader) {
    throw new Error(
      'Can not use useRegisterHeader without HeaderHeightContext.Provider',
    );
  }
  return callback;
}
