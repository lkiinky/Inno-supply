import { tx } from '@/lib/db';

const TABLES = ['items', 'customers', 'sales', 'sale_items', 'receipts', 'receipt_items', 'billings', 'certificates', 'stock_moves', 'salespeople', 'leads', 'doc_seq'];

export async function exportBackup() {
  return tx(async q=>{
    await q('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
    const tables={};
    for (const name of TABLES) tables[name]=await q('SELECT * FROM '+name+' ORDER BY 1');
    return {app:'inno-supply',exported_at:new Date().toISOString(),tables};
  });
}
