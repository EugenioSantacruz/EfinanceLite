import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { gasPost, gasGet } from '../services/api';
import { Movimiento } from '../types/domain';
import { getTodayISODate } from '../utils/dates';

export const MOVIMIENTOS_QUERY_KEY = ['movimientos'];

function invalidateAllFinancialQueries(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: MOVIMIENTOS_QUERY_KEY });
  queryClient.invalidateQueries({ queryKey: ['metricas'] });
  queryClient.invalidateQueries({ queryKey: ['cuentas'] });
  queryClient.invalidateQueries({ queryKey: ['presupuestos'] });
  queryClient.invalidateQueries({ queryKey: ['dashboard-v2'] });
  queryClient.invalidateQueries({ queryKey: ['presupuesto-v2'] });
}

export function useMovimientos(limite: number = 100) {
  const queryClient = useQueryClient();
  const fetchLimit = Math.max(100, limite);
  const queryKey = [...MOVIMIENTOS_QUERY_KEY, fetchLimit];

  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const res = await gasGet<Movimiento[]>('getMovimientosRecientes', { limite: String(fetchLimit) });
      if (Array.isArray(res)) return res as Movimiento[];
      if (res.success && res.movimientos) return res.movimientos;
      if (res.data && Array.isArray(res.data)) return res.data as Movimiento[];
      return [] as Movimiento[];
    },
  });

  const registrarMovimientoMutation = useMutation({
    mutationFn: async (payload: Partial<Movimiento>) => {
      const res = await gasPost('registrarMovimiento', payload);
      if (!res.success) throw new Error(res.message || 'Error registrando movimiento');
      return res;
    },
    onMutate: async (nuevoMov) => {
      await queryClient.cancelQueries({ queryKey: MOVIMIENTOS_QUERY_KEY });
      const previousMovs = queryClient.getQueryData<Movimiento[]>(queryKey);

      const monto = Number(nuevoMov.monto || 0);
      const moneda = nuevoMov.moneda || 'PYG';
      const tasaCambio = Number(nuevoMov.tasaCambio || (moneda === 'USD' ? 7550 : 1));
      const montoPYG =
        nuevoMov.montoPYG !== undefined
          ? Number(nuevoMov.montoPYG)
          : moneda === 'USD'
          ? Math.round(monto * (tasaCambio || 7550))
          : monto;

      const optimisticItem: Movimiento = {
        id: `TEMP-${Date.now()}`,
        fecha: nuevoMov.fecha || getTodayISODate(),
        tipo: nuevoMov.tipo || 'Gasto',
        idCuenta: nuevoMov.idCuenta || '',
        categoriaMacro: nuevoMov.categoriaMacro || 'General',
        subcategoria: nuevoMov.subcategoria || 'General',
        monto,
        moneda,
        tasaCambio,
        montoPYG,
        descripcion: nuevoMov.descripcion || '',
      };

      queryClient.setQueryData<Movimiento[]>(queryKey, (old) => [
        optimisticItem,
        ...(old || []),
      ]);

      return { previousMovs };
    },
    onError: (_err, _newMov, context) => {
      if (context?.previousMovs) {
        queryClient.setQueryData(queryKey, context.previousMovs);
      }
    },
    onSettled: () => {
      invalidateAllFinancialQueries(queryClient);
    },
  });

  const registrarCompraCuotasMutation = useMutation({
    mutationFn: async (payload: {
      idCuenta: string;
      descripcion: string;
      montoTotalPYG: number;
      cuotasTotales: number;
      mesInicio: string;
      categoriaMacro?: string;
      fecha?: string;
    }) => {
      const res = await gasPost('registrarCompraCuotas', payload);
      if (!res.success) throw new Error(res.message || 'Error registrando compra en cuotas');
      return res;
    },
    onSuccess: () => {
      invalidateAllFinancialQueries(queryClient);
    },
  });

  const actualizarMovimientoMutation = useMutation({
    mutationFn: async (payload: Partial<Movimiento>) => {
      const res = await gasPost('actualizarMovimiento', payload);
      if (!res.success) throw new Error(res.message || 'Error actualizando movimiento');
      return res;
    },
    onSuccess: () => {
      invalidateAllFinancialQueries(queryClient);
    },
  });

  const eliminarMovimientoMutation = useMutation({
    mutationFn: async (rowIndex: number) => {
      const res = await gasPost('eliminarMovimiento', { rowIndex });
      if (!res.success) throw new Error(res.message || 'Error eliminando movimiento');
      return res;
    },
    onSuccess: () => {
      invalidateAllFinancialQueries(queryClient);
    },
  });

  const transferirMutation = useMutation({
    mutationFn: async (payload: {
      origenId: string;
      destinoId: string;
      idCuentaOrigen?: string;
      idCuentaDestino?: string;
      nombreCuentaOrigen?: string;
      nombreCuentaDestino?: string;
      monto: number;
      montoDestino?: number;
      moneda?: string;
      monedaOrigen?: string;
      monedaDestino?: string;
      tasa?: number;
      fecha?: string;
      nota?: string;
    }) => {
      const res = await gasPost('registrarTransferencia', {
        ...payload,
        idCuentaOrigen: payload.idCuentaOrigen || payload.origenId,
        idCuentaDestino: payload.idCuentaDestino || payload.destinoId,
      });
      if (!res.success) throw new Error(res.message || 'Error registrando transferencia');
      return res;
    },
    onSuccess: () => {
      invalidateAllFinancialQueries(queryClient);
    },
  });

  return {
    ...query,
    movimientos: (query.data || []).slice(0, limite),
    registrarMovimiento: registrarMovimientoMutation.mutateAsync,
    isRegistering: registrarMovimientoMutation.isPending || registrarCompraCuotasMutation.isPending,
    registrarCompraCuotas: registrarCompraCuotasMutation.mutateAsync,
    actualizarMovimiento: actualizarMovimientoMutation.mutateAsync,
    isUpdating: actualizarMovimientoMutation.isPending,
    eliminarMovimiento: eliminarMovimientoMutation.mutateAsync,
    isDeleting: eliminarMovimientoMutation.isPending,
    registrarTransferencia: transferirMutation.mutateAsync,
    isTransferring: transferirMutation.isPending,
  };
}
