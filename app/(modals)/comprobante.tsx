import React from 'react';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SuccessReceiptTemplate, ReceiptDetailItem } from '../../src/templates/SuccessReceiptTemplate';
import { formatDateDMY, getTodayISODate } from '../../src/utils/dates';

export default function ComprobanteModal() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    title?: string;
    subtitle?: string;
    montoFormatted?: string;
    cuentaNombre?: string;
    cuentaDestinoNombre?: string;
    categoria?: string;
    fecha?: string;
    descripcion?: string;
  }>();

  const details: ReceiptDetailItem[] = [
    {
      label: 'MONTO TOTAL',
      value: params.montoFormatted || 'Gs. 0',
      isHighlight: true,
    },
    {
      label: params.cuentaDestinoNombre ? 'CUENTA ORIGEN' : 'CUENTA',
      value: params.cuentaNombre || '-',
    },
  ];

  if (params.cuentaDestinoNombre) {
    details.push({
      label: 'CUENTA DESTINO',
      value: params.cuentaDestinoNombre,
    });
  }

  if (params.categoria) {
    details.push({
      label: 'CATEGORÍA',
      value: params.categoria,
    });
  }

  details.push(
    {
      label: 'FECHA DE OPERACIÓN',
      value: formatDateDMY(params.fecha || getTodayISODate()),
    },
    {
      label: 'DETALLE',
      value: params.descripcion || 'Sin nota adicional',
    }
  );

  return (
    <SuccessReceiptTemplate
      title={params.title || '¡Operación Exitosa!'}
      subtitle={params.subtitle || 'Sincronizado con Google Sheets.'}
      details={details}
      primaryButtonTitle="Volver al Inicio"
      onPrimaryPress={() => router.replace('/')}
      secondaryButtonTitle="Nueva Operación"
      onSecondaryPress={() => router.replace('/(modals)/registrar')}
    />
  );
}

