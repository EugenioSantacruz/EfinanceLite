import { Cuenta, Categoria, Movimiento, Presupuesto, MetricasDashboard, PrestamoCuota } from './domain';

export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  cuentas?: Cuenta[];
  categorias?: Categoria[];
  movimientos?: Movimiento[];
  metricas?: MetricasDashboard;
  presupuestos?: Presupuesto[];
  prestamos?: PrestamoCuota[];
  cotizacion?: number;
  items?: any[];
  fijos?: any[];
  variables?: any[];
  totalPresupuestado?: number;
  totalGastado?: number;
  totalIngresosMes?: number;
  pendienteFijo?: number;
  idMovimiento?: string;
  bootstrap?: boolean;
  dashboardV2?: any;
}

export type GasAction =
  | 'getBootstrap'
  | 'getCuentasYTarjetas'
  | 'getCategorias'
  | 'getMetricasDashboard'
  | 'getPresupuestosConGastoMes'
  | 'getMovimientosRecientes'
  | 'getUltimaCotizacion'
  | 'getPrestamos'
  | 'getCuotasProyectadas'
  | 'registrarMovimiento'
  | 'actualizarMovimiento'
  | 'eliminarMovimiento'
  | 'registrarTransferencia'
  | 'guardarCuenta'
  | 'cambiarEstadoActivaCuenta'
  | 'guardarCategoria'
  | 'guardarPresupuesto'
  | 'guardarPresupuestosBatch'
  | 'ejecutarPresupuestoFijo'
  | 'eliminarFilaMaestra'
  | 'guardarCotizacion'
  | 'actualizarEstadoPagoTarjeta'
  | 'registrarPagoCuotaPrestamo'
  | 'registrarCompraCuotas'
  | 'crearPrestamoConCuotas';
