import 'dotenv/config'

export const config = {
  port: Number(process.env.PORT || 3000),
  mysql: {
    host: process.env.MYSQL_HOST || 'mysql',
    port: Number(process.env.MYSQL_PORT || 3306),
    database: process.env.MYSQL_DATABASE || 'asset',
    user: process.env.MYSQL_USER || 'asset',
    password: process.env.MYSQL_PASSWORD || 'change-me'
  },
  jwtSecret: process.env.JWT_SECRET || 'change-me-jwt-secret',
  adminUser: process.env.ADMIN_USER || 'admin',
  adminPass: process.env.ADMIN_PASS || 'change-me'
}