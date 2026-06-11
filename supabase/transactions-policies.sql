alter table transactions enable row level security;

create policy "Allow public insert transactions"
on transactions
for insert
to anon
with check (
  type in ('income', 'expense')
  and amount > 0
);
