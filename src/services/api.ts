import { getActiveAuthSession } from '../context/AuthContext';
import { ApiResponse, GasAction } from '../types/api';
import { getTodayISODate } from '../utils/dates';
import { executeSheetWrite, readFullSheetSnapshot } from './sheetsClient';

const SHORT_CACHE_TTL_MS = 25_000;

interface ShortCacheEntry {
  data: any;
  timestamp: number;
}

const recentGetCache = new Map<string, ShortCacheEntry>();
let cacheEpoch = 0;
let inFlightBootstrap: Promise<boolean> | null = null;

function buildCacheKey(action: string, params: Record<string, string> = {}): string {
  const sorted = Object.keys(params)
    .filter((k) => params[k] !== undefined && params[k] !== '')
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  return sorted ? `${action}?${sorted}` : action;
}

function getShortCached<T = any>(key: string): T | undefined {
  const entry = recentGetCache.get(key);
  if (!entry) return undefined;
  if (Date.now() - entry.timestamp > SHORT_CACHE_TTL_MS) {
    recentGetCache.delete(key);
    return undefined;
  }
  return entry.data as T;
}

function setShortCached(key: string, data: any): void {
  recentGetCache.set(key, { data, timestamp: Date.now() });
}

export function getCacheEpoch(): number {
  return cacheEpoch;
}

export function clearShortApiCache(): void {
  cacheEpoch += 1;
  recentGetCache.clear();
}

export function getShortCachedV2<T = any>(
  action: string,
  params?: Record<string, string | undefined>
): T | undefined {
  const cleanParams: Record<string, string> = {};
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') cleanParams[k] = v;
    });
  }
  if (action === 'getDashboardV2') {
    const hoy = getTodayISODate();
    if (!cleanParams.fechaCorte || cleanParams.fechaCorte === hoy) {
      return getShortCached<T>('v2:getDashboardV2:hoy');
    }
  }
  return getShortCached<T>(buildCacheKey(`v2:${action}`, cleanParams));
}

export function setShortCachedV2(
  action: string,
  params: Record<string, string | undefined> | undefined,
  data: any
): void {
  const cleanParams: Record<string, string> = {};
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') cleanParams[k] = v;
    });
  }
  if (action === 'getDashboardV2') {
    const hoy = getTodayISODate();
    if (!cleanParams.fechaCorte || cleanParams.fechaCorte === hoy) {
      setShortCached('v2:getDashboardV2:hoy', data);
      return;
    }
  }
  setShortCached(buildCacheKey(`v2:${action}`, cleanParams), data);
}

export async function ensureBootstrapLoaded(_unused?: string): Promise<boolean> {
  const session = getActiveAuthSession();
  if (!session || session.demoMode) return false;

  const already = getShortCached('getMetricasDashboard');
  if (already) return true;

  if (inFlightBootstrap) return inFlightBootstrap;

  const startEpoch = cacheEpoch;
  inFlightBootstrap = (async () => {
    try {
      const snap = await readFullSheetSnapshot(100);
      if (startEpoch !== cacheEpoch) return false;

      setShortCached('getCuentasYTarjetas', { success: true, cuentas: snap.cuentas });
      setShortCached('getCategorias', { success: true, categorias: snap.categorias });
      setShortCached('getMovimientosRecientes?limite=100', {
        success: true,
        movimientos: snap.movimientos,
      });
      setShortCached('getMovimientosRecientes', {
        success: true,
        movimientos: snap.movimientos,
      });
      setShortCached('getMetricasDashboard', { success: true, metricas: snap.metricas });
      setShortCached('getPresupuestosConGastoMes', {
        success: true,
        ...snap.presupuestosMeta,
      });
      setShortCached('getPrestamos', { success: true, prestamos: snap.prestamos });
      setShortCached('getUltimaCotizacion', { success: true, cotizacion: snap.cotizacion });
      return true;
    } catch {
      return false;
    } finally {
      inFlightBootstrap = null;
    }
  })();

  return inFlightBootstrap;
}

// ─────────────────────────────────────────────────────────────
// Estado Mock para Modo Demo Local
// ─────────────────────────────────────────────────────────────
let mockStatePromise: Promise<{
  cuentas: any[];
  categorias: any[];
  movimientos: any[];
  presupuestos: any[];
  metricas: any;
  prestamos: any[];
  cotizacion: number;
}> | null = null;

async function getMockState() {
  if (!mockStatePromise) {
    mockStatePromise = import('./mockData').then((m) => ({
      cuentas: [...m.MOCK_CUENTAS],
      categorias: [...m.MOCK_CATEGORIAS],
      movimientos: [...m.MOCK_MOVIMIENTOS],
      presupuestos: [...m.MOCK_PRESUPUESTOS],
      metricas: m.MOCK_METRICAS,
      prestamos: [...m.MOCK_PRESTAMOS],
      cotizacion: 7520,
    }));
  }
  return mockStatePromise;
}

export async function gasPost<T = any>(action: GasAction, payload: any = {}): Promise<ApiResponse<T>> {
  clearShortApiCache();
  const session = getActiveAuthSession();

  if (!session || session.demoMode) {
    const mock = await getMockState();
    if (action === 'registrarMovimiento') {
      const nuevo = {
        rowIndex: mock.movimientos.length + 20,
        id: 'TXN-' + Date.now(),
        ...payload,
      };
      mock.movimientos = [nuevo, ...mock.movimientos];
      mock.cuentas = mock.cuentas.map((c) => {
        if (c.id !== payload.idCuenta) return c;
        const delta =
          payload.tipo === 'Ingreso' || payload.tipo === 'Retorno'
            ? payload.monto
            : -payload.monto;
        return { ...c, saldo: c.saldo + delta };
      });
      return { success: true, message: 'Movimiento registrado en modo Demo.' };
    }
    return {
      success: true,
      message: `Acción '${action}' procesada en modo Demo.`,
    };
  }

  try {
    const res = await executeSheetWrite(action, payload);
    clearShortApiCache();
    return res as ApiResponse<T>;
  } catch (error: any) {
    return {
      success: false,
      message: error?.message || 'Error al guardar en Google Sheets',
    };
  }
}

export async function gasGet<T = any>(
  action: GasAction,
  params: Record<string, string> = {}
): Promise<ApiResponse<T>> {
  const session = getActiveAuthSession();

  if (!session || session.demoMode) {
    const mock = await getMockState();
    switch (action) {
      case 'getCuentasYTarjetas':
        return { success: true, cuentas: mock.cuentas };
      case 'getCategorias':
        return { success: true, categorias: mock.categorias };
      case 'getMovimientosRecientes':
        return { success: true, movimientos: mock.movimientos };
      case 'getPresupuestosConGastoMes':
        return {
          success: true,
          items: mock.presupuestos,
          fijos: mock.presupuestos.filter((p) => p.tipoPresupuesto === 'Fijo'),
          variables: mock.presupuestos.filter((p) => p.tipoPresupuesto === 'Variable'),
          totalPresupuestado: mock.presupuestos.reduce((acc, p) => acc + p.limite, 0),
          totalGastado: mock.presupuestos.reduce((acc, p) => acc + p.gastado, 0),
          totalIngresosMes: 8500000,
          pendienteFijo: mock.presupuestos
            .filter((p) => p.tipoPresupuesto === 'Fijo' && p.estadoMes === 'Pendiente')
            .reduce((acc, p) => acc + p.limite, 0),
        };
      case 'getMetricasDashboard':
        return { success: true, metricas: mock.metricas };
      case 'getPrestamos':
        return { success: true, prestamos: mock.prestamos };
      case 'getUltimaCotizacion':
        return { success: true, cotizacion: mock.cotizacion };
      default:
        return { success: true };
    }
  }

  const cacheKey = buildCacheKey(action, params);
  const cached = getShortCached<ApiResponse<T>>(cacheKey);
  if (cached !== undefined) {
    return cached;
  }

  await ensureBootstrapLoaded();
  const fromBootstrap = getShortCached<ApiResponse<T>>(cacheKey);
  if (fromBootstrap !== undefined) {
    return fromBootstrap;
  }

  try {
    const limite = parseInt(params.limite || '100', 10) || 100;
    const snap = await readFullSheetSnapshot(limite);
    let result: ApiResponse<any> = { success: true };
    switch (action) {
      case 'getCuentasYTarjetas':
        result = { success: true, cuentas: snap.cuentas };
        break;
      case 'getCategorias':
        result = { success: true, categorias: snap.categorias };
        break;
      case 'getMovimientosRecientes':
        result = { success: true, movimientos: snap.movimientos };
        break;
      case 'getMetricasDashboard':
        result = { success: true, metricas: snap.metricas };
        break;
      case 'getPresupuestosConGastoMes':
        result = { success: true, ...snap.presupuestosMeta };
        break;
      case 'getPrestamos':
        result = { success: true, prestamos: snap.prestamos };
        break;
      case 'getUltimaCotizacion':
        result = { success: true, cotizacion: snap.cotizacion };
        break;
      case 'getBootstrap':
        result = {
          success: true,
          bootstrap: true,
          cuentas: snap.cuentas,
          categorias: snap.categorias,
          movimientos: snap.movimientos,
          metricas: snap.metricas,
          presupuestos: snap.presupuestos,
          prestamos: snap.prestamos,
          cotizacion: snap.cotizacion,
        };
        break;
    }
    setShortCached(cacheKey, result);
    return result;
  } catch (error: any) {
    return { success: false, message: error?.message || 'Error leyendo Google Sheets' };
  }
}
