import { format, formatDistanceToNow } from 'date-fns';

function toMilliseconds(timestamp: number): number {
  return timestamp < 1e12 ? timestamp * 1000 : timestamp;
}

/** Format a unix timestamp as ISO date YYYY-MM-DD */
export function formatDateISO(timestamp?: number | null): string {
  if (timestamp == null || typeof timestamp !== 'number' || isNaN(timestamp) || timestamp <= 0) {
    return '-';
  }
  return format(new Date(toMilliseconds(timestamp)), 'yyyy-MM-dd');
}

/** Format a date string or timestamp for display as YYYY-MM-DD */
export function formatDateStringISO(value?: string | null): string {
  if (!value) return '-';
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const parsed = Date.parse(value);
  if (isNaN(parsed)) return '-';
  return format(new Date(parsed), 'yyyy-MM-dd');
}

export function formatTimestamp(timestamp: number): string {
  return formatDateISO(timestamp);
}

export function formatTimeAgo(timestamp: number): string {
  const date = new Date(toMilliseconds(timestamp));
  return formatDistanceToNow(date, { addSuffix: true });
}

export function formatAddress(address: string, chars = 5): string {
  if (!address) return '';
  return `${address.slice(0, chars)}...${address.slice(-chars)}`;
}

export function formatNumber(num: number): string {
  return new Intl.NumberFormat().format(num);
}

export function formatCurrency(amount: number): string {
  return `${formatNumber(amount)} AR`;
}