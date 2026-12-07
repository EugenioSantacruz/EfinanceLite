import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQueryClient } from '@tanstack/react-query';
import { usePresupuestos, PRESUPUESTOS_QUERY_KEY } from './usePresupuestos';
import { useMetricas } from './useMetricas';
import { gasPost } from '../services/api';
import { Presupuesto, TipoPresupuesto } from '../types/domain';

export interface PlanRubroDraft {
  draftId: string;
  rowIndex?: number;
  categoriaMacro: string;
  subcategoria: string;
  tipoPresupuesto: TipoPresupuesto;
  diaVencimiento: number;
  limite: number;
  limiteOriginal: number;
  activo: boolean;
  esNuevo?: boolean;
}

interface StoredPlanDraft {
  monthKey: string;
  ingresoEsperado: number;
  rubros: PlanRubroDraft[];
  updatedAt: string;
}

const MONTH_NAMES_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

export function getNextMonthInfo() {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const year = next.getFullYear();
  const monthIdx = next.getMonth();
  const monthKey = `${year}-${String(monthIdx + 1).padStart(2, '0')}`;
  const monthLabel = `${MONTH_NAMES_ES[monthIdx]} ${year}`;
  return { monthKey, monthLabel, monthName: MONTH_NAMES_ES[monthIdx] };
}

function mapPresupuestoToDraft(p: Presupuesto, idx: number): PlanRubroDraft {
  const macro = p.categoriaMacro || p.macro || 'Categoría';
  const sub = p.subcategoria || 'TODAS';
  const limite = Number(p.limite) || 0;
  return {
    draftId: p.rowIndex ? `row-${p.rowIndex}` : `draft-${macro}-${sub}-${idx}`,
    rowIndex: p.rowIndex,
    categoriaMacro: macro,
    subcategoria: sub,
    tipoPresupuesto: p.tipoPresupuesto === 'Fijo' ? 'Fijo' : 'Variable',
    diaVencimiento: Number(p.diaVencimiento) >= 1 && Number(p.diaVencimiento) <= 31 ? Number(p.diaVencimiento) : 5,
    limite,
    limiteOriginal: limite,
    activo: true,
    esNuevo: false,
  };
}

export function usePlanPresupuesto() {
  const queryClient = useQueryClient();
  const { monthKey, monthLabel, monthName } = useMemo(() => getNextMonthInfo(), []);
  const storageKey = `@efinance_next_month_draft_${monthKey}`;

  const {
    presupuestos,
    totalIngresosMes,
    isLoading: loadingPresupuestos,
    guardarPresupuesto,
  } = usePresupuestos();
  const { metricas, isLoading: loadingMetricas } = useMetricas();

  const defaultIngreso = useMemo(() => {
    return totalIngresosMes ?? metricas?.ingresosMesPYG ?? 0;
  }, [totalIngresosMes, metricas?.ingresosMesPYG]);

  const [ingresoEsperado, setIngresoEsperadoState] = useState<number>(0);
  const ingresoEsperadoRef = useRef<number>(0);
  ingresoEsperadoRef.current = ingresoEsperado;
  const [rubros, setRubros] = useState<PlanRubroDraft[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [applyProgress, setApplyProgress] = useState<{ done: number; total: number } | null>(null);

  const persistDraft = useCallback(
    async (nextIngreso: number, nextRubros: PlanRubroDraft[]) => {
      try {
        const payload: StoredPlanDraft = {
          monthKey,
          ingresoEsperado: nextIngreso,
          rubros: nextRubros,
          updatedAt: new Date().toISOString(),
        };
        await AsyncStorage.setItem(storageKey, JSON.stringify(payload));
      } catch {}
    },
    [monthKey, storageKey]
  );

  // Cargar borrador guardado o clonar desde el mes actual
  useEffect(() => {
    if (isLoaded || loadingPresupuestos) return;

    let cancelled = false;
    AsyncStorage.getItem(storageKey)
      .then((raw) => {
        if (cancelled) return;
        if (raw) {
          const parsed = JSON.parse(raw) as StoredPlanDraft;
          if (Array.isArray(parsed.rubros) && parsed.rubros.length > 0) {
            setIngresoEsperadoState(
              typeof parsed.ingresoEsperado === 'number' && parsed.ingresoEsperado > 0
                ? parsed.ingresoEsperado
                : defaultIngreso
            );
            setRubros(parsed.rubros);
            setIsLoaded(true);
            return;
          }
        }
        if (presupuestos.length === 0) {
          setIngresoEsperadoState(defaultIngreso);
          setRubros([]);
          setIsLoaded(true);
          return;
        }
        const cloned = presupuestos.map(mapPresupuestoToDraft);
        setIngresoEsperadoState(defaultIngreso);
        setRubros(cloned);
        setIsLoaded(true);
        persistDraft(defaultIngreso, cloned);
      })
      .catch(() => {
        if (cancelled) return;
        const cloned = presupuestos.map(mapPresupuestoToDraft);
        setIngresoEsperadoState(defaultIngreso);
        setRubros(cloned);
        setIsLoaded(true);
      });

    return () => {
      cancelled = true;
    };
  }, [isLoaded, loadingPresupuestos, presupuestos, storageKey, defaultIngreso, persistDraft]);

  // Si defaultIngreso llegó después de cargar y estaba en 0, actualizarlo
  useEffect(() => {
    if (isLoaded && ingresoEsperado === 0 && defaultIngreso > 0) {
      setIngresoEsperadoState(defaultIngreso);
      persistDraft(defaultIngreso, rubros);
    }
  }, [isLoaded, ingresoEsperado, defaultIngreso, rubros, persistDraft]);

  const setIngresoEsperado = useCallback(
    (monto: number) => {
      const safe = Math.max(0, Math.round(monto));
      ingresoEsperadoRef.current = safe;
      setIngresoEsperadoState(safe);
      persistDraft(safe, rubros);
    },
    [rubros, persistDraft]
  );

  const updateRubroLimite = useCallback(
    (draftId: string, nuevoLimite: number) => {
      const safe = Math.max(0, Math.round(nuevoLimite));
      setRubros((prev) => {
        const next = prev.map((r) => (r.draftId === draftId ? { ...r, limite: safe } : r));
        persistDraft(ingresoEsperadoRef.current, next);
        return next;
      });
    },
    [persistDraft]
  );

  const toggleRubroActivo = useCallback(
    (draftId: string) => {
      setRubros((prev) => {
        const next = prev.map((r) => (r.draftId === draftId ? { ...r, activo: !r.activo } : r));
        persistDraft(ingresoEsperadoRef.current, next);
        return next;
      });
    },
    [persistDraft]
  );

  const addRubroDraft = useCallback(
    (nuevo: {
      categoriaMacro: string;
      subcategoria: string;
      tipoPresupuesto: TipoPresupuesto;
      limite: number;
      diaVencimiento?: number;
    }) => {
      const item: PlanRubroDraft = {
        draftId: `new-${Date.now()}`,
        categoriaMacro: nuevo.categoriaMacro,
        subcategoria: nuevo.subcategoria || 'TODAS',
        tipoPresupuesto: nuevo.tipoPresupuesto,
        diaVencimiento: nuevo.diaVencimiento || 5,
        limite: Math.max(0, Math.round(nuevo.limite)),
        limiteOriginal: 0,
        activo: true,
        esNuevo: true,
      };
      setRubros((prev) => {
        const next = [item, ...prev];
        persistDraft(ingresoEsperadoRef.current, next);
        return next;
      });
    },
    [persistDraft]
  );

  const resetFromCurrentMonth = useCallback(async () => {
    const cloned = presupuestos.map(mapPresupuestoToDraft);
    setIngresoEsperadoState(defaultIngreso);
    setRubros(cloned);
    await persistDraft(defaultIngreso, cloned);
  }, [presupuestos, defaultIngreso, persistDraft]);

  const activos = useMemo(() => rubros.filter((r) => r.activo), [rubros]);
  const totalPlanificado = useMemo(
    () => activos.reduce((acc, r) => acc + r.limite, 0),
    [activos]
  );
  const totalFijos = useMemo(
    () =>
      activos
        .filter((r) => r.tipoPresupuesto === 'Fijo')
        .reduce((acc, r) => acc + r.limite, 0),
    [activos]
  );
  const totalVariables = useMemo(
    () =>
      activos
        .filter((r) => r.tipoPresupuesto === 'Variable')
        .reduce((acc, r) => acc + r.limite, 0),
    [activos]
  );

  const resultadoProyectado = ingresoEsperado - totalPlanificado;
  const ratioFijosPct = ingresoEsperado > 0 ? (totalFijos / ingresoEsperado) * 100 : 0;

  const rubrosModificados = useMemo(
    () =>
      rubros.filter(
        (r) =>
          (r.activo && (r.esNuevo || r.limite !== r.limiteOriginal)) ||
          (!r.activo && !r.esNuevo && r.limiteOriginal > 0)
      ),
    [rubros]
  );

  const applyPlanToSheets = useCallback(async () => {
    const toApply = rubros.filter(
      (r) =>
        (r.activo && (r.esNuevo || r.limite !== r.limiteOriginal)) ||
        (!r.activo && !r.esNuevo && r.limiteOriginal > 0)
    );
    if (toApply.length === 0) return { applied: 0 };

    setIsApplying(true);
    setApplyProgress({ done: 0, total: toApply.length });

    const payloadItems = toApply.map((item) => ({
      rowIndex: item.rowIndex,
      categoriaMacro: item.categoriaMacro,
      macro: item.categoriaMacro,
      subcategoria: item.subcategoria || 'TODAS',
      limite: item.activo ? item.limite : 0,
      tipoPresupuesto: item.tipoPresupuesto,
      diaVencimiento: item.tipoPresupuesto === 'Fijo' ? item.diaVencimiento : 1,
      alerta: 0.8,
    }));

    let applied = 0;
    try {
      // 1. Intentar escritura masiva en 1 solo POST (guardarPresupuestosBatch)
      const batchRes = await gasPost('guardarPresupuestosBatch', { items: payloadItems });

      if (batchRes.success) {
        applied = toApply.length;
        setApplyProgress({ done: applied, total: toApply.length });
      } else {
        // Fallback paralelo por bloques de 4 sin disparar invalidaciones intermedias
        const CHUNK_SIZE = 4;
        for (let i = 0; i < payloadItems.length; i += CHUNK_SIZE) {
          const chunk = payloadItems.slice(i, i + CHUNK_SIZE);
          const results = await Promise.all(
            chunk.map((p) => gasPost('guardarPresupuesto', p))
          );
          const failed = results.find((r) => !r.success);
          if (failed) {
            throw new Error(failed.message || 'Error guardando presupuesto');
          }
          applied += chunk.length;
          setApplyProgress({ done: applied, total: toApply.length });
        }
      }

      const synced = rubros.map((r) =>
        r.activo
          ? { ...r, limiteOriginal: r.limite, esNuevo: false }
          : { ...r, limite: 0, limiteOriginal: 0, esNuevo: false }
      );
      setRubros(synced);
      await persistDraft(ingresoEsperadoRef.current, synced);
      queryClient.invalidateQueries({ queryKey: PRESUPUESTOS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ['presupuesto-v2'] });
      return { applied };
    } finally {
      setIsApplying(false);
      setApplyProgress(null);
    }
  }, [rubros, persistDraft, queryClient]);

  return {
    monthKey,
    monthLabel,
    monthName,
    ingresoEsperado,
    defaultIngreso,
    rubros,
    totalPlanificado,
    totalFijos,
    totalVariables,
    resultadoProyectado,
    ratioFijosPct,
    cambiosCount: rubrosModificados.length,
    isLoading: (loadingPresupuestos || loadingMetricas) && !isLoaded,
    isApplying,
    applyProgress,
    setIngresoEsperado,
    updateRubroLimite,
    toggleRubroActivo,
    addRubroDraft,
    resetFromCurrentMonth,
    applyPlanToSheets,
  };
}
