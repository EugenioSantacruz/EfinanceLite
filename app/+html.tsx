import React from 'react';
import { ScrollViewStyleReset } from 'expo-router/html';

export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover"
        />

        {/* Configuración PWA para iPhone (iOS Safari Standalone) */}
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="Efinance" />
        <meta name="theme-color" content="#1E40AF" />

        {/* Web App Manifest & Apple Touch Icon */}
        <link rel="manifest" href="/manifest.json" />
        <link rel="apple-touch-icon" href="/icon.svg" />

        {/* Preconexión a orígenes críticos para reducir latencia del primer request */}
        <link rel="preconnect" href="https://accounts.google.com" />
        <link rel="preconnect" href="https://sheets.googleapis.com" />
        <link rel="preconnect" href="https://www.googleapis.com" />
        <script src="https://accounts.google.com/gsi/client" async defer />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Exo+2:wght@600;700;800&display=swap"
        />

        <ScrollViewStyleReset />
      </head>
      <body style={{ backgroundColor: '#F8FAFC', margin: 0, padding: 0 }}>
        {children}
      </body>
    </html>
  );
}
