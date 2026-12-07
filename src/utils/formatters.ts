import { Moneda } from '../types/domain';

/**
 * Formatea cualquier número entero con puntos como separador de miles (ej: 6210 -> "6.210", 3465504 -> "3.465.504")
 */
export function formatThousands(value: number | undefined | null): string {
  const rawNum = typeof value === 'number' && !isNaN(value) ? value : 0;
  const rounded = Math.round(rawNum);
  const safeVal = Object.is(rounded, -0) ? 0 : rounded;
  const sign = safeVal < 0 ? '-' : '';
  const absFormatted = Math.abs(safeVal)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}${absFormatted}`;
}

/**
 * Formatea un monto según el locale y reglas financieras de Paraguay (es-PY)
 * PYG: Gs. 1.250.000 (sin decimales, siempre con punto separador de miles)
 * USD: US$ 1,250.00 (dos decimales)
 */
export function formatMoney(
  value: number | undefined | null,
  currency: Moneda = 'PYG',
  showSymbol: boolean = true
): string {
  const rawNum = typeof value === 'number' && !isNaN(value) ? value : 0;
  const num = Object.is(rawNum, -0) || Math.abs(rawNum) < 0.0001 ? 0 : rawNum;

  if (currency === 'PYG') {
    const formatted = formatThousands(num);
    return showSymbol ? `Gs. ${formatted}` : formatted;
  }

  // USD
  const sign = num < 0 ? '-' : '';
  const absVal = Math.abs(num);
  const [intPart, decPart] = absVal.toFixed(2).split('.');
  const intWithCommas = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const formatted = `${sign}${intWithCommas}.${decPart}`;
  return showSymbol ? `US$ ${formatted}` : formatted;
}

/**
 * Convierte un monto a PYG según la tasa de cotización actual
 */
export function toPYG(amount: number, currency: Moneda, exchangeRate: number): number {
  if (currency === 'PYG') return amount;
  return Math.round(amount * (exchangeRate || 7500));
}

/**
 * Convierte un texto tipeado de monto a número float/int limpio.
 * En PYG los puntos o comas son separadores de miles.
 * En USD el punto es separador decimal y las comas son de miles.
 */
export function parseAmountInput(text: string, currency: Moneda = 'PYG'): number {
  if (!text) return 0;

  if (currency === 'PYG') {
    const digitsOnly = text.replace(/[^0-9]/g, '');
    const parsed = parseInt(digitsOnly, 10);
    return isNaN(parsed) ? 0 : parsed;
  }

  // USD: permitir coma o punto como separador decimal
  const hasDot = text.includes('.');
  const normalized = hasDot ? text.replace(/,/g, '') : text.replace(/,/g, '.');
  const cleaned = normalized.replace(/[^0-9.]/g, '');
  const parts = cleaned.split('.');
  const safeStr = parts.length > 1 ? `${parts[0]}.${parts.slice(1).join('')}` : parts[0];
  const parsed = parseFloat(safeStr);
  return isNaN(parsed) ? 0 : parsed;
}

/**
 * Formatea un string numérico mientras el usuario escribe (máscara en vivo de separador de miles)
 * PYG: "1640250" -> "1.640.250"
 * USD: "1250.5" -> "1,250.5"
 */
export function formatAmountInputLive(text: string, currency: Moneda = 'PYG'): string {
  if (!text) return '';

  if (currency === 'PYG') {
    const digits = text.replace(/[^0-9]/g, '').replace(/^0+(?=\d)/, '');
    if (!digits) return '';
    return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  // USD: permitir dígitos y un único separador decimal (. o ,)
  const clean = text.replace(/,/g, '.').replace(/[^0-9.]/g, '');
  if (!clean) return '';

  const parts = clean.split('.');
  const intPart = parts[0].replace(/^0+(?=\d)/, '') || (parts.length > 1 ? '0' : '');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  if (parts.length > 1) {
    const decPart = parts[1].slice(0, 2);
    return `${formattedInt}.${decPart}`;
  }

  return formattedInt;
}

