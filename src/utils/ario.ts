export function formatARIO(mario: string | number | undefined) {
  if (mario === undefined || mario === null || mario === '') return '-';

  const value = typeof mario === 'string' ? Number(mario) : mario;
  if (!Number.isFinite(value) || value <= 0) return '-';

  const ario = value / 1e6;
  return `${ario.toLocaleString(undefined, {
    minimumFractionDigits: ario < 1 ? 2 : 6,
    maximumFractionDigits: ario < 1 ? 2 : 6,
  })} ARIO`;
}

export function solanaAddressUrl(address: string) {
  return `https://explorer.solana.com/address/${address}`;
}

export function solanaTokenUrl(address: string) {
  return `https://explorer.solana.com/address/${address}`;
}
