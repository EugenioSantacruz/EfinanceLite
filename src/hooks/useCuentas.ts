import { useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { gasPost, gasGet } from '../services/api';
import { Cuenta } from '../types/domain';
import { STORAGE_KEYS } from '../constants/config';

export const CUENTAS_QUERY_KEY = ['cuentas'];

async function getDisabledAccountsMap(): Promise<Record<string, boolean>> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.DISABLED_ACCOUNTS_MAP);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

async function setAccountActiveLocal(idCuenta: string, activa: boolean): Promise<void> {
  try {
    const map = await getDisabledAccountsMap();
    map[idCuenta] = activa;
    await AsyncStorage.setItem(STORAGE_KEYS.DISABLED_ACCOUNTS_MAP, JSON.stringify(map));
  } catch {}
}

const CUSTOM_ACCOUNTS_KEY = '@efinance_custom_accounts_list';

async function getCustomAccountsLocal(): Promise<Cuenta[]> {
  try {
    const raw = await AsyncStorage.getItem(CUSTOM_ACCOUNTS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

async function addCustomAccountLocal(cuenta: Cuenta): Promise<void> {
  try {
    const list = await getCustomAccountsLocal();
    const filtered = list.filter((c) => c.id !== cuenta.id);
    await AsyncStorage.setItem(CUSTOM_ACCOUNTS_KEY, JSON.stringify([cuenta, ...filtered]));
  } catch {}
}

export interface CustomEntidad {
  idEntidad: string;
  nombre: string;
  tipo: string;
}

export async function getCustomEntitiesLocal(): Promise<CustomEntidad[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.CUSTOM_ENTITIES_LIST);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export async function addCustomEntityLocal(ent: CustomEntidad): Promise<void> {
  try {
    const list = await getCustomEntitiesLocal();
    const filtered = list.filter((e) => e.nombre.toLowerCase() !== ent.nombre.toLowerCase());
    await AsyncStorage.setItem(STORAGE_KEYS.CUSTOM_ENTITIES_LIST, JSON.stringify([ent, ...filtered]));
  } catch {}
}

export function useCuentas() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: CUENTAS_QUERY_KEY,
    queryFn: async () => {
      const [resCuentas, resMetricas, disabledMap, customLocal, customEntities]: [
        any,
        any,
        Record<string, boolean>,
        Cuenta[],
        CustomEntidad[]
      ] = await Promise.all([
        gasGet<Cuenta[]>('getCuentasYTarjetas'),
        gasGet('getMetricasDashboard'),
        getDisabledAccountsMap(),
        getCustomAccountsLocal(),
        getCustomEntitiesLocal(),
      ]);

      const rawBackend: any[] = Array.isArray(resCuentas)
        ? resCuentas
        : Array.isArray(resCuentas?.cuentas)
        ? resCuentas.cuentas
        : Array.isArray(resCuentas?.data)
        ? resCuentas.data
        : [];

      const backendIds = new Set(rawBackend.map((c) => c.id));
      const backendNames = new Set(rawBackend.map((c) => String(c.nombre || '').toLowerCase()));
      const mergedRaw = [
        ...rawBackend,
        ...customLocal.filter(
          (c) => !backendIds.has(c.id) && !backendNames.has(String(c.nombre || '').toLowerCase())
        ),
      ];

      // Extraer saldos calculados directamente por ReadServices.gs en getMetricasDashboard()
      const saldosMap: Record<string, number> = {};
      const saldosPYGMap: Record<string, number> = {};
      const disponibleMap: Record<string, number> = {};

      if (resMetricas) {
        (resMetricas.desgloseCash || []).forEach((item: any) => {
          saldosMap[item.id] = Number(item.saldoMoneda ?? item.saldoPYG ?? 0);
          saldosPYGMap[item.id] = Number(item.saldoPYG ?? 0);
        });
        (resMetricas.desgloseDeuda || []).forEach((item: any) => {
          const deuda = Math.abs(Number(item.deudaPYG ?? 0));
          saldosMap[item.id] = -deuda;
          saldosPYGMap[item.id] = -deuda;
        });
        (resMetricas.desgloseCredito || []).forEach((item: any) => {
          disponibleMap[item.id] = Number(item.disponiblePYG ?? 0);
        });
        (resMetricas.desglosePrestamos || []).forEach((item: any) => {
          const deuda = Math.abs(Number(item.deudaPYG ?? 0));
          saldosMap[item.id] = -deuda;
          saldosPYGMap[item.id] = -deuda;
        });
      }

      const mappedCuentas = mergedRaw.map((c) => {
        const diaCierreNum = Number(c.diaCierre ?? c.fechaCierre);
        const diaVtoNum = Number(c.diaVencimiento ?? c.fechaVencimiento);
        const backendActiva =
          c.activa !== false &&
          String(c.activa || '').toLowerCase() !== 'false' &&
          String(c.activa || '').toLowerCase() !== 'inactiva';
        const esActiva = backendActiva && disabledMap[c.id] !== false;
        return {
          ...c,
          activa: esActiva,
          saldo: c.saldo !== undefined ? Number(c.saldo) : (saldosMap[c.id] ?? 0),
          saldoPYG: c.saldoPYG !== undefined ? Number(c.saldoPYG) : (saldosPYGMap[c.id] ?? 0),
          creditoDisponible: disponibleMap[c.id],
          limiteCredito: Number(c.limiteCredito || 0),
          pagoMinimo: Number(c.pagoMinimo || 0),
          diaCierre: !isNaN(diaCierreNum) && diaCierreNum > 0 ? diaCierreNum : undefined,
          diaVencimiento: !isNaN(diaVtoNum) && diaVtoNum > 0 ? diaVtoNum : undefined,
        } as Cuenta;
      });

      return {
        cuentas: mappedCuentas,
        customEntities,
      };
    },
  });

  const guardarEntidadMutation = useMutation({
    mutationFn: async (ent: { nombre: string; tipo: string }) => {
      const nueva: CustomEntidad = {
        idEntidad: 'ENT-' + Date.now(),
        nombre: ent.nombre.trim(),
        tipo: ent.tipo || 'Banco',
      };
      await addCustomEntityLocal(nueva);
      return { success: true, data: nueva };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CUENTAS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ['dashboard-v2'] });
    },
  });

  const guardarCuentaMutation = useMutation({
    mutationFn: async (cuenta: Partial<Cuenta>) => {
      const moneda = cuenta.moneda || 'PYG';
      const saldoNum = Number(cuenta.saldo ?? 0);
      const cachedMetricas = queryClient.getQueryData<any>(['metricas']);
      const tasa = Number(cachedMetricas?.tasaCambioActual) || 7550;
      const saldoPYG =
        cuenta.saldoPYG !== undefined
          ? Number(cuenta.saldoPYG)
          : moneda === 'USD'
          ? Math.round(saldoNum * tasa)
          : saldoNum;

      const nuevaLocal: Cuenta = {
        id: cuenta.id || 'CTA-' + Date.now(),
        nombre: cuenta.nombre || 'Nueva Cuenta',
        tipo: cuenta.tipo || 'Banco',
        moneda,
        saldo: saldoNum,
        saldoPYG,
        banco: cuenta.banco || 'Banco',
        limiteCredito: Number(cuenta.limiteCredito || 0),
        diaCierre: cuenta.diaCierre,
        diaVencimiento: cuenta.diaVencimiento,
        activa: true,
      };
      const res = await gasPost('guardarCuenta', nuevaLocal);
      if (!res?.success) {
        throw new Error(res?.message || 'Error guardando cuenta');
      }
      await addCustomAccountLocal(nuevaLocal);
      return { success: true, data: nuevaLocal };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CUENTAS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ['metricas'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-v2'] });
    },
  });

  const cambiarEstadoActivaMutation = useMutation({
    mutationFn: async (params: { idCuenta: string; activa: boolean }) => {
      const res = await gasPost('cambiarEstadoActivaCuenta', params);
      if (!res?.success) {
        throw new Error(res?.message || 'Error al cambiar estado de la cuenta');
      }
      await setAccountActiveLocal(params.idCuenta, params.activa);
      return { success: true };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CUENTAS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ['metricas'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-v2'] });
    },
  });

  const todasLasCuentas = useMemo(() => query.data?.cuentas || [], [query.data]);
  const customEntities = useMemo(() => query.data?.customEntities || [], [query.data]);
  const cuentasActivas = useMemo(
    () => todasLasCuentas.filter((c) => c.activa !== false),
    [todasLasCuentas]
  );

  return {
    ...query,
    cuentas: cuentasActivas,
    todasLasCuentas,
    customEntities,
    guardarCuenta: guardarCuentaMutation.mutateAsync,
    isSaving: guardarCuentaMutation.isPending,
    guardarEntidad: guardarEntidadMutation.mutateAsync,
    isSavingEntidad: guardarEntidadMutation.isPending,
    cambiarEstadoActivaCuenta: cambiarEstadoActivaMutation.mutateAsync,
    isTogglingActiva: cambiarEstadoActivaMutation.isPending,
  };
}
