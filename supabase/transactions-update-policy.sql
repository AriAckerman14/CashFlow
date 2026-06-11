drop policy if exists "Allow public update transactions" on transactions;

create policy "Allow public update transactions"
on transactions
for update
to anon
using (true)
with check (
  type in ('income', 'expense')
  and amount > 0
);
