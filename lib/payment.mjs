export function withPayment(row) {
  const paid = Math.round(Number(row.paid || 0) * 100);
  const total = Math.round(Number(row.total) * 100);
  const payment = row.status === 'void' ? 'void'
    : paid >= total ? 'paid' : paid > 0 ? 'partial' : 'unpaid';
  const balanceSatang = row.status === 'active' && !row.unit_only ? Math.max(0, total - paid) : 0;
  return { ...row, payment, balanceSatang };
}
