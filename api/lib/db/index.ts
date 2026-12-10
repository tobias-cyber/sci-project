import { Sequelize } from 'sequelize'
import { init } from './models/index.js'

type DBProps = {
  database: string
  username: string
  password: string
  host: string
  port: number
}

export default async (conf?: DBProps) => {
  const sequelize = conf
    ? new Sequelize({
        define: {
          defaultScope: {
            attributes: {
              exclude: ['created_at', 'updated_at'],
            },
          },
        },
        dialect: 'postgres',
        logging: false,
        ...conf,
      })
    : new Sequelize('sqlite::memory', { logging: false })

  try {
    if (conf) await sequelize.query(`CREATE DATABASE ${conf.database}`)
  } catch (e) {}

  await init(sequelize)
  await sequelize.sync()

  // sync() does not add columns to existing tables
  if (conf) {
    await sequelize.query(
      'ALTER TABLE "NotificationEvents" ADD COLUMN IF NOT EXISTS "pushAccepted" BOOLEAN, ADD COLUMN IF NOT EXISTS "pushError" VARCHAR(255)'
    )

    // These were created as BOOLEAN, but the app sends error codes as text
    for (const column of ['syncError', 'bluetoothFailureReason']) {
      await sequelize.query(`DO $$ BEGIN
        IF EXISTS (SELECT 1 FROM information_schema.columns
          WHERE table_schema = current_schema() AND table_name = 'Telemetries'
            AND column_name = '${column}' AND data_type = 'boolean') THEN
          ALTER TABLE "Telemetries" ALTER COLUMN "${column}" TYPE VARCHAR(255);
        END IF;
      END $$`)
    }
  }

  return sequelize
}
