drop policy if exists "Allow public delete transactions" on transactions;

create policy "Allow public delete transactions"
on transactions
for delete
to anon
using (true);
