export const GOOGLE_CONFIG = {
  CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID || '',
  SCOPES: [
    'https://www.googleapis.com/auth/drive.file',
    'https://www.googleapis.com/auth/userinfo.email',
    'https://www.googleapis.com/auth/userinfo.profile',
  ].join(' '),
  SPREADSHEET_TITLE: 'EfinanceLite - Mis Finanzas',
  APP_PROPERTY_KEY: 'efinanceLiteApp',
  APP_PROPERTY_VAL: 'v1',
};

export const API_CONFIG = {
  DEFAULT_MASTER_PIN: process.env.EXPO_PUBLIC_MASTER_PIN || '141516',
  CACHE_TIME_MS: 1000 * 60 * 5,
  STALE_TIME_MS: 1000 * 60 * 3,
};

export const STORAGE_KEYS = {
  PRIVACY_MODE: '@efinance_lite_privacy_mode',
  LAST_SELECTED_ACCOUNT: '@efinance_lite_last_account',
  THEME_PREFERENCE: '@efinance_lite_theme_preference',
  ACCENT_COLOR: '@efinance_lite_accent_color',
  CUSTOM_THEME_COLORS: '@efinance_lite_custom_theme_colors',
  BIOMETRICS_ENABLED: '@efinance_lite_biometrics_enabled',
  WEBAUTHN_CREDENTIAL_ID: '@efinance_lite_webauthn_cred_id',
  CUSTOM_MASTER_PIN: '@efinance_lite_custom_master_pin',
  OFFLINE_MUTATION_QUEUE: '@efinance_lite_offline_queue',
  DISABLED_ACCOUNTS_MAP: '@efinance_lite_disabled_accounts_map',
  CUSTOM_ENTITIES_LIST: '@efinance_lite_custom_entities_list',
  GOOGLE_AUTH_SESSION: '@efinance_lite_google_auth_session',
  USER_SPREADSHEET_ID: '@efinance_lite_spreadsheet_id',
};
