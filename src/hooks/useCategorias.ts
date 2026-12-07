import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { gasGet, gasPost } from '../services/api';
import { Categoria } from '../types/domain';

export const CATEGORIAS_QUERY_KEY = ['categorias'];
const CUSTOM_CATEGORIES_KEY = '@efinance_custom_categories_list';

async function getCustomCategoriesLocal(): Promise<Categoria[]> {
  try {
    const raw = await AsyncStorage.getItem(CUSTOM_CATEGORIES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

async function addCustomCategoryLocal(cat: Categoria): Promise<void> {
  try {
    const list = await getCustomCategoriesLocal();
    await AsyncStorage.setItem(CUSTOM_CATEGORIES_KEY, JSON.stringify([cat, ...list]));
  } catch {}
}

export function useCategorias() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: CATEGORIAS_QUERY_KEY,
    queryFn: async () => {
      const [res, customCats]: [any, Categoria[]] = await Promise.all([
        gasGet<Categoria[]>('getCategorias'),
        getCustomCategoriesLocal(),
      ]);
      const rawArray: any[] = Array.isArray(res)
        ? res
        : Array.isArray(res?.categorias)
        ? res.categorias
        : Array.isArray(res?.data)
        ? res.data
        : [];

      const mapped = rawArray.map((c) => ({
        ...c,
        categoriaMacro: c.categoriaMacro || c.macro || '',
      })) as Categoria[];

      return [...customCats, ...mapped];
    },
  });

  const guardarCategoriaMutation = useMutation({
    mutationFn: async (payload: Partial<Categoria>) => {
      const nuevaCat: Categoria = {
        id: payload.id || 'CAT-' + Date.now(),
        tipo: payload.tipo || 'Gasto',
        categoriaMacro: payload.categoriaMacro || payload.macro || 'General',
        subcategoria: payload.subcategoria || 'General',
      };
      await addCustomCategoryLocal(nuevaCat);
      try {
        await gasPost('guardarCategoria', nuevaCat);
      } catch {}
      return { success: true, data: nuevaCat };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CATEGORIAS_QUERY_KEY });
    },
  });

  const categorias = query.data || [];

  const macrosIngreso = Array.from(
    new Set(categorias.filter((c) => c.tipo === 'Ingreso').map((c) => c.categoriaMacro))
  ).filter(Boolean);

  const macrosGasto = Array.from(
    new Set(categorias.filter((c) => c.tipo === 'Gasto').map((c) => c.categoriaMacro))
  ).filter(Boolean);

  return {
    ...query,
    categorias,
    macrosIngreso,
    macrosGasto,
    guardarCategoria: guardarCategoriaMutation.mutateAsync,
    isSavingCategoria: guardarCategoriaMutation.isPending,
  };
}
