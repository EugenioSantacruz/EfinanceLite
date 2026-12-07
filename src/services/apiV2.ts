import { getActiveAuthSession } from '../context/AuthContext';
import {
  ActualizarRubroPresupuestoV2Payload,
  ActualizarRubroPresupuestoV2Response,
  ConfirmarNuevaCuotaV2Payload,
  ConfirmarNuevaCuotaV2Response,
  DashboardV2Response,
  GuardarPlanMesV2Payload,
  GuardarPlanMesV2Response,
  PresupuestoV2Response,
  RegistrarMovimientoV2Payload,
  RegistrarMovimientoV2Response,
  RegistrarTransferenciaV2Payload,
  RegistrarTransferenciaV2Response,
  SimuladorBaselineResponse,
} from '../types/efinanceV2';
import { clearShortApiCache, gasGet } from './api';
import { executeSheetWrite, readFullSheetSnapshot } from './sheetsClient';
import { getTodayISODate } from '../utils/dates';

interface ApiV2BaseResponse {
  ok: boolean;
  message?: string;
}

export async function fetchGetV2<T extends ApiV2BaseResponse>(
  action: string,
  _params?: Record<string, string | undefined>
): Promise<T> {
  const session = getActiveAuthSession();
  const isDemo = !session || session.demoMode;
  const hoy = getTodayISODate();

  if (action === 'getDashboardV2') {
    if (isDemo) {
      const m = await gasGet('getMetricasDashboard');
      const c = await gasGet('getCuentasYTarjetas');
      const cot = await gasGet('getUltimaCotizacion');
      return {
        ok: true,
        fechaCorte: hoy,
        cotizacionUSD: cot.cotizacion || 7500,
        entidades: [],
        cuentas: c.cuentas || [],
        liquidezTotalPYG: m.metricas?.liquidezPYG || 0,
        deudaTarjetasPYG: m.metricas?.deudaTarjetasPYG || 0,
        patrimonioNetoPYG:
          m.metricas?.patrimonioNetoPYG ??
          (m.metricas?.liquidezPYG || 0) -
            (m.metricas?.deudaTarjetasPYG || 0) -
            (m.metricas?.deudaPrestamosPYG || 0),
      } as unknown as T;
    }

    const snap = await readFullSheetSnapshot(100);
    return {
      ok: true,
      fechaCorte: hoy,
      cotizacionUSD: snap.cotizacion,
      entidades: [],
      cuentas: snap.cuentas,
      liquidezTotalPYG: snap.metricas.liquidezPYG,
      deudaTarjetasPYG: snap.metricas.deudaTarjetasPYG,
      patrimonioNetoPYG: snap.metricas.patrimonioNetoPYG,
    } as unknown as T;
  }

  if (action === 'getPresupuestoV2') {
    const snap = isDemo ? null : await readFullSheetSnapshot(100);
    const meta = snap
      ? snap.presupuestosMeta
      : await gasGet('getPresupuestosConGastoMes');
    return {
      ok: true,
      mes: hoy.slice(0, 7),
      items: meta.items || [],
      totalPresupuestado: meta.totalPresupuestado || 0,
      totalGastado: meta.totalGastado || 0,
      totalIngresosMes: meta.totalIngresosMes || 0,
      pendienteFijo: meta.pendienteFijo || 0,
    } as unknown as T;
  }

  if (action === 'getSimuladorBaseline') {
    const snap = isDemo ? null : await readFullSheetSnapshot(100);
    const metricas = snap ? snap.metricas : (await gasGet('getMetricasDashboard')).metricas;
    return {
      ok: true,
      ingresoMensualPYG: metricas?.ingresosMesPYG || 0,
      gastoFijoMensualPYG: 0,
      cuotasMensualesPYG: 0,
      capacidadAhorroPYG: Math.max(0, (metricas?.ingresosMesPYG || 0) - (metricas?.gastosMesPYG || 0)),
    } as unknown as T;
  }

  return { ok: true } as T;
}

export async function fetchPostV2<TReq, TRes extends ApiV2BaseResponse>(
  action: string,
  payload: TReq
): Promise<TRes> {
  clearShortApiCache();
  const session = getActiveAuthSession();
  if (!session || session.demoMode) {
    return { ok: true, message: `Acción '${action}' procesada en modo Demo.` } as TRes;
  }

  if (action === 'registrarMovimientoV2') {
    const res = await executeSheetWrite('registrarMovimiento', payload);
    return { ok: res.success, message: res.message } as TRes;
  }
  if (action === 'registrarTransferenciaV2') {
    const res = await executeSheetWrite('registrarTransferencia', payload);
    return { ok: res.success, message: res.message } as TRes;
  }
  if (action === 'confirmarNuevaCuotaV2') {
    const res = await executeSheetWrite('registrarCompraCuotas', payload);
    return { ok: res.success, message: res.message } as TRes;
  }
  if (action === 'actualizarRubroPresupuestoV2') {
    const res = await executeSheetWrite('guardarPresupuesto', payload);
    return { ok: res.success, message: res.message } as TRes;
  }
  if (action === 'guardarPlanMesV2') {
    const res = await executeSheetWrite('guardarPresupuestosBatch', payload);
    return { ok: res.success, message: res.message } as TRes;
  }

  return { ok: true } as TRes;
}

export function getDashboardV2(fechaCorte?: string): Promise<DashboardV2Response> {
  return fetchGetV2<DashboardV2Response>('getDashboardV2', { fechaCorte });
}

export function getPresupuestoV2(mes?: string): Promise<PresupuestoV2Response> {
  return fetchGetV2<PresupuestoV2Response>('getPresupuestoV2', mes ? { mes } : undefined);
}

export function getSimuladorBaseline(): Promise<SimuladorBaselineResponse> {
  return fetchGetV2<SimuladorBaselineResponse>('getSimuladorBaseline');
}

export function registrarMovimientoV2(
  payload: RegistrarMovimientoV2Payload
): Promise<RegistrarMovimientoV2Response> {
  return fetchPostV2<RegistrarMovimientoV2Payload, RegistrarMovimientoV2Response>(
    'registrarMovimientoV2',
    payload
  );
}

export function registrarTransferenciaV2(
  payload: RegistrarTransferenciaV2Payload
): Promise<RegistrarTransferenciaV2Response> {
  return fetchPostV2<RegistrarTransferenciaV2Payload, RegistrarTransferenciaV2Response>(
    'registrarTransferenciaV2',
    payload
  );
}

export function confirmarNuevaCuotaV2(
  payload: ConfirmarNuevaCuotaV2Payload
): Promise<ConfirmarNuevaCuotaV2Response> {
  return fetchPostV2<ConfirmarNuevaCuotaV2Payload, ConfirmarNuevaCuotaV2Response>(
    'confirmarNuevaCuotaV2',
    payload
  );
}

export function guardarConfigPresupuestoV2(payload: {
  salarioNetoPropio: number;
  fondeoTerceros: number;
}): Promise<{
  ok: boolean;
  ingresoTotalDisponible: number;
  fondeoTerceros: number;
  salarioNetoPropio: number;
  message?: string;
}> {
  return fetchPostV2('guardarConfigPresupuestoV2', payload);
}

export function actualizarRubroPresupuestoV2(
  payload: ActualizarRubroPresupuestoV2Payload
): Promise<ActualizarRubroPresupuestoV2Response> {
  return fetchPostV2<ActualizarRubroPresupuestoV2Payload, ActualizarRubroPresupuestoV2Response>(
    'actualizarRubroPresupuestoV2',
    payload
  );
}

export function guardarPlanMesV2(
  payload: GuardarPlanMesV2Payload
): Promise<GuardarPlanMesV2Response> {
  return fetchPostV2<GuardarPlanMesV2Payload, GuardarPlanMesV2Response>(
    'guardarPlanMesV2',
    payload
  );
}
