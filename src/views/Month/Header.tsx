import React, { FC } from 'react';
import { useRegisterHeader } from '../../lib';
import styles from './Month.module.scss';

type Props = {
  visible?: boolean;
};

const Header: FC<Props> = ({ children, visible = true }) => {
  const registerHeader = useRegisterHeader(visible);

  return (
    <header className={styles.header}>
      <div ref={registerHeader}>
        {children}
        <hr className={styles.headerBorder} />
      </div>
    </header>
  );
};

export default Header;
