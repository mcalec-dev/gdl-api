module.exports = {
  apps: [
    {
      name: 'gdl-api',
      script: 'server.js',
      cwd: __dirname,
      instances: 1,
      exec_mode: 'fork',
      watch: false,
      ignore_watch: ['node_modules', 'public', 'logs', 'views'],
      max_memory_restart: '1G',
      kill_signal: 'SIGTERM',
      kill_timeout: 10000,
      env: {},
      env_production: {
        NODE_ENV: 'production',
      },
      env_development: {
        NODE_ENV: 'development',
      },
      error_file: './logs/error.log',
      out_file: './logs/out.log',
      merge_logs: false,
      log_date_format: 'MM-DD-YYYY HH:mm:ss Z',
    },
  ],
}
