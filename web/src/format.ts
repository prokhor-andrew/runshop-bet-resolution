const gbp = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 });
const gbpPence = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' });

export const money = (n: number | null | undefined, pence = false) =>
  n == null ? '-' : (pence ? gbpPence : gbp).format(n);

export const signedMoney = (n: number | null | undefined) => (n == null ? '-' : `${n > 0 ? '+' : ''}${money(n)}`);

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });
