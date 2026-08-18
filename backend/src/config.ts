import 'dotenv/config'

const isProduction = process.env.NODE_ENV === 'production'

function requireProductionSecret(value: string, name: string) {
  if (isProduction && (!value || value === 'change-me' || value === 'change-me-jwt-secret')) {
    throw new Error(`${name} 不能使用默认值，请通过环境变量设置真实值`)
  }
  return value
}

const mysqlPassword = process.env.MYSQL_PASSWORD || 'change-me'
const jwtSecret = process.env.JWT_SECRET || 'change-me-jwt-secret'
const adminPass = process.env.ADMIN_PASS || 'change-me'

requireProductionSecret(mysqlPassword, 'MYSQL_PASSWORD')
requireProductionSecret(jwtSecret, 'JWT_SECRET')
requireProductionSecret(adminPass, 'ADMIN_PASS')

export const config = {
  port: Number(process.env.PORT || 3000),
  corsOrigin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean) : false,
  mysql: {
    host: process.env.MYSQL_HOST || 'mysql',
    port: Number(process.env.MYSQL_PORT || 3306),
    database: process.env.MYSQL_DATABASE || 'asset',
    user: process.env.MYSQL_USER || 'asset',
    password: mysqlPassword
  },
  jwtSecret,
  adminUser: process.env.ADMIN_USER || 'admin',
  adminPass
}
