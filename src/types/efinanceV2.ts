/**
 * Tipos e interfaces TypeScript para los contratos JSON de API V2
 * (ApiV2_Read.gs y ApiV2_Write.gs).
 */

export type TipoProductoV2 = 'Banco' | 'Tarjeta Crédito' | 'Efectivo' | 'Préstamo';
export type MonedaV2 = 'PYG' | 'USD';
export type TipoGastoV2 = 'FIJO' | 'VARIABLE' | 'AHORRO_PATRIMONIO';
export type TipoFlujoV2 = 'OPERATIVO' | 'REEMBOLSO_TERCERO' | 'TRANSFERENCIA_INTERNA';
export type EstadoReembolsoV2 = 'PENDIENTE' | 'REEMBOLSADO' | 'N/A';

export interface ProductoCuentaV2 {
  idCuenta: string;
  idEntidad?: string;
  entidadNombre?: string;
  nombreProducto: string;
  tipoProducto: TipoProductoV2;
  moneda: MonedaV2;
  limiteCreditoPyg?: number;
  tasaAnualAplicable?: number;
  saldoOriginal?: number;
  saldoPyg?: number;
  deudaActualPyg?: number;
  disponiblePyg?: number;
  porcentajeUso?: number;
  pagoMinimoPyg?: number;
  fechaCierreDia?: number | null;
  fechaVencimientoDia?: number | null;
  estadoActual?: string;
}

export interface EntidadAgrupadaV2 {
  idEntidad: string;
  nombre: string;
  tipo: string;
  productos: ProductoCuentaV2[];
}

export interface DashboardKpisV2 {
  liquidezTotalPyg: number;
  deudaTotalTarjetasPyg: number;
  limiteGlobalTarjetasPyg: number;
  usoGlobalTcPct: number;
}

export interface DashboardV2Response {
  ok: boolean;
  fechaCorte: string;
  tasaUsd: number;
  kpis: DashboardKpisV2;
  entidades: EntidadAgrupadaV2[];
}

export interface RubroPresupuestoV2 {
  idRubro: string;
  tipoGasto: TipoGastoV2;
  categoriaMacro: string;
  subcategoria: string;
  topeMensualPyg: number;
  ejecutadoMesPyg: number;
  disponiblePyg: number;
  porcentajeUso: number;
  estado: string;
  observaciones: string;
}

export interface BloquePresupuestoV2 {
  topeTotal: number;
  ejecutadoTotal: number;
  disponibleTotal: number;
  porcentajeUso: number;
  rubros: RubroPresupuestoV2[];
}

export interface PresupuestoV2Response {
  ok: boolean;
  mesAnalisis?: string;
  mesHojaPrincipal?: string;
  estadoMes?: 'BORRADOR' | 'ACTIVO' | 'CERRADO' | string;
  tienePlanGuardado?: boolean;
  ingresoTotalDisponible?: number;
  fondeoTerceros?: number;
  salarioNetoPropio?: number;
  gastosFijosPropios?: number;
  ratioFijosPropiosPct?: number;
  resumen?: {
    ingresoTotalDisponible: number;
    fondeoTerceros: number;
    salarioNetoPropio: number;
    gastosFijosPropios: number;
    ratioFijosPropiosPct: number;
  };
  bloques: {
    FIJO: BloquePresupuestoV2;
    VARIABLE: BloquePresupuestoV2;
    AHORRO_PATRIMONIO: BloquePresupuestoV2;
  };
}

export interface EntidadSimuladorV2 {
  idEntidad: string;
  nombre: string;
  tipo: string;
  tasaPrestamoAnual: number;
  tasaTcAnual: number;
  tasaAhorroAnual?: number;
  seguroAdminPct: number;
  beneficios: string;
}

export interface ObligacionSimuladorV2 {
  idObligacion: string;
  idEntidad?: string;
  idCuenta?: string;
  descripcion: string;
  moneda?: MonedaV2;
  montoCuotaOriginal: number;
  cuotasTotales?: number;
  cuotasPagadas?: number;
  cuotasRestantes: number;
  esFondeadoTercero?: boolean;
  estado?: string;
}

export interface SimuladorBaselineResponse {
  ok: boolean;
  salarioNetoPropio?: number;
  gastosFijosPropios?: number;
  margenAhorroDisponible?: number;
  capacidad?: {
    salarioNetoPropio: number;
    gastosFijosPropios: number;
    margenAhorroDisponible: number;
  };
  entidades: EntidadSimuladorV2[];
  obligacionesDiferidas?: ObligacionSimuladorV2[];
  obligaciones?: {
    activas: ObligacionSimuladorV2[];
    diferidas: ObligacionSimuladorV2[];
  };
}

// ─────────────────────────────────────────────
// Payloads POST y Respuestas
// ─────────────────────────────────────────────

export interface RegistrarMovimientoV2Payload {
  fecha: string;
  tipo: 'Ingreso' | 'Gasto';
  idCuenta: string;
  idCategoria?: string;
  categoriaMacro?: string;
  subcategoria?: string;
  monto: number;
  moneda: MonedaV2;
  tasaCambio?: number;
  notas: string;
  tipoFlujo?: TipoFlujoV2;
  idObligacion?: string;
}

export interface RegistrarMovimientoV2Response {
  ok: boolean;
  idTransaccion: string;
  montoPyg: number;
  obligacionActualizada: {
    idObligacion: string;
    cuotasPagadas: number;
    cuotasTotales: number;
    estado: string;
  } | null;
  message?: string;
}

export interface RegistrarTransferenciaV2Payload {
  fecha: string;
  idCuentaOrigen: string;
  idCuentaDestino: string;
  monto: number;
  moneda: MonedaV2;
  tasaCambio?: number;
  notas: string;
}

export interface RegistrarTransferenciaV2Response {
  ok: boolean;
  idSalida: string;
  idEntrada: string;
  message?: string;
}

export interface ConfirmarNuevaCuotaV2Payload {
  idEntidad: string;
  idCuenta: string;
  descripcion: string;
  moneda: MonedaV2;
  montoCuotaOriginal: number;
  cuotasTotales: number;
  esFondeadoTercero: boolean;
  categoriaMacro: string;
  subcategoria: string;
  montoCuotaPyg: number;
}

export interface ConfirmarNuevaCuotaV2Response {
  ok: boolean;
  idObligacion: string;
  presupuestoActualizado: boolean;
  message?: string;
}

export interface ActualizarRubroPresupuestoV2Payload {
  idRubro?: string;
  nuevoTopePyg?: number;
  observaciones?: string;
  idRubroOrigen?: string;
  idRubroDestino?: string;
  montoMoverPyg?: number;
}

export interface ActualizarRubroPresupuestoV2Response {
  ok: boolean;
  modo?: 'editar' | 'reasignar';
  idRubro?: string;
  nuevoTopePyg?: number;
  montoMovidoPyg?: number;
  message?: string;
}

export interface GuardarPlanMesV2Payload {
  mes: string;
  estado?: 'BORRADOR' | 'ACTIVO' | 'CERRADO';
  ingresoEsperadoPyg: number;
  activarEnHojaPrincipal?: boolean;
  rubros: Array<{
    idRubro: string;
    tipoGasto: TipoGastoV2;
    categoriaMacro: string;
    subcategoria: string;
    topeMensualPyg: number;
    observaciones?: string;
  }>;
}

export interface GuardarPlanMesV2Response {
  ok: boolean;
  mes?: string;
  estado?: string;
  rubrosGuardados?: number;
  activado?: boolean;
  message?: string;
}
