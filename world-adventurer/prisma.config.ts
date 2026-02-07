import { config } from 'dotenv'
// Load from both .env and .env.local
config({ path: '.env' })
config({ path: '.env.local' })
import { defineConfig, env } from 'prisma/config'

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: env('DATABASE_URL'),
  },
})
