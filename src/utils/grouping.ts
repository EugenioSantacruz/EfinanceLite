import { Cuenta, Categoria } from '../types/domain';
import { EntidadAgrupadaV2 } from '../types/efinanceV2';
import { PickerItem, PickerSection } from '../components/ui/BottomSheetPicker';
import { isTarjetaCredito } from './accounts';
import { formatMoney } from './formatters';
import { getAccountIcon, getCategoryIcon } from './icons';

/**
 * Infers the parent financial entity name for an account when V2 entity data
 * is unavailable or incomplete.
 */
export function inferEntityName(cuenta: Cuenta, v2Map?: Map<string, string>): string {
  const fromV2 = v2Map?.get(cuenta.id);
  if (fromV2) return fromV2;
  if (cuenta.banco && cuenta.banco.trim()) return cuenta.banco.trim();

  const n = (cuenta.nombre || '').toLowerCase();
  if (n.includes('continental')) return 'Banco Continental';
  if (n.includes('basa')) return 'Banco Basa';
  if (n.includes('ueno')) return 'Ueno Bank';
  if (n.includes('universitaria') || n.includes('panal') || n.includes('cabal')) {
    return 'Cooperativa Universitaria';
  }
  if (n.includes('eko') || n.includes('familiar')) return 'Banco Familiar (Eko)';
  if (n.includes('juan hermano')) return 'Préstamo Familiar';
  if (
    n.includes('efectivo') ||
    n.includes('billetera') ||
    n.includes('caja') ||
    n.includes('dolar') ||
    n.includes('dólar') ||
    (cuenta.tipo || '').toLowerCase().includes('efectivo')
  ) {
    return 'Caja Física / Efectivo';
  }
  return cuenta.tipo || 'Otras Cuentas';
}

/**
 * Groups accounts into PickerSection[] organized by financial entity -> products.
 */
export function groupAccountsByEntity(
  cuentas: Cuenta[],
  entidadesV2?: EntidadAgrupadaV2[]
): PickerSection[] {
  const v2Map = new Map<string, string>();
  const entityOrder: string[] = [];

  (entidadesV2 || []).forEach((ent) => {
    if (!entityOrder.includes(ent.nombre)) {
      entityOrder.push(ent.nombre);
    }
    (ent.productos || []).forEach((p) => {
      v2Map.set(p.idCuenta, ent.nombre);
    });
  });

  const grouped = new Map<string, PickerItem[]>();

  cuentas.forEach((c) => {
    const entityName = inferEntityName(c, v2Map);
    const balanceLabel = isTarjetaCredito(c.tipo)
      ? c.creditoDisponible !== undefined
        ? `Disp: ${formatMoney(c.creditoDisponible, 'PYG')}`
        : `Disp: ${formatMoney(
            Math.max(0, (c.limiteCredito || 0) - Math.abs(Math.min(0, c.saldo))),
            c.moneda
          )}`
      : `Saldo: ${formatMoney(c.saldo, c.moneda)}`;

    const item: PickerItem = {
      id: c.id,
      title: c.nombre,
      subtitle: `${c.tipo} • ${balanceLabel}`,
      rightSubtext: c.moneda,
      lucideIcon: getAccountIcon(c.tipo),
    };

    const list = grouped.get(entityName) || [];
    list.push(item);
    grouped.set(entityName, list);
  });

  const orderedNames = [
    ...entityOrder.filter((name) => grouped.has(name)),
    ...Array.from(grouped.keys()).filter((name) => !entityOrder.includes(name)),
  ];

  return orderedNames.map((name) => {
    const items = grouped.get(name) || [];
    return {
      id: `ent-${name}`,
      title: name,
      subtitle: `${items.length} ${items.length === 1 ? 'producto' : 'productos'}`,
      items,
    };
  });
}

/**
 * Groups categories into PickerSection[] organized by Macro -> Subcategories.
 */
export function groupCategoriesByMacro(categorias: Categoria[]): PickerSection[] {
  const grouped = new Map<string, PickerItem[]>();

  categorias.forEach((c, idx) => {
    const macro = c.categoriaMacro || 'General';
    const sub = c.subcategoria || macro;
    const list = grouped.get(macro) || [];
    list.push({
      id: `${macro}_${sub}_${idx}`,
      title: sub,
      subtitle: macro,
      lucideIcon: getCategoryIcon(macro, sub),
    });
    grouped.set(macro, list);
  });

  return Array.from(grouped.entries()).map(([macro, items]) => ({
    id: `macro-${macro}`,
    title: macro,
    subtitle: `${items.length} ${items.length === 1 ? 'opción' : 'opciones'}`,
    lucideIcon: getCategoryIcon(macro, items[0]?.title),
    items,
  }));
}
