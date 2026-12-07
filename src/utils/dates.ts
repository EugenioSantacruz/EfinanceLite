import { Movimiento } from '../types/domain';

export function parseDate(dateStr: string): Date {
  if (!dateStr) return new Date();
  const trimmed = String(dateStr).trim();

  // ISO completo con hora/zona (ej: 2026-12-07T02:00:00Z) -> respetar zona horaria local
  if (/^\d{4}-\d{2}-\d{2}T/.test(trimmed)) {
    const parsedIso = new Date(trimmed);
    if (!isNaN(parsedIso.getTime())) return parsedIso;
  }

  // Soporte para ISO YYYY-MM-DD en hora local (evita desfase de -1 día por UTC-3)
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    return new Date(
      parseInt(isoMatch[1], 10),
      parseInt(isoMatch[2], 10) - 1,
      parseInt(isoMatch[3], 10)
    );
  }

  // Soporte para DD/MM/YYYY o DD-MM-YYYY
  const dmyMatch = trimmed.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmyMatch) {
    return new Date(
      parseInt(dmyMatch[3], 10),
      parseInt(dmyMatch[2], 10) - 1,
      parseInt(dmyMatch[1], 10)
    );
  }

  const parsed = new Date(trimmed);
  return isNaN(parsed.getTime()) ? new Date() : parsed;
}

export function formatDateLabel(dateStr: string): string {
  const targetDate = parseDate(dateStr);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  const isSameDay = (d1: Date, d2: Date) =>
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate();

  if (isSameDay(targetDate, today)) {
    return 'Hoy';
  }
  if (isSameDay(targetDate, yesterday)) {
    return 'Ayer';
  }

  // Formato: "14 nov" o "14 nov 2026"
  const day = targetDate.getDate();
  const monthNames = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const month = monthNames[targetDate.getMonth()];
  const isCurrentYear = targetDate.getFullYear() === today.getFullYear();

  return isCurrentYear ? `${day} ${month}` : `${day} ${month} ${targetDate.getFullYear()}`;
}

export function groupByDate<T extends { fecha: string }>(items: T[]): Record<string, T[]> {
  const groups: Record<string, T[]> = {};

  for (const item of items) {
    const label = formatDateLabel(item.fecha);
    if (!groups[label]) {
      groups[label] = [];
    }
    groups[label].push(item);
  }

  return groups;
}

export function getTodayISODate(): string {
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const dd = String(today.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Formatea cualquier fecha ("yyyy-mm-dd", "dd/mm/yyyy" o Date) a "dd-mm-aaaa"
 * para visualización uniforme en toda la aplicación.
 */
export function formatDateDMY(dateStr?: string | null): string {
  if (!dateStr) return '';
  const trimmed = String(dateStr).trim();

  // Si ya viene en formato YYYY-MM-DD (o YYYY-MM-DDTHH:mm:ss)
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return `${isoMatch[3]}-${isoMatch[2]}-${isoMatch[1]}`;
  }

  // Si viene con barras DD/MM/YYYY
  const slashMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (slashMatch) {
    const dd = slashMatch[1].padStart(2, '0');
    const mm = slashMatch[2].padStart(2, '0');
    return `${dd}-${mm}-${slashMatch[3]}`;
  }

  // Fallback con Date
  const parsed = parseDate(trimmed);
  if (!isNaN(parsed.getTime())) {
    const dd = String(parsed.getDate()).padStart(2, '0');
    const mm = String(parsed.getMonth() + 1).padStart(2, '0');
    const yyyy = parsed.getFullYear();
    return `${dd}-${mm}-${yyyy}`;
  }

  return trimmed;
}

