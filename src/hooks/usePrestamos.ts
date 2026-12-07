import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { gasGet, gasPost } from '../services/api';
import { PrestamoCuota } from '../types/domain';

export const PRESTAMOS_QUERY_KEY = ['prestamos'];

export function usePrestamos() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: PRESTAMOS_QUERY_KEY,
    queryFn: async () => {
      const res = await gasGet<PrestamoCuota[]>('getPrestamos');
      if (Array.isArray(res)) return res as PrestamoCuota[];
      if (res.success && res.prestamos) return res.prestamos;
      if (res.data && Array.isArray(res.data)) return res.data as PrestamoCuota[];
      return [] as PrestamoCuota[];
    },
  });

  const pagarCuotaMutation = useMutation({
    mutationFn: async (payload: {
      rowIndex: number;
      idCuentaOrigen: string;
      nombreCuentaOrigen?: string;
      entidad: string;
      nroCuota: number | string;
      cuotaTotalPYG: number;
      moneda?: string;
    }) => {
      const res = await gasPost('registrarPagoCuotaPrestamo', payload);
      if (!res.success) throw new Error(res.message || 'Error al registrar pago de cuota');
      return res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PRESTAMOS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ['cuentas'] });
      queryClient.invalidateQueries({ queryKey: ['movimientos'] });
      queryClient.invalidateQueries({ queryKey: ['metricas'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-v2'] });
    },
  });

  const cuotas = query.data || [];
  const cuotasPendientes = cuotas.filter((c) => c.estado === 'Pendiente');
  const cuotasPagadas = cuotas.filter((c) => c.estado === 'Pagado');

  return {
    ...query,
    cuotas,
    cuotasPendientes,
    cuotasPagadas,
    pagarCuota: pagarCuotaMutation.mutateAsync,
    isPayingCuota: pagarCuotaMutation.isPending,
  };
}

