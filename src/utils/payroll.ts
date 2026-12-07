/**
 * Calcula la fecha efectiva del adelanto (Día 15).
 * Si el 15 cae Sábado (6) o Domingo (0), retrocede al Viernes hábil anterior (13 o 14).
 * Espejo exacto de getFechaAdelantoEfectiva en Config.gs.
 */
export function getFechaAdelantoEfectiva(year: number, monthIndex0: number): Date {
  const fecha = new Date(year, monthIndex0, 15);
  const dayOfWeek = fecha.getDay();

  if (dayOfWeek === 0) {
    fecha.setDate(13); // Domingo -> Viernes 13
  } else if (dayOfWeek === 6) {
    fecha.setDate(14); // Sábado -> Viernes 14
  }
  return fecha;
}

export interface PayrollSuggestion {
  id: 'adelanto' | 'salario';
  title: string;
  subtitle: string;
  defaultAmountPYG: number;
  categoriaMacro: string;
  subcategoria: string;
  descripcion: string;
  isExactDay: boolean;
}

/**
 * Evalúa la fecha actual y devuelve la sugerencia de acreditación de 1 toque
 * para Adelanto Salarial (Gs. 1.000.000) o Salario Mensual (días 1 al 5, o 29-31 dic).
 */
export function getActivePayrollSuggestion(now: Date = new Date()): PayrollSuggestion | null {
  const year = now.getFullYear();
  const month = now.getMonth(); // 0 = Enero, 11 = Diciembre
  const day = now.getDate();

  // 1. Verificar ventana de Salario Principal:
  // Entre el 1 y el 5 de cualquier mes, o entre el 29 y 31 de diciembre
  const isSalaryWindow =
    (day >= 1 && day <= 5) || (month === 11 && day >= 29);

  if (isSalaryWindow) {
    return {
      id: 'salario',
      title: 'Ventana de Cobro de Salario',
      subtitle: '¿Ya se acreditó tu sueldo del mes en tu cuenta bancaria?',
      defaultAmountPYG: 8500000,
      categoriaMacro: 'Ingresos Laborales',
      subcategoria: 'Salario',
      descripcion: 'Acreditación Sueldo Mensual',
      isExactDay: true,
    };
  }

  // 2. Verificar ventana de Adelanto Salarial (Gs. 1.000.000):
  // Desde 2 días antes de la fecha efectiva del 15 hasta el día 17
  const fechaAdelanto = getFechaAdelantoEfectiva(year, month);
  const diaEfectivo = fechaAdelanto.getDate();

  if (day >= diaEfectivo - 1 && day <= 17) {
    return {
      id: 'adelanto',
      title: `Adelanto de Medio Mes (Día ${diaEfectivo})`,
      subtitle: '¿Se acreditó tu adelanto fijo de Gs. 1.000.000?',
      defaultAmountPYG: 1000000,
      categoriaMacro: 'Ingresos Laborales',
      subcategoria: 'Adelanto',
      descripcion: 'Adelanto Quincenal (Día 15)',
      isExactDay: day === diaEfectivo,
    };
  }

  // Fuera de las ventanas exactas, devolvemos el próximo hito como sugerencia rápida
  return {
    id: 'adelanto',
    title: `Próximo Adelanto: Día ${diaEfectivo} (Gs. 1.000.000)`,
    subtitle: 'Podés acreditarlo con 1 toque apenas impacte en tu banco.',
    defaultAmountPYG: 1000000,
    categoriaMacro: 'Ingresos Laborales',
    subcategoria: 'Adelanto',
    descripcion: 'Adelanto Quincenal (Día 15)',
    isExactDay: false,
  };
}

