import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  getDashboardV2,
  getPresupuestoV2,
  getSimuladorBaseline,
  confirmarNuevaCuotaV2,
  actualizarRubroPresupuestoV2,
  guardarPlanMesV2,
  guardarConfigPresupuestoV2,
} from '../services/apiV2';
import {
  ActualizarRubroPresupuestoV2Payload,
  ConfirmarNuevaCuotaV2Payload,
  EntidadAgrupadaV2,
  GuardarPlanMesV2Payload,
} from '../types/efinanceV2';
import { clearShortApiCache } from '../services/api';
import { STORAGE_KEYS } from '../constants/config';
import { getCustomEntitiesLocal } from './useCuentas';

export const DASHBOARD_V2_QUERY_KEY = ['dashboard-v2'];
export const PRESUPUESTO_V2_QUERY_KEY = ['presupuesto-v2'];
export const SIMULADOR_V2_QUERY_KEY = ['simulador-v2'];

export function useDashboardV2(fechaCorte?: string) {
  return useQuery({
    queryKey: [...DASHBOARD_V2_QUERY_KEY, fechaCorte || 'hoy'],
    queryFn: async () => {
      const [res, rawDisabledMap, rawCustomAccounts, customEntities, resCuentas, resMetricas] = await Promise.all([
        getDashboardV2(fechaCorte),
        AsyncStorage.getItem(STORAGE_KEYS.DISABLED_ACCOUNTS_MAP).catch(() => null),
        AsyncStorage.getItem('@efinance_custom_accounts_list').catch(() => null),
        getCustomEntitiesLocal(),
        import('../services/api').then((m) => m.gasGet('getCuentasYTarjetas')).catch(() => null),
        import('../services/api').then((m) => m.gasGet('getMetricasDashboard')).catch(() => null),
      ]);

      const saldosMap: Record<string, number> = {};
      const saldosPYGMap: Record<string, number> = {};
      if (resMetricas) {
        ((resMetricas as any).desgloseCash || []).forEach((item: any) => {
          saldosMap[item.id] = Number(item.saldoMoneda ?? item.saldoPYG ?? 0);
          saldosPYGMap[item.id] = Number(item.saldoPYG ?? 0);
        });
        ((resMetricas as any).desgloseDeuda || []).forEach((item: any) => {
          const deuda = Math.abs(Number(item.deudaPYG ?? 0));
          saldosMap[item.id] = -deuda;
          saldosPYGMap[item.id] = -deuda;
        });
        ((resMetricas as any).desglosePrestamos || []).forEach((item: any) => {
          const deuda = Math.abs(Number(item.deudaPYG ?? 0));
          saldosMap[item.id] = -deuda;
          saldosPYGMap[item.id] = -deuda;
        });
      }

      const disabledMap: Record<string, boolean> = rawDisabledMap ? JSON.parse(rawDisabledMap) : {};
      const customAccounts: any[] = rawCustomAccounts ? JSON.parse(rawCustomAccounts) : [];
      const rawBackendCuentas: any[] = Array.isArray(resCuentas)
        ? resCuentas
        : Array.isArray((resCuentas as any)?.cuentas)
        ? (resCuentas as any).cuentas
        : [];

      const inactiveIds = new Set<string>();
      const inactiveNames = new Set<string>();
      rawBackendCuentas.forEach((c) => {
        const backendActiva =
          c.activa !== false &&
          String(c.activa || '').toLowerCase() !== 'false' &&
          String(c.activa || '').toLowerCase() !== 'inactiva';
        const isActive = backendActiva && disabledMap[c.id] !== false;
        if (!isActive) {
          inactiveIds.add(c.id);
          if (c.nombre) inactiveNames.add(String(c.nombre).toLowerCase());
        }
      });
      Object.entries(disabledMap).forEach(([id, active]) => {
        if (active === false) inactiveIds.add(id);
      });

      // Filtrar los productos cuyas cuentas fueron desactivadas en Ajustes
      const entidadesMap = new Map<string, EntidadAgrupadaV2>();
      const presentAccountIds = new Set<string>();
      const presentAccountNames = new Set<string>();

      (res.entidades || []).forEach((ent) => {
        const productosActivos = (ent.productos || []).filter((p) => {
          const isInactive =
            inactiveIds.has(p.idCuenta) ||
            inactiveNames.has(String(p.nombreProducto || '').toLowerCase());
          if (!isInactive) {
            presentAccountIds.add(p.idCuenta);
            if (p.nombreProducto) {
              presentAccountNames.add(String(p.nombreProducto).toLowerCase());
            }
          }
          return !isInactive;
        });
        entidadesMap.set(ent.nombre.toLowerCase(), {
          ...ent,
          productos: productosActivos,
        });
      });

      // Agregar entidades manuales creadas desde Ajustes
      customEntities.forEach((ce) => {
        const key = ce.nombre.toLowerCase();
        if (!entidadesMap.has(key)) {
          entidadesMap.set(key, {
            idEntidad: ce.idEntidad,
            nombre: ce.nombre,
            tipo: ce.tipo,
            productos: [],
          });
        }
      });

      const GENERIC_ENTITY_NAMES = new Set([
        'banco',
        'otros',
        'otra',
        'tarjeta',
        'tarjeta crédito',
        'tarjeta de crédito',
        'préstamo',
        'prestamo',
        'digital',
      ]);

      const findMatchingEntityKey = (rawBanco?: string, rawTipo?: string): string => {
        const candidate = (rawBanco || rawTipo || 'Otros').trim();
        const lower = candidate.toLowerCase();
        if (entidadesMap.has(lower)) return lower;

        if (!GENERIC_ENTITY_NAMES.has(lower) && lower.length >= 3) {
          for (const key of entidadesMap.keys()) {
            if (key.includes(lower) || lower.includes(key)) {
              return key;
            }
          }
        }
        if (rawTipo === 'Efectivo') {
          for (const [key, ent] of entidadesMap.entries()) {
            if (ent.tipo.toLowerCase() === 'efectivo' || key.includes('efectivo')) {
              return key;
            }
          }
        }
        return lower;
      };

      const appendAccountToEntity = (ca: any) => {
        if (!ca || !ca.id) return;
        const nameLower = String(ca.nombre || '').toLowerCase();
        if (presentAccountIds.has(ca.id) || (nameLower && presentAccountNames.has(nameLower))) {
          return;
        }
        const backendActiva =
          ca.activa !== false &&
          String(ca.activa || '').toLowerCase() !== 'false' &&
          String(ca.activa || '').toLowerCase() !== 'inactiva';
        const isActive = backendActiva && disabledMap[ca.id] !== false;
        if (!isActive) return;

        const entName = ca.banco || (ca.tipo === 'Efectivo' ? 'Caja Física / Efectivo' : ca.tipo) || 'Otros';
        const key = findMatchingEntityKey(ca.banco, ca.tipo);
        if (!entidadesMap.has(key)) {
          entidadesMap.set(key, {
            idEntidad: 'ENT-' + key,
            nombre: entName,
            tipo: ca.tipo === 'Efectivo' ? 'Efectivo' : 'Banco',
            productos: [],
          });
        }
        const group = entidadesMap.get(key)!;
        const isTC = ca.tipo === 'Tarjeta de Crédito' || ca.tipo === 'Tarjeta Crédito';
        const tasa = res.tasaUsd || 7500;
        const saldoOrig =
          ca.saldo !== undefined ? Number(ca.saldo) : (saldosMap[ca.id] ?? 0);
        const saldoPyg =
          ca.saldoPYG !== undefined
            ? Number(ca.saldoPYG)
            : saldosPYGMap[ca.id] !== undefined
            ? saldosPYGMap[ca.id]
            : ca.moneda === 'USD'
            ? Math.round(saldoOrig * tasa)
            : saldoOrig;

        const limitePyg =
          ca.moneda === 'USD'
            ? Math.round(Number(ca.limiteCredito || 0) * tasa)
            : Number(ca.limiteCredito || 0);

        group.productos.push({
          idCuenta: ca.id,
          nombreProducto: ca.nombre,
          tipoProducto: isTC ? 'Tarjeta Crédito' : (ca.tipo as any),
          moneda: ca.moneda || 'PYG',
          saldoOriginal: saldoOrig,
          saldoPyg,
          limiteCreditoPyg: limitePyg,
          deudaActualPyg: isTC ? Math.abs(Math.min(0, saldoPyg)) : 0,
          disponiblePyg: isTC
            ? Math.max(0, limitePyg - Math.abs(Math.min(0, saldoPyg)))
            : saldoPyg,
        });
        presentAccountIds.add(ca.id);
        if (nameLower) presentAccountNames.add(nameLower);
      };

      // Incluir cuentas activas del backend (ej. nuevas cuentas creadas en Google Sheets) y cuentas manuales locales
      rawBackendCuentas.forEach(appendAccountToEntity);
      customAccounts.forEach(appendAccountToEntity);

      // Mostrar solo entidades que tengan al menos 1 producto activo o hayan sido creadas manualmente
      const customEntityKeys = new Set(customEntities.map((ce) => ce.nombre.toLowerCase()));
      const finalEntidades = Array.from(entidadesMap.values()).filter(
        (ent) => ent.productos.length > 0 || customEntityKeys.has(ent.nombre.toLowerCase())
      );

      let liquidezTotalPyg = 0;
      let deudaTotalTarjetasPyg = 0;
      let limiteGlobalTarjetasPyg = 0;

      finalEntidades.forEach((ent) => {
        (ent.productos || []).forEach((p) => {
          const tipo = String(p.tipoProducto || '');
          const isTC = tipo === 'Tarjeta Crédito' || tipo === 'Tarjeta de Crédito';
          const isPrestamo = tipo === 'Préstamo' || tipo === 'Prestamo';
          if (isTC) {
            deudaTotalTarjetasPyg += Number(
              p.deudaActualPyg ?? Math.abs(Math.min(0, Number(p.saldoPyg || 0)))
            );
            limiteGlobalTarjetasPyg += Number(p.limiteCreditoPyg || 0);
          } else if (!isPrestamo) {
            liquidezTotalPyg += Number(p.saldoPyg || 0);
          }
        });
      });

      const usoGlobalTcPct =
        limiteGlobalTarjetasPyg > 0
          ? Math.round((deudaTotalTarjetasPyg / limiteGlobalTarjetasPyg) * 100)
          : 0;

      return {
        ...res,
        kpis: {
          ...(res.kpis || {}),
          liquidezTotalPyg,
          deudaTotalTarjetasPyg,
          limiteGlobalTarjetasPyg,
          usoGlobalTcPct,
        },
        entidades: finalEntidades,
      };
    },
  });
}

export function usePresupuestoV2(mes?: string) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: [...PRESUPUESTO_V2_QUERY_KEY, mes || 'activo'],
    queryFn: () => getPresupuestoV2(mes),
  });

  const guardarConfigMutation = useMutation({
    mutationFn: (payload: { salarioNetoPropio: number; fondeoTerceros: number }) =>
      guardarConfigPresupuestoV2(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PRESUPUESTO_V2_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: SIMULADOR_V2_QUERY_KEY });
    },
  });

  const actualizarMutation = useMutation({
    mutationFn: (payload: ActualizarRubroPresupuestoV2Payload) =>
      actualizarRubroPresupuestoV2(payload),
    onSuccess: () => {
      clearShortApiCache();
      queryClient.invalidateQueries({ queryKey: PRESUPUESTO_V2_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: SIMULADOR_V2_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ['presupuestos'] });
    },
  });

  const guardarPlanMesMutation = useMutation({
    mutationFn: (payload: GuardarPlanMesV2Payload) => guardarPlanMesV2(payload),
    onSuccess: () => {
      clearShortApiCache();
      queryClient.invalidateQueries({ queryKey: PRESUPUESTO_V2_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: SIMULADOR_V2_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ['presupuestos'] });
    },
  });

  return {
    ...query,
    guardarConfig: guardarConfigMutation.mutateAsync,
    isSavingConfig: guardarConfigMutation.isPending,
    actualizarRubro: actualizarMutation.mutateAsync,
    isUpdatingRubro: actualizarMutation.isPending,
    guardarPlanMes: guardarPlanMesMutation.mutateAsync,
    isSavingPlanMes: guardarPlanMesMutation.isPending,
  };
}

export function useSimuladorV2() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: SIMULADOR_V2_QUERY_KEY,
    queryFn: () => getSimuladorBaseline(),
  });

  const confirmarMutation = useMutation({
    mutationFn: (payload: ConfirmarNuevaCuotaV2Payload) => confirmarNuevaCuotaV2(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PRESUPUESTO_V2_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: SIMULADOR_V2_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ['presupuestos'] });
    },
  });

  return {
    ...query,
    baseline: query.data,
    confirmarNuevaCuota: confirmarMutation.mutateAsync,
    isConfirming: confirmarMutation.isPending,
  };
}
