import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { gasGet, gasPost } from '../services/api';

export const COTIZACION_QUERY_KEY = ['cotizacion'];

export function useCotizacion() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: COTIZACION_QUERY_KEY,
    queryFn: async () => {
      const res = await gasGet<{ cotizacion: number }>('getUltimaCotizacion');
      if (res && typeof (res as any).cotizacion === 'number') return (res as any).cotizacion;
      if (typeof res === 'number') return res;
      return 7500;
    },
  });

  const actualizarCotizacionMutation = useMutation({
    mutationFn: async (tasa: number) => {
      const res = await gasPost('guardarCotizacion', { tasa, tasaCambio: tasa });
      if (!res.success) throw new Error(res.message || 'Error actualizando cotización');
      return res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: COTIZACION_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ['metricas'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-v2'] });
    },
  });

  return {
    ...query,
    cotizacion: query.data || 7500,
    actualizarCotizacion: actualizarCotizacionMutation.mutateAsync,
    isUpdating: actualizarCotizacionMutation.isPending,
  };
}

