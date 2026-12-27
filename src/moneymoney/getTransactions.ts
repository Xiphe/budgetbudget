import { Transaction, TransactionsByAccount } from './Types';
import format from 'date-fns/format';
import { ipcRenderer } from 'electron';
import { createResource, Resource } from '../lib';
import memoizeOne from 'memoize-one';

export type TransactionsResource = Resource<Transaction[]>;

export const filterCurrency = memoizeOne(
  (currency: string, transactions: Transaction[]) =>
    transactions.filter(({ currency: c }) => c === currency),
);

const VALIDATION_CHUNK_SIZE = 2000;

function yieldFrame(): Promise<void> {
  return new Promise((resolve) => window.requestAnimationFrame(() => resolve()));
}

/* Fast structural validation replacing heavy io-ts runtime decoding on thousands of transactions */
async function fastValidateTransactionsByAccount(
  data: unknown,
): Promise<TransactionsByAccount> {
  if (!Array.isArray(data)) {
    throw new Error('Unexpectedly got non-array as transactions data');
  }

  let processedCount = 0;
  for (let i = 0; i < data.length; i++) {
    const accountGroup = data[i];
    if (
      typeof accountGroup !== 'object' ||
      accountGroup === null ||
      !Array.isArray(accountGroup.transactions)
    ) {
      throw new Error(`Invalid account transactions group at index ${i}`);
    }

    const txs = accountGroup.transactions;
    for (let j = 0; j < txs.length; j++) {
      const tx = txs[j];
      if (
        typeof tx === 'object' &&
        tx !== null &&
        (typeof tx.bookingDate === 'number' || typeof tx.bookingDate === 'string')
      ) {
        tx.bookingDate = new Date(tx.bookingDate);
      }
      if (
        typeof tx !== 'object' ||
        tx === null ||
        typeof tx.id !== 'number' ||
        typeof tx.amount !== 'number' ||
        typeof tx.currency !== 'string' ||
        typeof tx.categoryUuid !== 'string' ||
        typeof tx.accountUuid !== 'string' ||
        typeof tx.booked !== 'boolean' ||
        !(tx.bookingDate instanceof Date)
      ) {
        throw new Error(`Invalid transaction shape at account ${i}, index ${j}`);
      }

      processedCount++;
      if (processedCount % VALIDATION_CHUNK_SIZE === 0) {
        await yieldFrame();
      }
    }
  }

  return data as TransactionsByAccount;
}

async function getTransactions(
  accountNumbers: string[],
  startDateTimestamp: number,
): Promise<Transaction[]> {
  if (accountNumbers.length === 0) {
    return [];
  }

  const startDate = format(new Date(startDateTimestamp), 'yyyy-MM-dd');
  const rawResult = await ipcRenderer.invoke(
    'MM_EXPORT_TRANSACTIONS',
    accountNumbers,
    startDate,
  );

  const transactionsByAccount = await fastValidateTransactionsByAccount(rawResult);

  /* Let the loading spinner paint a clean frame before heavy budget calculations begin */
  await yieldFrame();

  return transactionsByAccount.reduce(
    (memo, { transactions }) => memo.concat(transactions),
    [] as Transaction[],
  );
}

export default function getTransactionsResource(
  p: Promise<{
    accounts: string[];
    startDate: number;
  }>,
): TransactionsResource {
  return createResource(async () => {
    const { accounts, startDate } = await p;
    return getTransactions(accounts, startDate);
  });
}
