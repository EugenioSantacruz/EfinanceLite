import {
  LucideIcon,
  Landmark,
  CreditCard,
  Wallet,
  Banknote,
  Smartphone,
  HandCoins,
  ShoppingCart,
  Utensils,
  Fuel,
  Pill,
  Zap,
  Home,
  Car,
  Plane,
  GraduationCap,
  HeartPulse,
  Shirt,
  Gamepad2,
  Briefcase,
  TrendingUp,
  ArrowLeftRight,
  Receipt,
  Sparkles,
  Tag,
  RotateCcw,
} from 'lucide-react-native';
import { TipoCuenta } from '../types/domain';

/**
 * Devuelve el ícono Lucide ideal según el tipo de cuenta bancaria.
 */
export function getAccountIcon(tipo?: TipoCuenta | string): LucideIcon {
  const t = (tipo || '').toLowerCase();
  if (t.includes('crédito') || t.includes('credito') || t.includes('tarjeta')) return CreditCard;
  if (t.includes('banco') || t.includes('ahorro') || t.includes('corriente')) return Landmark;
  if (t.includes('efectivo') || t.includes('cash')) return Banknote;
  if (t.includes('digital') || t.includes('billetera')) return Smartphone;
  if (t.includes('préstamo') || t.includes('prestamo')) return HandCoins;
  return Wallet;
}

/**
 * Devuelve el ícono Lucide ideal según la categoría o subcategoría del movimiento.
 */
export function getCategoryIcon(categoria?: string, subcategoria?: string): LucideIcon {
  const text = `${categoria || ''} ${subcategoria || ''}`.toLowerCase();

  if (text.includes('pago tc') || text.includes('tarjeta') || text.includes(' tc')) return CreditCard;
  if (text.includes('transferencia') || text.includes('salida a ') || text.includes('entrada a ')) return ArrowLeftRight;
  if (text.includes('super') || text.includes('mercado') || text.includes('despensa')) return ShoppingCart;
  if (text.includes('restauran') || text.includes('comida') || text.includes('almuerzo') || text.includes('cena') || text.includes('delivery') || text.includes('alimenta')) return Utensils;
  if (text.includes('combust') || text.includes('nafta') || text.includes('estacion') || text.includes('petro')) return Fuel;
  if (text.includes('farmac') || text.includes('medic') || text.includes('salud') || text.includes('consulta')) return Pill;
  if (text.includes('servic') || text.includes('ande') || text.includes('luz') || text.includes('agua') || text.includes('internet') || text.includes('telefon') || text.includes('tigo') || text.includes('fibra')) return Zap;
  if (text.includes('alquiler') || text.includes('casa') || text.includes('hogar') || text.includes('vivienda')) return Home;
  if (text.includes('auto') || text.includes('uber') || text.includes('bolt') || text.includes('transporte') || text.includes('fiat') || text.includes('pulse') || text.includes('seguro')) return Car;
  if (text.includes('viaje') || text.includes('vuelo') || text.includes('hotel')) return Plane;
  if (text.includes('educa') || text.includes('curso') || text.includes('facultad')) return GraduationCap;
  if (text.includes('deporte') || text.includes('gym') || text.includes('gimnasio')) return HeartPulse;
  if (text.includes('ropa') || text.includes('indumentaria') || text.includes('tienda')) return Shirt;
  if (text.includes('ocio') || text.includes('entreten') || text.includes('cine') || text.includes('salidas')) return Gamepad2;
  if (text.includes('salario') || text.includes('sueldo') || text.includes('adelanto') || text.includes('honorario')) return Briefcase;
  if (text.includes('invers') || text.includes('interes') || text.includes('dividen') || text.includes('aporte') || text.includes('ahorro')) return TrendingUp;
  if (text.includes('ajuste') || text.includes('concilia')) return Sparkles;
  if (text.includes('retorno') || text.includes('reembolso') || text.includes('devolu') || text.includes('recupero') || text.includes('reintegro') || text.includes('compartid')) return RotateCcw;
  if (text.includes('cuota') || text.includes('préstamo') || text.includes('prestamo')) return Receipt;

  return Tag;
}

