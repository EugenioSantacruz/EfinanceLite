export type Moneda = 'PYG' | 'USD';

export type TipoCuenta =
  | 'Efectivo'
  | 'Banco'
  | 'Digital'
  | 'Tarjeta de Crédito'
  | 'Tarjeta Crédito'
  | 'Tarjeta de Débito'
  | 'Préstamo';

export type TipoMovimiento = 'Ingreso' | 'Gasto' | 'Retorno';

export interface Cuenta {
  rowIndex?: number;
  id: string;
  nombre: string;
  tipo: TipoCuenta;
  moneda: Moneda;
  saldo: number;
  saldoPYG?: number;
  activa?: boolean;
  banco?: string;
  estado?: string;
  saldoMinimo?: number;
  creditoDisponible?: number;
  limiteCredito?: number;
  diaCierre?: number;
  diaVencimiento?: number;
  fechaCierre?: string | number;
  fechaVencimiento?: string | number;
  estadoPago?: 'Al día' | 'Pendiente' | 'Vencido' | 'Pagado' | string;
  pagoMinimo?: number;
}

export interface Categoria {
  id: string;
  tipo: TipoMovimiento;
  categoriaMacro: string;
  macro?: string;
  subcategoria: string;
}

export interface Movimiento {
  rowIndex?: number;
  id: string;
  fecha: string;
  tipo: TipoMovimiento;
  idCuenta: string;
  nombreCuenta?: string;
  categoriaMacro: string;
  subcategoria: string;
  moneda: Moneda;
  monto: number;
  montoPYG: number;
  tasaCambio: number;
  descripcion: string;
}

export type TipoPresupuesto = 'Fijo' | 'Variable';
export type EstadoPresupuestoFijo = 'Pendiente' | 'Ejecutado';

export interface Presupuesto {
  rowIndex?: number;
  categoriaMacro: string;
  macro?: string;
  subcategoria?: string;
  tipoPresupuesto?: TipoPresupuesto;
  diaVencimiento?: number;
  estadoMes?: EstadoPresupuestoFijo;
  ultimoMesEjecutado?: string; // Formato YYYY-MM
  idMovimientoEjecutado?: string;
  limite: number;
  alerta?: number;
  alertaPct?: number;
  gastado: number;
  disponible?: number;
  porcentaje: number;
  estado: 'ok' | 'alerta' | 'excedido';
}

export interface PrestamoCuota {
  rowIndex: number;
  idPrestamo: string;
  entidad: string;
  nroCuota: number | string;
  fechaVencimiento: string;
  montoCapital: number;
  montoInteres: number;
  montoSeguroIva: number;
  cuotaTotalPYG: number;
  estado: 'Pendiente' | 'Pagado' | string;
  fechaPagoReal?: string;
}

export interface MetricaDesgloseItem {
  idCuenta: string;
  nombre: string;
  categoriaMacro?: string;
  subcategoria?: string;
  descripcion?: string;
  fecha?: string;
  tipo: TipoCuenta;
  moneda: Moneda;
  montoOriginal: number;
  montoPYG: number;
  limiteCredito?: number;
  porcentaje: number;
}

export interface MetricasDashboard {
  patrimonioNetoPYG: number;
  liquidezPYG: number;
  deudaTarjetasPYG: number;
  deudaPrestamosPYG: number;
  creditoDisponiblePYG: number;
  ingresosMesPYG: number;
  gastosMesPYG: number;
  retornosMesPYG?: number;
  balanceMesPYG: number;
  tasaCambioActual: number;
  desgloses?: {
    liquidez?: MetricaDesgloseItem[];
    deudaTarjetas?: MetricaDesgloseItem[];
    deudaPrestamos?: MetricaDesgloseItem[];
    creditoDisponible?: MetricaDesgloseItem[];
    ingresosMes?: MetricaDesgloseItem[];
    gastosMes?: MetricaDesgloseItem[];
    retornosMes?: MetricaDesgloseItem[];
  };
}

export interface Cotizacion {
  tasa: number;
  fecha?: string;
}
