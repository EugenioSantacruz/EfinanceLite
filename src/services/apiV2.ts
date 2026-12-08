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
    const snap = isDemo ? null : await readFullSheetSnapshot(100);
    const m = snap ? { metricas: snap.metricas } : await gasGet('getMetricasDashboard');
    const c = snap ? { cuentas: snap.cuentas } : await gasGet('getCuentasYTarjetas');
    const cot = snap ? { cotizacion: snap.cotizacion } : await gasGet('getUltimaCotizacion');
    const cuentas = c.cuentas || [];
    const limiteGlobalTarjetasPyg = cuentas
      .filter((cta: any) => cta.tipo === 'Tarjeta' && cta.activa !== false)
      .reduce((acc: number, cta: any) => acc + Number(cta.limiteCredito || 0), 0);
    const deudaTotalTarjetasPyg = m.metricas?.deudaTarjetasPYG || 0;
    const liquidezTotalPyg = m.metricas?.liquidezPYG || 0;
    const deudaTotalPrestamosPyg = m.metricas?.deudaPrestamosPYG || 0;
    const usoGlobalTcPct =
      limiteGlobalTarjetasPyg > 0 ? (deudaTotalTarjetasPyg / limiteGlobalTarjetasPyg) * 100 : 0;

    return {
      ok: true,
      fechaCorte: hoy,
      cotizacionUSD: cot.cotizacion || 7500,
      entidades: [],
      cuentas,
      kpis: {
        liquidezTotalPyg,
        deudaTotalTarjetasPyg,
        limiteGlobalTarjetasPyg,
        usoGlobalTcPct,
        deudaTotalPrestamosPyg,
        patrimonioNetoPyg:
          m.metricas?.patrimonioNetoPYG ??
          liquidezTotalPyg - deudaTotalTarjetasPyg - deudaTotalPrestamosPyg,
      },
    } as unknown as T;
  }

  if (action === 'getPresupuestoV2') {
    const snap = isDemo ? null : await readFullSheetSnapshot(100);
    const meta = snap
      ? snap.presupuestosMeta
      : await gasGet('getPresupuestosConGastoMes');
    const items = Array.isArray(meta?.items) ? meta.items : [];
    const totalIngresosMes = Number(meta?.totalIngresosMes || 0);

    const buildBloque = (tipo: 'FIJO' | 'VARIABLE' | 'AHORRO_PATRIMONIO') => {
      const filtrados = items.filter((it: any) => {
        const esFijo = String(it.tipoPresupuesto || '').toLowerCase() === 'fijo';
        if (tipo === 'FIJO') return esFijo;
        if (tipo === 'VARIABLE') return !esFijo;
        return false;
      });
      const rubros = filtrados.map((it: any, idx: number) => {
        const tope = Number(it.limite || 0);
        const ejecutado = Number(it.gastado || 0);
        const disponible = tope - ejecutado;
        return {
          idRubro: `${tipo}-${it.categoriaMacro || ''}-${it.subcategoria || ''}-${idx}`,
          tipoGasto: tipo,
          categoriaMacro: it.categoriaMacro || 'Otros',
          subcategoria: it.subcategoria || 'General',
          topeMensualPyg: tope,
          ejecutadoMesPyg: ejecutado,
          disponiblePyg: disponible,
          porcentajeUso: tope > 0 ? (ejecutado / tope) * 100 : 0,
          estado: it.estado || 'ok',
          observaciones: '',
        };
      });
      const topeTotal = rubros.reduce((acc: number, r: any) => acc + r.topeMensualPyg, 0);
      const ejecutadoTotal = rubros.reduce((acc: number, r: any) => acc + r.ejecutadoMesPyg, 0);
      return {
        topeTotal,
        ejecutadoTotal,
        disponibleTotal: topeTotal - ejecutadoTotal,
        porcentajeUso: topeTotal > 0 ? (ejecutadoTotal / topeTotal) * 100 : 0,
        rubros,
      };
    };

    const bloqueFijo = buildBloque('FIJO');
    const bloqueVariable = buildBloque('VARIABLE');
    const bloqueAhorro = buildBloque('AHORRO_PATRIMONIO');
    const ratioFijosPropiosPct =
      totalIngresosMes > 0 ? (bloqueFijo.topeTotal / totalIngresosMes) * 100 : 0;

    return {
      ok: true,
      mesAnalisis: _params?.mes || hoy.slice(0, 7),
      mesHojaPrincipal: hoy.slice(0, 7),
      estadoMes: 'ACTIVO',
      tienePlanGuardado: items.length > 0,
      ingresoTotalDisponible: totalIngresosMes,
      fondeoTerceros: 0,
      salarioNetoPropio: totalIngresosMes,
      gastosFijosPropios: bloqueFijo.topeTotal,
      ratioFijosPropiosPct,
      resumen: {
        ingresoTotalDisponible: totalIngresosMes,
        fondeoTerceros: 0,
        salarioNetoPropio: totalIngresosMes,
        gastosFijosPropios: bloqueFijo.topeTotal,
        ratioFijosPropiosPct,
      },
      bloques: {
        FIJO: bloqueFijo,
        VARIABLE: bloqueVariable,
        AHORRO_PATRIMONIO: bloqueAhorro,
      },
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
