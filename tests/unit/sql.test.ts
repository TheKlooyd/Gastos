import { readFileSync } from 'node:fs'
import { it, expect } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
it('ejecuta el contrato original con roles anónimo, sin perfil y dos miembros en PostgreSQL local', async () => {
  const db = new PGlite()
  const [a, b, c] = [1, 2, 3].map(
    (i) => '00000000-0000-4000-8000-00000000000' + i,
  )
  try {
    await db.exec(`
 create role anon; create role authenticated;
 create schema auth;
 create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$
 select current_setting('test.uid',true)::uuid $$;
 grant usage on schema auth to authenticated;
 insert into auth.users values ('${a}'),('${b}'),('${c}');
 `)
    await db.exec(readFileSync('docs/gastos_schema_mvp.sql', 'utf8'))
    await db.exec(`
 insert into profiles(id,display_name) values ('${a}','A'),('${b}','B');
 set role authenticated; set test.uid='${a}';
 insert into accounts(name,owner_id,opening_balance) values ('Caja','${a}',100);
 insert into movements(kind,amount,description,source_account_id,category_id,paid_by,expense_scope)
 select 'expense',7.25,'Gasto',accounts.id,categories.id,'${a}','shared'
 from accounts,categories where categories.name='Hogar';
 `)
    const read = async (sql: string) => (await db.query(sql)).rows
    expect(await read('select balance::text from account_balances')).toEqual([
      { balance: '92.75' },
    ])
    await expect(read(`update movements set paid_by='${b}'`)).rejects.toThrow(
      /pagador/,
    )
    await expect(read(`update accounts set owner_id='${b}'`)).rejects.toThrow(
      /permission/,
    )
    await expect(
      read(`update movements set created_by='${b}'`),
    ).rejects.toThrow(/permission/)
    await db.exec(`set test.uid='${b}'`)
    expect(await read('select * from profiles')).toHaveLength(2)
    expect(await read('select * from movements')).toHaveLength(1)
    expect(await read('select balance::text from account_balances')).toEqual([
      { balance: '92.75' },
    ])
    expect(await read('delete from movements returning id')).toHaveLength(0)
    expect(
      await read('update movements set amount=1 returning id'),
    ).toHaveLength(0)
    expect(
      await read('update accounts set active=false returning id'),
    ).toHaveLength(0)
    expect(
      await read("update profiles set display_name='Propio' returning id"),
    ).toEqual([{ id: b }])
    await db.exec(`set test.uid='${c}'`)
    for (const table of [
      'profiles',
      'categories',
      'accounts',
      'movements',
      'account_balances',
    ])
      expect(await read('select * from ' + table)).toHaveLength(0)
    await expect(
      read("insert into accounts(name) values ('Otra')"),
    ).rejects.toThrow()
    await db.exec('reset role; set role anon')
    for (const table of [
      'profiles',
      'categories',
      'accounts',
      'movements',
      'account_balances',
    ])
      await expect(read('select * from ' + table)).rejects.toThrow(/permission/)
    await db.exec(
      `reset role; set role authenticated; set test.uid='${a}';update movements set amount=9`,
    )
    expect(await read('select balance::text from account_balances')).toEqual([
      { balance: '91.00' },
    ])
    await db.exec('delete from movements')
    expect(await read('select balance::text from account_balances')).toEqual([
      { balance: '100.00' },
    ])
  } finally {
    await db.close()
  }
}, 30000)
