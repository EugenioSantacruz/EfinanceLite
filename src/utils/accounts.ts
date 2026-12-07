/**
 * Utilidades de clasificación de cuentas sincronizadas con ReadServices.gs e Index.html.
 * Evita comparaciones estrictas (===) cuando en Google Sheets el tipo puede ser
 * 'Tarjeta Crédito', 'Tarjeta de Crédito', 'Efectivo / Billetera', 'Banco', 'Préstamo', etc.
 */

export function isTarjetaCredito(tipo?: string): boolean {
  const t = (tipo || '').toLowerCase();
  return t.includes('tarjeta') && !t.includes('débito') && !t.includes('debito');
}

export function isPrestamo(tipo?: string): boolean {
  const t = (tipo || '').toLowerCase();
  return t.includes('préstamo') || t.includes('prestamo') || t.includes('pasivo');
}

export function isLiquidez(tipo?: string): boolean {
  if (!tipo) return false;
  return !isTarjetaCredito(tipo) && !isPrestamo(tipo);
}

