import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { gasGet, gasPost, clearShortApiCache } from '../services/api';
import { Presupuesto } from '../types/domain';
import { MOVIMIENTOS_QUERY_KEY } from './useMovimientos';
import { CUENTAS_QUERY_KEY } from './useCuentas';
import { METRICAS_QUERY_KEY } from './useMetricas';

export const PRESUPUESTOS_QUERY_KEY = ['presupuestos'];

export interface PresupuestosResponseData {
  items: Presupuesto[];
  fijos: Presupuesto[];
  variables: Presupuesto[];
  totalPresupuestado: number;
  totalGastado: number;
  totalIngresosMes?: number;
  pendienteFijo?: number;
}

const FIXED_KEYWORDS = [
  'cuota',
  'seguro',
  'plan tigo',
  'plan celular',
  'internet',
  'fibra',
  'ande',
  'essap',
  'alquiler',
  'préstamo',
  'prestamo',
  'fiat pulse',
  'universitaria',
  'juan hermano',
  'salida a ',
  'pago tc',
  'tarjeta',
];

function inferTipoPresupuesto(item: any): 'Fijo' | 'Variable' {
  const rawTipo = String(item.tipoPresupuesto || item.tipo || '').trim().toLowerCase();
  if (rawTipo === 'fijo') return 'Fijo';
  const combined = `${item.categoriaMacro || item.macro || ''} ${item.subcategoria || ''}`.toLowerCase();
  if (FIXED_KEYWORDS.some((kw) => combined.includes(kw))) {
    return 'Fijo';
  }
  return 'Variable';
}

export interface EjecutarPresupuestoPayload {
  rowIndex?: number;
  macro: string;
  subcategoria?: string;
  monto: number;
  idCuenta: string;
  moneda?: 'PYG' | 'USD';
  tasaCambio?: number;
  descripcion?: string;
  fecha?: string;
}

export function usePresupuestos() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: PRESUPUESTOS_QUERY_KEY,
    queryFn: async (): Promise<PresupuestosResponseData> => {
      const res: any = await gasGet<any>('getPresupuestosConGastoMes');

      const rawArray: any[] = Array.isArray(res)
        ? res
        : Array.isArray(res?.items)
        ? res.items
        : Array.isArray(res?.presupuestos)
        ? res.presupuestos
        : Array.isArray(res?.data)
        ? res.data
        : [];

      const mapped: Presupuesto[] = rawArray.map((item) => {
        const limite = Number(item.limite) || 0;
        const gastado = Number(item.gastado) || 0;
        const disponible =
          item.disponible !== undefined ? Number(item.disponible) : limite - gastado;
        const porcentaje =
          item.porcentaje !== undefined
            ? Number(item.porcentaje)
            : limite > 0
            ? Math.round((gastado / limite) * 100)
            : 0;

        let estado: 'ok' | 'alerta' | 'excedido' = item.estado || 'ok';
        if ((gastado > limite && limite > 0) || (limite === 0 && gastado > 0)) estado = 'excedido';
        else if (porcentaje >= 80) estado = 'alerta';

        const tipoPresupuesto = inferTipoPresupuesto(item);
        const rawDia = Number(item.diaVencimiento);
        const diaVencimiento =
          !isNaN(rawDia) && rawDia >= 1 && rawDia <= 31 ? Math.round(rawDia) : 5;
        const estadoMes =
          item.estadoMes && String(item.estadoMes).toLowerCase() === 'ejecutado'
            ? 'Ejecutado'
            : tipoPresupuesto === 'Fijo' &&
              ((gastado >= limite * 0.9 && limite > 0) ||
                (gastado > 0 && String(item.categoriaMacro || '').toLowerCase().includes('transferencia')))
            ? 'Ejecutado'
            : 'Pendiente';

        return {
          ...item,
          categoriaMacro: item.categoriaMacro || item.macro || 'Categoría',
          macro: item.categoriaMacro || item.macro || 'Categoría',
          subcategoria: item.subcategoria || 'TODAS',
          tipoPresupuesto,
          diaVencimiento,
          estadoMes,
          limite,
          gastado,
          disponible,
          porcentaje,
          estado,
        } as Presupuesto;
      });

      const fijos = mapped.filter((p) => p.tipoPresupuesto === 'Fijo');
      const variables = mapped.filter((p) => p.tipoPresupuesto === 'Variable');

      const totalPresupuestado = Number(res?.totalPresupuestado) || mapped.reduce((acc, p) => acc + p.limite, 0);
      const totalGastado = Number(res?.totalGastado) || mapped.reduce((acc, p) => acc + p.gastado, 0);
      const totalIngresosMes = res?.totalIngresosMes !== undefined ? Number(res.totalIngresosMes) : undefined;
      const pendienteFijo =
        res?.pendienteFijo !== undefined
          ? Number(res.pendienteFijo)
          : fijos.filter((f) => f.estadoMes === 'Pendiente').reduce((acc, f) => acc + f.limite, 0);

      return {
        items: mapped,
        fijos,
        variables,
        totalPresupuestado,
        totalGastado,
        totalIngresosMes,
        pendienteFijo,
      };
    },
  });

  const guardarPresupuestoMutation = useMutation({
    mutationFn: async (payload: Partial<Presupuesto>) => {
      const res = await gasPost('guardarPresupuesto', payload);
      if (!res.success) throw new Error(res.message || 'Error guardando presupuesto');
      return res;
    },
    onSuccess: () => {
      clearShortApiCache();
      queryClient.invalidateQueries({ queryKey: PRESUPUESTOS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ['presupuesto-v2'] });
    },
  });

  const ejecutarPresupuestoFijoMutation = useMutation({
    mutationFn: async (payload: EjecutarPresupuestoPayload) => {
      const res = await gasPost('ejecutarPresupuestoFijo', payload);
      if (!res.success) throw new Error(res.message || 'Error ejecutando presupuesto');
      return res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PRESUPUESTOS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: MOVIMIENTOS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: CUENTAS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: METRICAS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ['dashboard-v2'] });
      queryClient.invalidateQueries({ queryKey: ['presupuesto-v2'] });
    },
  });

  const data = query.data;

  return {
    ...query,
    presupuestos: data?.items || [],
    fijos: data?.fijos || [],
    variables: data?.variables || [],
    totalPresupuestado: data?.totalPresupuestado || 0,
    totalGastado: data?.totalGastado || 0,
    totalIngresosMes: data?.totalIngresosMes,
    pendienteFijo: data?.pendienteFijo || 0,
    guardarPresupuesto: guardarPresupuestoMutation.mutateAsync,
    isSaving: guardarPresupuestoMutation.isPending,
    ejecutarPresupuestoFijo: ejecutarPresupuestoFijoMutation.mutateAsync,
    isEjecutando: ejecutarPresupuestoFijoMutation.isPending,
  };
}
