export function calculateIncome(transactions) {
  return transactions
    .filter((transaction) => transaction.type === 'income')
    .reduce((totalIncome, transaction) => totalIncome + Number(transaction.amount), 0);
}

export function calculateExpense(transactions) {
  return transactions
    .filter((transaction) => transaction.type === 'expense')
    .reduce((totalExpense, transaction) => totalExpense + Number(transaction.amount), 0);
}

export function calculateBalance(totalIncome, totalExpense) {
  return totalIncome - totalExpense;
}
