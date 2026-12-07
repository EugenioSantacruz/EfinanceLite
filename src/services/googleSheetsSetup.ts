import { GOOGLE_CONFIG } from '../constants/config';

const DRIVE_FILES_URL = 'https://www.googleapis.com/drive/v3/files';
const SHEETS_API_URL = 'https://sheets.googleapis.com/v4/spreadsheets';

export interface SheetTabDefinition {
  title: string;
  headers: string[];
  initialRows?: (string | number | boolean)[][];
}

export const EFINANCE_LITE_SHEETS: SheetTabDefinition[] = [
  {
    title: 'Config',
    headers: ['ID', 'Tipo', 'CategoriaMacro', 'Subcategoria'],
    initialRows: [
      ['CAT-1', 'Gasto', 'Alimentación', 'Supermercado'],
      ['CAT-2', 'Gasto', 'Alimentación', 'Restaurantes'],
      ['CAT-3', 'Gasto', 'Transporte', 'Movilidad / Uber'],
      ['CAT-4', 'Gasto', 'Vivienda', 'Alquiler / Expensas'],
      ['CAT-5', 'Gasto', 'Vivienda', 'Servicios (Luz/Agua/Internet)'],
      ['CAT-6', 'Gasto', 'Salud', 'Farmacia'],
      ['CAT-7', 'Gasto', 'Ocio', 'Entretenimiento'],
      ['CAT-8', 'Gasto', 'Compras', 'Ropa / Varios'],
      ['CAT-9', 'Ingreso', 'Salario', 'Sueldo'],
      ['CAT-10', 'Ingreso', 'Otros Ingresos', 'Extra / Freelance'],
      ['CAT-11', 'Retorno', 'Retorno / Reembolso', 'Cashback / Devolución'],
    ],
  },
  {
    title: 'Cuentas_Tarjetas',
    headers: [
      'ID',
      'Nombre',
      'Tipo',
      'Moneda',
      'LimiteCredito',
      'FechaCierre',
      'FechaVencimiento',
      'PagoMinimo',
      'EstadoPago',
      'Activa',
    ],
    initialRows: [['CTA-1', 'Efectivo', 'Efectivo', 'PYG', 0, '-', '-', 0, 'Pendiente', true]],
  },
  {
    title: 'Movimientos',
    headers: [
      'ID',
      'Fecha',
      'Tipo',
      'ID_Cuenta',
      'CategoriaMacro',
      'Subcategoria',
      'Monto',
      'Moneda',
      'TasaCambio',
      'MontoPYG',
      'Descripcion',
    ],
  },
  {
    title: 'Cuotas_Proyectadas',
    headers: [
      'ID',
      'FechaCompra',
      'Descripcion',
      'ID_Cuenta',
      'CategoriaMacro',
      'Subcategoria',
      'CuotaActual',
      'TotalCuotas',
      'MontoCuota',
      'Moneda',
      'MontoPYG',
      'Estado',
    ],
  },
  {
    title: 'Prestamos',
    headers: [
      'ID',
      'Entidad',
      'NroCuota',
      'TotalCuotas',
      'FechaVencimiento',
      'Capital',
      'Interes',
      'Seguro',
      'IVA',
      'CuotaTotalPYG',
      'Estado',
      'FechaPago',
    ],
  },
  {
    title: 'Presupuestos',
    headers: [
      'CategoriaMacro',
      'Subcategoria',
      'Limite',
      'AlertaPct',
      'Tipo',
      'DiaVencimiento',
      'UltimoMesEjecutado',
      'IdMovimientoEjecutado',
    ],
  },
  {
    title: 'Cotizaciones',
    headers: ['Fecha', 'MonedaOrigen', 'MonedaDestino', 'Tasa'],
    initialRows: [[new Date().toISOString().slice(0, 10), 'USD', 'PYG', 7500]],
  },
];

async function googleFetch(url: string, accessToken: string, init?: RequestInit) {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    const err = new Error(`Google API ${res.status}: ${text || res.statusText}`) as Error & {
      status?: number;
    };
    err.status = res.status;
    throw err;
  }
  return res.json();
}

export async function findExistingUserSpreadsheet(accessToken: string): Promise<string | null> {
  const query = encodeURIComponent(
    `appProperties has { key='${GOOGLE_CONFIG.APP_PROPERTY_KEY}' and value='${GOOGLE_CONFIG.APP_PROPERTY_VAL}' } and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false`
  );
  const data = await googleFetch(
    `${DRIVE_FILES_URL}?q=${query}&fields=files(id,name)&pageSize=5`,
    accessToken
  );
  const files = Array.isArray(data?.files) ? data.files : [];
  return files.length > 0 ? String(files[0].id) : null;
}

export async function createUserSpreadsheet(accessToken: string): Promise<string> {
  const createPayload = {
    properties: {
      title: GOOGLE_CONFIG.SPREADSHEET_TITLE,
      locale: 'es_PY',
      timeZone: 'America/Asuncion',
    },
    sheets: EFINANCE_LITE_SHEETS.map((tab, index) => ({
      properties: {
        sheetId: index + 1,
        title: tab.title,
        gridProperties: {
          frozenRowCount: 1,
        },
      },
    })),
  };

  const created = await googleFetch(SHEETS_API_URL, accessToken, {
    method: 'POST',
    body: JSON.stringify(createPayload),
  });

  const spreadsheetId = String(created.spreadsheetId);

  // Marcar appProperties en Drive para encontrarlo automáticamente en futuros logins
  await googleFetch(`${DRIVE_FILES_URL}/${encodeURIComponent(spreadsheetId)}`, accessToken, {
    method: 'PATCH',
    body: JSON.stringify({
      appProperties: {
        [GOOGLE_CONFIG.APP_PROPERTY_KEY]: GOOGLE_CONFIG.APP_PROPERTY_VAL,
      },
    }),
  });

  // Cargar encabezados y filas iniciales en un único batchUpdate
  const valueRanges = EFINANCE_LITE_SHEETS.map((tab) => {
    const values = [tab.headers, ...(tab.initialRows || [])];
    return {
      range: `'${tab.title}'!A1`,
      majorDimension: 'ROWS',
      values,
    };
  });

  await googleFetch(
    `${SHEETS_API_URL}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: valueRanges,
      }),
    }
  );

  return spreadsheetId;
}

export async function findOrCreateUserSpreadsheet(accessToken: string): Promise<{
  spreadsheetId: string;
  createdNew: boolean;
}> {
  const existingId = await findExistingUserSpreadsheet(accessToken);
  if (existingId) {
    return { spreadsheetId: existingId, createdNew: false };
  }
  const newId = await createUserSpreadsheet(accessToken);
  return { spreadsheetId: newId, createdNew: true };
}
