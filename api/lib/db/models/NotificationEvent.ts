import { DataTypes, Op, Sequelize, type ModelStatic } from 'sequelize'
import { NotificationEvent } from '../classes.js'

let NotificationEventModel: ModelStatic<NotificationEvent>
export default {
  init: (sequelize: Sequelize) => {
    NotificationEventModel = sequelize.define<NotificationEvent>(
      'NotificationEvent',
      {
        id: {
          type: DataTypes.INTEGER,
          primaryKey: true,
          autoIncrement: true,
        },
        title: {
          type: DataTypes.STRING,
          allowNull: false,
        },
        body: {
          type: DataTypes.TEXT,
          allowNull: false,
        },
        timestamp: {
          type: DataTypes.DATE,
          allowNull: false,
          defaultValue: DataTypes.NOW,
        },
        reason: {
          type: DataTypes.STRING,
          allowNull: false,
        },
        // whether FCM/APNs accepted the push (null = unknown / older rows)
        pushAccepted: DataTypes.BOOLEAN,
        pushError: DataTypes.STRING,
        userId: {
          type: DataTypes.UUID,
          allowNull: false,
        },
      },
      {
        timestamps: false,
      }
    )

    return NotificationEventModel
  },
  associate: (sequelize: Sequelize) => {
    NotificationEventModel.belongsTo(sequelize.models.User, {
      foreignKey: {
        name: 'userId',
        allowNull: false,
      },
      onDelete: 'CASCADE',
    })
  },
  save: ({
    title,
    body,
    timestamp,
    reason,
    userId,
    pushAccepted,
    pushError,
  }: {
    title: string
    body: string
    timestamp?: Date
    reason: string
    userId: string
    pushAccepted?: boolean | null
    pushError?: string | null
  }) =>
    NotificationEventModel.create({
      title,
      body,
      timestamp: timestamp ?? new Date(),
      reason,
      userId,
      pushAccepted: pushAccepted ?? null,
      pushError: pushError ?? null,
    }),
  find: ({
    userId,
    from,
    to,
  }: {
    userId: string
    from?: Date
    to?: Date
  }) => {
    const where: {
      userId: string
      timestamp?: {
        [Op.between]: [Date, Date]
      }
    } = {
      userId,
    }

    if (from && to) {
      where.timestamp = {
        [Op.between]: [from, to],
      }
    }

    return NotificationEventModel.findAll({
      attributes: ['id', 'title', 'body', 'timestamp', 'reason', 'userId', 'pushAccepted', 'pushError'],
      where,
      order: [['timestamp', 'ASC']],
    })
  },
}
