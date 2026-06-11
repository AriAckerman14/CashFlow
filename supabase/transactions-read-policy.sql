drop policy if exists "Allow public read transactions" on transactions;

create policy "Allow public read transactions"
on transactions
for select
to anon
using (true);
