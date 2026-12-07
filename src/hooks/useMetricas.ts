import { useQuery } from '@tanstack/react-query';
import { gasGet } from '../services/api';
import { MetricasDashboard } from '../types/domain';

export const METRICAS_QUERY_KEY = ['metricas'];

export function useMetricas() {
  const query = useQuery({
    queryKey: METRICAS_QUERY_KEY,
    queryFn: async () => {
      const res: any = await gasGet<MetricasDashboard>('getMetricasDashboard');

      // 1. Si viene del Mock local o envuelto en { metricas: ... }
      if (res?.metricas) return res.metricas as MetricasDashboard;
      if (res?.data && res.data.liquidezPYG !== undefined) return res.data as MetricasDashboard;

      // 2. Si viene directo de getMetricasDashboard() en ReadServices.gs:
      // { ingresos, gastos, balance, totalCash, deudaTarjetas, creditoDisponible, deudaPrestamos, desgloseCash, desgloseDeuda, desgloseCredito, desglosePrestamos, desgloseIngresos, desgloseGastos }
      if (res && (res.totalCash !== undefined || res.ingresos !== undefined)) {
        const liquidez = Number(res.totalCash) || 0;
        const deudaTC = Number(res.deudaTarjetas) || 0;
        const deudaPrest = Number(res.deudaPrestamos) || 0;
        const creditoDisp = Number(res.creditoDisponible) || 0;
        const tasaCambioActual = Number(res.cotizacion || res.tasaCambio) || 7550;

        return {
          patrimonioNetoPYG: liquidez - deudaTC - deudaPrest,
          liquidezPYG: liquidez,
          deudaTarjetasPYG: deudaTC,
          deudaPrestamosPYG: deudaPrest,
          creditoDisponiblePYG: creditoDisp,
          ingresosMesPYG: Number(res.ingresos) || 0,
          gastosMesPYG: Number(res.gastos) || 0,
          retornosMesPYG: Number(res.retornos) || 0,
          balanceMesPYG: Number(res.balance) || 0,
          tasaCambioActual,
          desgloses: {
            liquidez: (res.desgloseCash || [])
              .filter((item: any) => item.activa !== false)
              .map((item: any) => ({
                idCuenta: item.id,
                nombre: item.nombre,
                tipo: item.tipo || 'Banco',
                moneda: item.moneda || 'PYG',
                montoOriginal: Number(item.saldoMoneda ?? item.saldoPYG ?? 0),
                montoPYG: Number(item.saldoPYG ?? 0),
                porcentaje: liquidez > 0 ? Math.round((Number(item.saldoPYG || 0) / liquidez) * 100) : 0,
              })),
            deudaTarjetas: (res.desgloseDeuda || [])
              .filter((item: any) => item.activa !== false)
              .map((item: any) => {
                const moneda = item.moneda || 'PYG';
                const montoPYG = Number(item.deudaPYG ?? 0);
                const montoOriginal =
                  moneda === 'USD'
                    ? item.deudaMoneda != null
                      ? Number(item.deudaMoneda)
                      : Number((montoPYG / tasaCambioActual).toFixed(2))
                    : montoPYG;
                return {
                  idCuenta: item.id,
                  nombre: item.nombre,
                  tipo: 'Tarjeta Crédito',
                  moneda,
                  montoOriginal,
                  montoPYG,
                  limiteCredito: Number(item.limiteCredito ?? 0),
                  porcentaje: deudaTC > 0 ? Math.round((montoPYG / deudaTC) * 100) : 0,
                };
              }),
            creditoDisponible: (res.desgloseCredito || [])
              .filter((item: any) => item.activa !== false)
              .map((item: any) => {
                const moneda = item.moneda || 'PYG';
                const montoPYG = Number(item.disponiblePYG ?? 0);
                const montoOriginal =
                  moneda === 'USD'
                    ? item.disponibleMoneda != null
                      ? Number(item.disponibleMoneda)
                      : Number((montoPYG / tasaCambioActual).toFixed(2))
                    : montoPYG;
                return {
                  idCuenta: item.id,
                  nombre: item.nombre,
                  tipo: 'Tarjeta Crédito',
                  moneda,
                  montoOriginal,
                  montoPYG,
                  limiteCredito: Number(item.limiteCredito ?? 0),
                  porcentaje: creditoDisp > 0 ? Math.round((montoPYG / creditoDisp) * 100) : 0,
                };
              }),
            deudaPrestamos: (res.desglosePrestamos || []).map((item: any) => {
              const moneda = item.moneda || 'PYG';
              const montoPYG = Number(item.deudaPYG ?? 0);
              const montoOriginal =
                moneda === 'USD'
                  ? item.deudaMoneda != null
                    ? Number(item.deudaMoneda)
                    : Number((montoPYG / tasaCambioActual).toFixed(2))
                  : montoPYG;
              return {
                idCuenta: item.id,
                nombre: item.nombre,
                tipo: 'Préstamo',
                moneda,
                montoOriginal,
                montoPYG,
                porcentaje: deudaPrest > 0 ? Math.round((montoPYG / deudaPrest) * 100) : 0,
              };
            }),
            ingresosMes: (res.desgloseIngresos || []).map((item: any, idx: number) => ({
              idCuenta: item.idCuenta || String(idx),
              nombre: item.concepto || 'Ingreso',
              categoriaMacro: item.categoriaMacro || '',
              subcategoria: item.subcategoria || item.concepto || '',
              descripcion: item.descripcion || '',
              fecha: item.fecha || '',
              tipo: 'Banco',
              moneda: item.moneda || 'PYG',
              montoOriginal: Number(item.monto ?? item.montoPYG ?? 0),
              montoPYG: Number(item.montoPYG ?? 0),
              porcentaje: 0,
            })),
            gastosMes: (res.desgloseGastos || []).map((item: any, idx: number) => ({
              idCuenta: item.idCuenta || String(idx),
              nombre: item.concepto || 'Gasto',
              categoriaMacro: item.categoriaMacro || '',
              subcategoria: item.subcategoria || item.concepto || '',
              descripcion: item.descripcion || '',
              fecha: item.fecha || '',
              tipo: 'Banco',
              moneda: item.moneda || 'PYG',
              montoOriginal: Number(item.monto ?? item.montoPYG ?? 0),
              montoPYG: Number(item.montoPYG ?? 0),
              porcentaje: 0,
            })),
            retornosMes: (res.desgloseRetornos || []).map((item: any, idx: number) => ({
              idCuenta: item.idCuenta || String(idx),
              nombre: item.concepto || 'Retorno / Reembolso',
              categoriaMacro: item.categoriaMacro || 'Retorno / Reembolso',
              subcategoria: item.subcategoria || item.concepto || '',
              descripcion: item.descripcion || '',
              fecha: item.fecha || '',
              tipo: 'Banco',
              moneda: item.moneda || 'PYG',
              montoOriginal: Number(item.monto ?? item.montoPYG ?? 0),
              montoPYG: Number(item.montoPYG ?? 0),
              porcentaje: 0,
            })),
          },
        } as MetricasDashboard;
      }

      return {
        patrimonioNetoPYG: 0,
        liquidezPYG: 0,
        deudaTarjetasPYG: 0,
        deudaPrestamosPYG: 0,
        creditoDisponiblePYG: 0,
        ingresosMesPYG: 0,
        gastosMesPYG: 0,
        balanceMesPYG: 0,
        tasaCambioActual: 7550,
      } as MetricasDashboard;
    },
  });

  return {
    ...query,
    metricas: query.data,
  };
}
