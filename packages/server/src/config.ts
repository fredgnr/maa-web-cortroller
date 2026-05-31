export const config = {
  port: process.env.PORT ? parseInt(process.env.PORT) : 3001,
  dbPath: process.env.DB_PATH || 'data/maa.db',
  nodeEnv: process.env.NODE_ENV || 'development',
  /** HTTPS 证书路径（可选，Docker volume 挂载） */
  sslKeyPath: process.env.SSL_KEY_PATH || '',
  sslCertPath: process.env.SSL_CERT_PATH || '',
};
