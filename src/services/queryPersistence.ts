import AsyncStorage from '@react-native-async-storage/async-storage';
import { QueryClient } from '@tanstack/react-query';

const QUERY_CACHE_STORAGE_KEY = '@efinance_lite_query_cache_v1';
const MAX_CACHE_AGE_MS = 1000 * 60 * 60 * 24 * 7; // 7 días
const PERSIST_DEBOUNCE_MS = 800;

interface PersistedQueryEntry {
  queryKey: readonly unknown[];
  data: unknown;
  updatedAt: number;
}

interface PersistedQueryPayload {
  savedAt: number;
  entries: PersistedQueryEntry[];
}

const PERSISTABLE_ROOT_KEYS = new Set([
  'metricas',
  'cuentas',
  'movimientos',
  'presupuestos',
  'prestamos',
  'cotizacion',
  'categorias',
  'dashboard-v2',
  'presupuesto-v2',
  'simulador-v2',
]);

let persistTimer: ReturnType<typeof setTimeout> | null = null;
let initialized = false;

export function setupQueryPersistence(queryClient: QueryClient): void {
  if (initialized) return;
  initialized = true;

  // 1. Hidratar instantáneamente los últimos datos conocidos desde AsyncStorage
  AsyncStorage.getItem(QUERY_CACHE_STORAGE_KEY)
    .then((raw) => {
      if (!raw) return;
      const parsed = JSON.parse(raw) as PersistedQueryPayload;
      if (!parsed || !Array.isArray(parsed.entries)) return;

      const now = Date.now();
      if (now - (parsed.savedAt || 0) > MAX_CACHE_AGE_MS) {
        AsyncStorage.removeItem(QUERY_CACHE_STORAGE_KEY).catch(() => {});
        return;
      }

      parsed.entries.forEach((entry) => {
        if (!Array.isArray(entry.queryKey) || entry.data === undefined) return;
        // Solo hidratar si la query aún no recibió datos más frescos de la red
        const existing = queryClient.getQueryState(entry.queryKey);
        if (!existing?.dataUpdatedAt || existing.dataUpdatedAt < entry.updatedAt) {
          queryClient.setQueryData(entry.queryKey, entry.data, {
            updatedAt: entry.updatedAt,
          });
        }
      });
    })
    .catch(() => {});

  // 2. Persistir en segundo plano con debounce cuando se actualizan las queries
  queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated' || event.query.state.status !== 'success') {
      return;
    }
    const rootKey = String(event.query.queryKey[0] || '');
    if (!PERSISTABLE_ROOT_KEYS.has(rootKey)) {
      return;
    }

    if (persistTimer) {
      clearTimeout(persistTimer);
    }

    persistTimer = setTimeout(() => {
      persistTimer = null;
      try {
        const allQueries = queryClient.getQueryCache().getAll();
        const entries: PersistedQueryEntry[] = [];

        allQueries.forEach((q) => {
          const rKey = String(q.queryKey[0] || '');
          if (
            PERSISTABLE_ROOT_KEYS.has(rKey) &&
            q.state.status === 'success' &&
            q.state.data !== undefined
          ) {
            entries.push({
              queryKey: q.queryKey,
              data: q.state.data,
              updatedAt: q.state.dataUpdatedAt || Date.now(),
            });
          }
        });

        const payload: PersistedQueryPayload = {
          savedAt: Date.now(),
          entries,
        };
        AsyncStorage.setItem(QUERY_CACHE_STORAGE_KEY, JSON.stringify(payload)).catch(() => {});
      } catch {}
    }, PERSIST_DEBOUNCE_MS);
  });
}
