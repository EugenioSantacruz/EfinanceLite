import { getActiveAuthSession, notifyAuthUnauthorized } from '../context/AuthContext';
import { ApiResponse, GasAction } from '../types/api';
import {
  Categoria,
  Cuenta,
  MetricaDesgloseItem,
  MetricasDashboard,
  Moneda,
  Movimiento,
  PrestamoCuota,
  Presupuesto,
  TipoCuenta,
  TipoMovimiento,
} from '../types/domain';
import { getTodayISODate } from '../utils/dates';

const SHEETS_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

function toNum(v: unknown, fallback = 0): number {
  if (typeof v === 'number') return Number.isFinite(v) ? v : fallback;
  if (v === null || v === undefined || v === '') return fallback;
  const cleaned = String(v).replace(/[^\d.-]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : fallback;
}

function toBool(v: unknown, fallback = true): boolean {
  if (typeof v === 'boolean') return v;
  if (v === null || v === undefined || v === '') return fallback;
  const s = String(v).trim().toLowerCase();
  if (s === 'false' || s === 'no' || s === '0' || s === 'inactiva') return false;
  if (s === 'true' || s === 'si' || s === 'sí' || s === '1' || s === 'activa') return true;
  return fallback;
}

function requireSession() {
  const session = getActiveAuthSession();
  if (!session || !session.accessToken || !session.spreadsheetId) {
    throw new Error('No hay sesión de Google activa.');
  }
  return session;
}

async function sheetsFetch<T = any>(path: string, init?: RequestInit): Promise<T> {
  const session = requireSession();
  const url = `${SHEETS_BASE}/${encodeURIComponent(session.spreadsheetId)}${path}`;
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${session.accessToken}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });

  if (res.status === 401) {
    notifyAuthUnauthorized();
    throw new Error('Sesión de Google expirada.');
  }

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Error Google Sheets (${res.status}): ${text || res.statusText}`);
  }
  return res.json();
}

async function batchGetTabs(tabs: string[]): Promise<Record<string, any[][]>> {
  const ranges = tabs.map((t) => `ranges=${encodeURIComponent(`'${t}'!A1:Z5000`)}`).join('&');
  const data = await sheetsFetch<{ valueRanges?: { range?: string; values?: any[][] }[] }>(
    `/values:batchGet?${ranges}&valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING`
  );
  const map: Record<string, any[][]> = {};
  tabs.forEach((tab, idx) => {
    const vr = data.valueRanges?.[idx];
    map[tab] = Array.isArray(vr?.values) ? vr.values : [];
  });
  return map;
}

async function appendRow(tab: string, row: any[]): Promise<void> {
  await sheetsFetch(
    `/values/${encodeURIComponent(`'${tab}'!A1`)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: 'POST',
      body: JSON.stringify({ values: [row] }),
    }
  );
}

async function appendRows(tab: string, rows: any[][]): Promise<void> {
  if (rows.length === 0) return;
  await sheetsFetch(
    `/values/${encodeURIComponent(`'${tab}'!A1`)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: 'POST',
      body: JSON.stringify({ values: rows }),
    }
  );
}

async function updateRange(tab: string, rangeA1: string, values: any[][]): Promise<void> {
  await sheetsFetch(
    `/values/${encodeURIComponent(`'${tab}'!${rangeA1}`)}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      body: JSON.stringify({ values }),
    }
  );
}

async function getSheetIdByTitle(title: string): Promise<number | null> {
  const meta = await sheetsFetch<{ sheets?: { properties?: { sheetId?: number; title?: string } }[] }>(
    '?fields=sheets.properties(sheetId,title)'
  );
  const found = meta.sheets?.find((s) => s.properties?.title === title);
  return found?.properties?.sheetId ?? null;
}

async function deleteRowByIndex(tab: string, rowIndex1Based: number): Promise<void> {
  if (rowIndex1Based < 2) throw new Error('No se puede eliminar la fila de encabezados.');
  const sheetId = await getSheetIdByTitle(tab);
  if (sheetId === null) throw new Error(`No se encontró la pestaña ${tab}.`);
  await sheetsFetch(':batchUpdate', {
    method: 'POST',
    body: JSON.stringify({
      requests: [
        {
          deleteDimension: {
            range: {
              sheetId,
              dimension: 'ROWS',
              startIndex: rowIndex1Based - 1,
              endIndex: rowIndex1Based,
            },
          },
        },
      ],
    }),
  });
}

function normalizeYMD(raw: unknown): string {
  if (!raw) return '';
  const s = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  // Soporte DD/MM/YYYY
  const dmy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  return s.slice(0, 10);
}

export interface SheetSnapshot {
  cuentas: Cuenta[];
  categorias: Categoria[];
  movimientos: Movimiento[];
  metricas: MetricasDashboard;
  presupuestos: Presupuesto[];
  presupuestosMeta: {
    items: Presupuesto[];
    fijos: Presupuesto[];
    variables: Presupuesto[];
    totalPresupuestado: number;
    totalGastado: number;
    totalIngresosMes: number;
    pendienteFijo: number;
  };
  prestamos: PrestamoCuota[];
  cotizacion: number;
  dashboardV2: any;
}

export async function readFullSheetSnapshot(limite = 200): Promise<SheetSnapshot> {
  const tabs = await batchGetTabs([
    'Config',
    'Cuentas_Tarjetas',
    'Movimientos',
    'Prestamos',
    'Presupuestos',
    'Cotizaciones',
  ]);

  // 1. Cotización
  const cotRows = (tabs.Cotizaciones || []).slice(1);
  let cotizacion = 7500;
  for (let i = cotRows.length - 1; i >= 0; i--) {
    const t = toNum(cotRows[i][3], 0);
    if (t > 0) {
      cotizacion = t;
      break;
    }
  }

  // 2. Categorías
  const categorias: Categoria[] = (tabs.Config || [])
    .slice(1)
    .filter((r) => r[0] || r[2])
    .map((r, idx) => ({
      id: String(r[0] || `CAT-${idx + 1}`),
      tipo: (String(r[1] || 'Gasto') as TipoMovimiento),
      categoriaMacro: String(r[2] || ''),
      macro: String(r[2] || ''),
      subcategoria: String(r[3] || ''),
    }));

  // 3. Cuentas y Tarjetas
  const rawCuentas = (tabs.Cuentas_Tarjetas || []).slice(1);
  const cuentasBase: Cuenta[] = rawCuentas
    .filter((r) => r[0] || r[1])
    .map((r, idx) => ({
      rowIndex: idx + 2,
      id: String(r[0] || `CTA-${idx + 1}`),
      nombre: String(r[1] || 'Cuenta'),
      tipo: (String(r[2] || 'Efectivo') as TipoCuenta),
      moneda: (String(r[3] || 'PYG') as Moneda),
      saldo: 0,
      saldoPYG: 0,
      limiteCredito: toNum(r[4], 0),
      fechaCierre: r[5] ? String(r[5]) : '-',
      fechaVencimiento: r[6] ? String(r[6]) : '-',
      diaCierre: toNum(r[5], 0) || undefined,
      diaVencimiento: toNum(r[6], 0) || undefined,
      pagoMinimo: toNum(r[7], 0),
      estadoPago: String(r[8] || 'Pendiente'),
      activa: toBool(r[9], true),
    }));

  // 4. Préstamos
  const prestamos: PrestamoCuota[] = (tabs.Prestamos || [])
    .slice(1)
    .filter((r) => r[0] || r[1])
    .map((r, idx) => ({
      rowIndex: idx + 2,
      idPrestamo: String(r[0] || ''),
      entidad: String(r[1] || ''),
      nroCuota: r[2] ?? '',
      totalCuotas: toNum(r[3], 0),
      fechaVencimiento: normalizeYMD(r[4]),
      montoCapital: toNum(r[5], 0),
      montoInteres: toNum(r[6], 0),
      montoSeguroIva: toNum(r[7], 0) + toNum(r[8], 0),
      cuotaTotalPYG: toNum(r[9], 0),
      estado: String(r[10] || 'Pendiente') === 'Pagado' ? 'Pagado' : 'Pendiente',
      fechaPago: r[11] ? normalizeYMD(r[11]) : undefined,
    }));

  // 5. Movimientos + cálculo de saldos y métricas del mes
  const rawMovs = (tabs.Movimientos || []).slice(1).filter((r) => r[0] || r[1]);
  const mesActualStr = getTodayISODate().slice(0, 7);

  const saldosCuenta: Record<string, { saldoPYG: number; saldoMoneda: number }> = {};
  cuentasBase.forEach((c) => {
    saldosCuenta[c.id] = { saldoPYG: 0, saldoMoneda: 0 };
  });

  let totalIngresosMes = 0;
  let totalGastosMesRaw = 0;
  let totalRetornosMes = 0;
  const desgloseIngresosMes: any[] = [];
  const desgloseGastosMes: any[] = [];
  const desgloseRetornosMes: any[] = [];
  const gastosMap: Record<string, number> = {};
  const retornosByExact: Record<string, number> = {};
  const retornosByMacro: Record<string, number> = {};
  const fijosEjecutadosIdsMap: Record<string, boolean> = {};

  const allMovimientos: Movimiento[] = rawMovs.map((r, idx) => {
    const id = String(r[0] || `TXN-${idx + 1}`);
    const fecha = normalizeYMD(r[1]);
    const tipo = (String(r[2] || 'Gasto') as TipoMovimiento);
    const idCuenta = String(r[3] || '');
    const categoriaMacro = String(r[4] || '');
    const subcategoria = String(r[5] || '');
    const monto = toNum(r[6], 0);
    const moneda = (String(r[7] || 'PYG') as Moneda);
    const tasaCambio = toNum(r[8], moneda === 'USD' ? cotizacion : 1);
    const montoPYG = toNum(r[9], moneda === 'USD' ? monto * tasaCambio : monto);
    const descripcion = String(r[10] || '');

    if (saldosCuenta[idCuenta]) {
      if (tipo === 'Ingreso' || tipo === 'Retorno') {
        saldosCuenta[idCuenta].saldoPYG += montoPYG;
        saldosCuenta[idCuenta].saldoMoneda += monto;
      } else if (tipo === 'Gasto') {
        saldosCuenta[idCuenta].saldoPYG -= montoPYG;
        saldosCuenta[idCuenta].saldoMoneda -= monto;
      }
    }

    const isTransferOrConcil =
      categoriaMacro === 'Transferencia Interna' || categoriaMacro === 'Conciliación Bancaria';

    if (!isTransferOrConcil && fecha.slice(0, 7) === mesActualStr) {
      fijosEjecutadosIdsMap[id] = true;
      const itemMov: MetricaDesgloseItem = {
        idCuenta,
        nombre: subcategoria || categoriaMacro || 'Movimiento',
        categoriaMacro,
        subcategoria,
        descripcion,
        fecha,
        tipo: 'Efectivo',
        moneda,
        montoOriginal: monto,
        montoPYG,
        porcentaje: 0,
      };
      const textoCat = `${categoriaMacro} ${subcategoria}`.toLowerCase();
      const esRetorno =
        tipo === 'Retorno' ||
        (tipo === 'Ingreso' &&
          (textoCat.includes('retorno') ||
            textoCat.includes('reembolso') ||
            textoCat.includes('devolución') ||
            textoCat.includes('devolucion') ||
            textoCat.includes('recupero') ||
            textoCat.includes('reintegro')));

      if (esRetorno) {
        totalRetornosMes += montoPYG;
        desgloseRetornosMes.push(itemMov);
        if (subcategoria && subcategoria !== 'TODAS') {
          const rk = `${categoriaMacro}|${subcategoria}`;
          retornosByExact[rk] = (retornosByExact[rk] || 0) + montoPYG;
        }
        if (categoriaMacro) {
          retornosByMacro[categoriaMacro] = (retornosByMacro[categoriaMacro] || 0) + montoPYG;
        }
      } else if (tipo === 'Ingreso' && categoriaMacro !== 'Préstamo') {
        totalIngresosMes += montoPYG;
        desgloseIngresosMes.push(itemMov);
      } else if (tipo === 'Gasto' && categoriaMacro !== 'Préstamo') {
        totalGastosMesRaw += montoPYG;
        desgloseGastosMes.push(itemMov);
        const kExact = `${categoriaMacro}|${subcategoria}`;
        gastosMap[kExact] = (gastosMap[kExact] || 0) + montoPYG;
        const kMacro = `${categoriaMacro}|TODAS`;
        gastosMap[kMacro] = (gastosMap[kMacro] || 0) + montoPYG;
      }
    }

    return {
      rowIndex: idx + 2,
      id,
      fecha,
      tipo,
      idCuenta,
      categoriaMacro,
      subcategoria,
      monto,
      moneda,
      tasaCambio,
      montoPYG,
      descripcion,
    };
  });

  const movimientos = allMovimientos.slice(-limite).reverse();

  // 6. Aplicar saldos a cuentas + totales de métricas
  let totalCashPYG = 0;
  let deudaTarjetasPYG = 0;
  let creditoDisponiblePYG = 0;
  let totalPrestamosPYG = 0;
  const desgloseCash: MetricaDesgloseItem[] = [];
  const desgloseDeuda: MetricaDesgloseItem[] = [];
  const desgloseCredito: MetricaDesgloseItem[] = [];
  const desglosePrestamos: MetricaDesgloseItem[] = [];

  const deudaPorEntidad: Record<string, number> = {};
  prestamos.forEach((p) => {
    if (p.estado === 'Pendiente') {
      deudaPorEntidad[p.entidad] = (deudaPorEntidad[p.entidad] || 0) + p.cuotaTotalPYG;
    }
  });

  const cuentas: Cuenta[] = cuentasBase.map((c) => {
    const s = saldosCuenta[c.id] || { saldoPYG: 0, saldoMoneda: 0 };
    const esTarjeta = c.tipo === 'Tarjeta Crédito' || c.tipo === 'Tarjeta de Crédito';
    const esPrestamo = c.tipo === 'Préstamo';

    if (esPrestamo) {
      const deuda =
        deudaPorEntidad[c.nombre] !== undefined
          ? deudaPorEntidad[c.nombre]
          : Math.abs(s.saldoPYG);
      const saldoMoneda = c.moneda === 'USD' ? -deuda / cotizacion : -deuda;
      if (c.activa !== false) {
        totalPrestamosPYG += deuda;
        desglosePrestamos.push({
          idCuenta: c.id,
          nombre: c.nombre,
          tipo: c.tipo,
          moneda: c.moneda,
          montoOriginal: Math.abs(saldoMoneda),
          montoPYG: deuda,
          porcentaje: 0,
        });
      }
      return { ...c, saldo: saldoMoneda, saldoPYG: -deuda };
    }

    if (esTarjeta) {
      const deuda = s.saldoPYG < 0 ? Math.abs(s.saldoPYG) : 0;
      const deudaOriginal = s.saldoMoneda < 0 ? Math.abs(s.saldoMoneda) : 0;
      const limitePYG = c.moneda === 'USD' ? (c.limiteCredito || 0) * cotizacion : c.limiteCredito || 0;
      const disponible = c.activa !== false ? Math.max(0, limitePYG - deuda) : 0;
      const disponibleOriginal =
        c.moneda === 'USD' ? (cotizacion > 0 ? disponible / cotizacion : 0) : disponible;
      if (c.activa !== false) {
        deudaTarjetasPYG += deuda;
        creditoDisponiblePYG += disponible;
      }
      desgloseDeuda.push({
        idCuenta: c.id,
        nombre: c.nombre,
        tipo: c.tipo,
        moneda: c.moneda,
        montoOriginal: deudaOriginal,
        montoPYG: deuda,
        limiteCredito: limitePYG,
        porcentaje: limitePYG > 0 ? (deuda / limitePYG) * 100 : 0,
      });
      desgloseCredito.push({
        idCuenta: c.id,
        nombre: c.nombre,
        tipo: c.tipo,
        moneda: c.moneda,
        montoOriginal: disponibleOriginal,
        montoPYG: disponible,
        limiteCredito: limitePYG,
        porcentaje: limitePYG > 0 ? (disponible / limitePYG) * 100 : 0,
      });
      return { ...c, saldo: s.saldoMoneda, saldoPYG: s.saldoPYG, creditoDisponible: disponible };
    }

    if (c.activa !== false) {
      totalCashPYG += s.saldoPYG;
    }
    desgloseCash.push({
      idCuenta: c.id,
      nombre: c.nombre,
      tipo: c.tipo,
      moneda: c.moneda,
      montoOriginal: s.saldoMoneda,
      montoPYG: s.saldoPYG,
      porcentaje: 0,
    });
    return { ...c, saldo: s.saldoMoneda, saldoPYG: s.saldoPYG };
  });

  const totalGastosNetosMes = Math.max(0, totalGastosMesRaw - totalRetornosMes);
  const metricas: MetricasDashboard = {
    patrimonioNetoPYG: totalCashPYG - deudaTarjetasPYG - totalPrestamosPYG,
    liquidezPYG: totalCashPYG,
    deudaTarjetasPYG,
    deudaPrestamosPYG: totalPrestamosPYG,
    creditoDisponiblePYG,
    ingresosMesPYG: totalIngresosMes,
    gastosMesPYG: totalGastosNetosMes,
    retornosMesPYG: totalRetornosMes,
    balanceMesPYG: totalIngresosMes - totalGastosNetosMes,
    tasaCambioActual: cotizacion,
    desgloses: {
      liquidez: desgloseCash,
      deudaTarjetas: desgloseDeuda,
      deudaPrestamos: desglosePrestamos,
      creditoDisponible: desgloseCredito,
      ingresosMes: desgloseIngresosMes,
      gastosMes: desgloseGastosMes,
      retornosMes: desgloseRetornosMes,
    },
  };

  // 7. Presupuestos
  let totalPresupuestado = 0;
  let totalPendienteFijo = 0;
  const presupuestos: Presupuesto[] = (tabs.Presupuestos || [])
    .slice(1)
    .filter((r) => r[0])
    .map((r, idx) => {
      const macro = String(r[0] || '');
      const sub = String(r[1] || 'TODAS');
      const limite = toNum(r[2], 0);
      const alertaPct = toNum(r[3], 0.8);
      const tipoPresupuesto =
        String(r[4] || '').toLowerCase() === 'fijo' ? 'Fijo' : 'Variable';
      const diaVencimiento = toNum(r[5], 1);
      const ultimoMesEjecutado = String(r[6] || '').trim();
      const idMovimientoEjecutado = String(r[7] || '').trim();

      totalPresupuestado += limite;
      const key = sub === 'TODAS' || !sub ? `${macro}|TODAS` : `${macro}|${sub}`;
      const retSub =
        sub === 'TODAS' || !sub ? retornosByMacro[macro] || 0 : retornosByExact[key] || 0;
      const gastado = Math.max(0, (gastosMap[key] || 0) - retSub);
      const disponible = limite - gastado;
      const porcentaje = limite > 0 ? (gastado / limite) * 100 : 0;

      let estado: 'ok' | 'alerta' | 'excedido' = 'ok';
      if (porcentaje >= 100) estado = 'excedido';
      else if (porcentaje >= alertaPct * 100) estado = 'alerta';

      let estadoMes: 'Pendiente' | 'Ejecutado' = 'Pendiente';
      if (tipoPresupuesto === 'Fijo') {
        const matchMes = ultimoMesEjecutado === mesActualStr;
        const matchTxn = Boolean(idMovimientoEjecutado && fijosEjecutadosIdsMap[idMovimientoEjecutado]);
        if (matchMes || matchTxn || (limite > 0 && gastado >= limite)) {
          estadoMes = 'Ejecutado';
        } else {
          totalPendienteFijo += limite;
        }
      }

      return {
        rowIndex: idx + 2,
        macro,
        categoriaMacro: macro,
        subcategoria: sub,
        limite,
        alertaPct,
        alerta: alertaPct,
        tipoPresupuesto,
        diaVencimiento,
        ultimoMesEjecutado,
        idMovimientoEjecutado,
        estadoMes,
        gastado,
        disponible,
        porcentaje,
        estado,
      };
    });

  const presupuestosMeta = {
    items: presupuestos,
    fijos: presupuestos.filter((p) => p.tipoPresupuesto === 'Fijo'),
    variables: presupuestos.filter((p) => p.tipoPresupuesto !== 'Fijo'),
    totalPresupuestado,
    totalGastado: totalGastosNetosMes,
    totalIngresosMes,
    pendienteFijo: totalPendienteFijo,
  };

  return {
    cuentas,
    categorias,
    movimientos,
    metricas,
    presupuestos,
    presupuestosMeta,
    prestamos,
    cotizacion,
    dashboardV2: null,
  };
}

export async function executeSheetWrite(action: GasAction, payload: any = {}): Promise<ApiResponse> {
  const hoy = getTodayISODate();

  switch (action) {
    case 'registrarMovimiento': {
      const id = `TXN-${Date.now()}`;
      const moneda: Moneda = payload.moneda || 'PYG';
      const monto = Number(payload.monto) || 0;
      const tasa = Number(payload.tasaCambio) || (moneda === 'USD' ? 7500 : 1);
      const montoPYG = Number(payload.montoPYG) || (moneda === 'USD' ? monto * tasa : monto);
      await appendRow('Movimientos', [
        id,
        payload.fecha || hoy,
        payload.tipo || 'Gasto',
        payload.idCuenta || '',
        payload.categoriaMacro || '',
        payload.subcategoria || '',
        monto,
        moneda,
        tasa,
        montoPYG,
        payload.descripcion || '',
      ]);
      return { success: true, idMovimiento: id, message: 'Movimiento registrado en tu Google Sheet.' };
    }

    case 'actualizarMovimiento': {
      const rowIndex = Number(payload.rowIndex);
      if (!rowIndex || rowIndex < 2) {
        return { success: false, message: 'Falta rowIndex del movimiento a actualizar.' };
      }
      const moneda: Moneda = payload.moneda || 'PYG';
      const monto = Number(payload.monto) || 0;
      const tasa = Number(payload.tasaCambio) || (moneda === 'USD' ? 7500 : 1);
      const montoPYG = Number(payload.montoPYG) || (moneda === 'USD' ? monto * tasa : monto);
      await updateRange('Movimientos', `A${rowIndex}:K${rowIndex}`, [
        [
          payload.id || `TXN-${Date.now()}`,
          payload.fecha || hoy,
          payload.tipo || 'Gasto',
          payload.idCuenta || '',
          payload.categoriaMacro || '',
          payload.subcategoria || '',
          monto,
          moneda,
          tasa,
          montoPYG,
          payload.descripcion || '',
        ],
      ]);
      return { success: true, message: 'Movimiento actualizado.' };
    }

    case 'eliminarMovimiento': {
      await deleteRowByIndex('Movimientos', Number(payload.rowIndex));
      return { success: true, message: 'Movimiento eliminado.' };
    }

    case 'registrarTransferencia': {
      const fecha = payload.fecha || hoy;
      const monto = Number(payload.monto) || 0;
      const moneda: Moneda = payload.moneda || 'PYG';
      const tasa = Number(payload.tasaCambio) || (moneda === 'USD' ? 7500 : 1);
      const montoPYG = Number(payload.montoPYG) || (moneda === 'USD' ? monto * tasa : monto);
      const desc = payload.descripcion || 'Transferencia entre cuentas';
      const baseId = Date.now();
      await appendRows('Movimientos', [
        [
          `TRF-OUT-${baseId}`,
          fecha,
          'Gasto',
          payload.idCuentaOrigen,
          'Transferencia Interna',
          'Salida Transferencia',
          monto,
          moneda,
          tasa,
          montoPYG,
          desc,
        ],
        [
          `TRF-IN-${baseId}`,
          fecha,
          'Ingreso',
          payload.idCuentaDestino,
          'Transferencia Interna',
          'Entrada Transferencia',
          payload.montoDestino ?? monto,
          payload.monedaDestino ?? moneda,
          tasa,
          montoPYG,
          desc,
        ],
      ]);
      return { success: true, message: 'Transferencia registrada.' };
    }

    case 'guardarCuenta': {
      const row = [
        payload.id || `CTA-${Date.now()}`,
        payload.nombre || 'Nueva Cuenta',
        payload.tipo || 'Banco',
        payload.moneda || 'PYG',
        Number(payload.limiteCredito) || 0,
        payload.fechaCierre || '-',
        payload.fechaVencimiento || '-',
        Number(payload.pagoMinimo) || 0,
        payload.estadoPago || 'Pendiente',
        payload.activa !== false,
      ];
      if (payload.rowIndex && Number(payload.rowIndex) >= 2) {
        await updateRange('Cuentas_Tarjetas', `A${payload.rowIndex}:J${payload.rowIndex}`, [row]);
      } else {
        await appendRow('Cuentas_Tarjetas', row);
      }
      return { success: true, message: 'Cuenta guardada.' };
    }

    case 'cambiarEstadoActivaCuenta': {
      const rowIndex = Number(payload.rowIndex);
      if (!rowIndex || rowIndex < 2) return { success: false, message: 'Cuenta inválida.' };
      await updateRange('Cuentas_Tarjetas', `J${rowIndex}`, [[Boolean(payload.activa)]]);
      return { success: true, message: 'Estado de cuenta actualizado.' };
    }

    case 'actualizarEstadoPagoTarjeta': {
      const rowIndex = Number(payload.rowIndex);
      if (!rowIndex || rowIndex < 2) return { success: false, message: 'Tarjeta inválida.' };
      await updateRange('Cuentas_Tarjetas', `I${rowIndex}`, [[payload.estadoPago || 'Al día']]);
      return { success: true, message: 'Estado de pago actualizado.' };
    }

    case 'guardarCategoria': {
      await appendRow('Config', [
        payload.id || `CAT-${Date.now()}`,
        payload.tipo || 'Gasto',
        payload.categoriaMacro || payload.macro || '',
        payload.subcategoria || '',
      ]);
      return { success: true, message: 'Categoría guardada.' };
    }

    case 'guardarPresupuesto': {
      const row = [
        payload.categoriaMacro || payload.macro || '',
        payload.subcategoria || 'TODAS',
        Number(payload.limite) || 0,
        Number(payload.alertaPct ?? payload.alerta ?? 0.8),
        payload.tipoPresupuesto || 'Variable',
        Number(payload.diaVencimiento) || 1,
        payload.ultimoMesEjecutado || '',
        payload.idMovimientoEjecutado || '',
      ];
      if (payload.rowIndex && Number(payload.rowIndex) >= 2) {
        await updateRange('Presupuestos', `A${payload.rowIndex}:H${payload.rowIndex}`, [row]);
      } else {
        await appendRow('Presupuestos', row);
      }
      return { success: true, message: 'Presupuesto guardado.' };
    }

    case 'guardarPresupuestosBatch': {
      const items = Array.isArray(payload.items) ? payload.items : [];
      const rows = items.map((p: any) => [
        p.categoriaMacro || p.macro || '',
        p.subcategoria || 'TODAS',
        Number(p.limite) || 0,
        Number(p.alertaPct ?? p.alerta ?? 0.8),
        p.tipoPresupuesto || 'Variable',
        Number(p.diaVencimiento) || 1,
        p.ultimoMesEjecutado || '',
        p.idMovimientoEjecutado || '',
      ]);
      await appendRows('Presupuestos', rows);
      return { success: true, message: 'Presupuestos guardados.' };
    }

    case 'ejecutarPresupuestoFijo': {
      const idMov = `TXN-FIJO-${Date.now()}`;
      const monto = Number(payload.monto) || 0;
      await appendRow('Movimientos', [
        idMov,
        payload.fecha || hoy,
        'Gasto',
        payload.idCuenta || '',
        payload.categoriaMacro || '',
        payload.subcategoria || '',
        monto,
        'PYG',
        1,
        monto,
        payload.descripcion || `Pago fijo ${payload.categoriaMacro || ''}`,
      ]);
      if (payload.rowIndex && Number(payload.rowIndex) >= 2) {
        await updateRange('Presupuestos', `G${payload.rowIndex}:H${payload.rowIndex}`, [
          [hoy.slice(0, 7), idMov],
        ]);
      }
      return { success: true, idMovimiento: idMov, message: 'Presupuesto fijo ejecutado.' };
    }

    case 'eliminarFilaMaestra': {
      const sheetMap: Record<string, string> = {
        cuentas: 'Cuentas_Tarjetas',
        categorias: 'Config',
        presupuestos: 'Presupuestos',
        prestamos: 'Prestamos',
      };
      const tab = sheetMap[String(payload.tipo || '').toLowerCase()] || payload.sheetName;
      if (!tab) return { success: false, message: 'Tabla maestra desconocida.' };
      await deleteRowByIndex(tab, Number(payload.rowIndex));
      return { success: true, message: 'Registro eliminado.' };
    }

    case 'guardarCotizacion': {
      await appendRow('Cotizaciones', [
        payload.fecha || hoy,
        'USD',
        'PYG',
        Number(payload.tasa || payload.cotizacion) || 7500,
      ]);
      return { success: true, message: 'Cotización actualizada.' };
    }

    case 'registrarPagoCuotaPrestamo': {
      const rowIndex = Number(payload.rowIndex);
      if (rowIndex >= 2) {
        await updateRange('Prestamos', `K${rowIndex}:L${rowIndex}`, [['Pagado', hoy]]);
      }
      const monto = Number(payload.monto) || Number(payload.cuotaTotalPYG) || 0;
      await appendRow('Movimientos', [
        `TXN-PREST-${Date.now()}`,
        payload.fecha || hoy,
        'Gasto',
        payload.idCuenta || '',
        'Préstamo',
        payload.entidad || 'Cuota Préstamo',
        monto,
        'PYG',
        1,
        monto,
        `Pago cuota ${payload.nroCuota || ''} - ${payload.entidad || ''}`.trim(),
      ]);
      return { success: true, message: 'Cuota de préstamo pagada.' };
    }

    case 'crearPrestamoConCuotas': {
      const idPrestamo = `PRES-${Date.now()}`;
      const entidad = payload.entidad || 'Préstamo';
      const cuotas = Array.isArray(payload.cuotas) ? payload.cuotas : [];
      const rows = cuotas.map((q: any, idx: number) => [
        idPrestamo,
        entidad,
        q.nroCuota ?? idx + 1,
        cuotas.length,
        q.fechaVencimiento || hoy,
        Number(q.montoCapital) || 0,
        Number(q.montoInteres) || 0,
        Number(q.montoSeguroIva) || 0,
        0,
        Number(q.cuotaTotalPYG) || 0,
        'Pendiente',
        '',
      ]);
      await appendRows('Prestamos', rows);
      return { success: true, message: 'Préstamo registrado.' };
    }

    case 'registrarCompraCuotas': {
      const idBase = `CUO-${Date.now()}`;
      const totalCuotas = Math.max(1, Number(payload.totalCuotas) || 1);
      const montoCuota = Number(payload.montoCuota) || 0;
      const rows: any[][] = [];
      for (let i = 1; i <= totalCuotas; i++) {
        rows.push([
          `${idBase}-${i}`,
          payload.fechaCompra || hoy,
          payload.descripcion || '',
          payload.idCuenta || '',
          payload.categoriaMacro || '',
          payload.subcategoria || '',
          i,
          totalCuotas,
          montoCuota,
          payload.moneda || 'PYG',
          Number(payload.montoPYG) || montoCuota,
          'Pendiente',
        ]);
      }
      await appendRows('Cuotas_Proyectadas', rows);
      return { success: true, message: 'Compra en cuotas registrada.' };
    }

    default:
      return { success: false, message: `Acción no soportada: ${action}` };
  }
}
