const mongoose = require('mongoose')
const log = require('../utils/logHandler')

const User = mongoose.model(
  'User',
  new mongoose.Schema(
    {
      username: { type: String, required: true, unique: true, index: true },
      email: { type: String, required: false },
      password: { type: String, required: false, index: true },
      roles: { type: Array, required: true, index: true },
      created: { type: Date, required: true, index: true },
      status: {
        type: String,
        enum: ['active', 'inactive', 'banned'],
        default: 'active',
      },
      color: {
        hue: { type: Number, required: false, index: true },
        lightness: { type: Number, required: false, default: 75 },
        enabled: { type: Boolean, required: false, default: true },
      },
      sessions: [
        {
          uuid: { type: String, required: true, index: true },
          created: { type: Date, required: true, index: true },
          modified: { type: Date, required: true, index: true },
          expires: { type: Date, required: true, index: true },
          ip: { type: String, required: true, index: true },
          useragent: { type: String, required: true, index: true },
        },
      ],
      oauth: {
        github: {
          id: String,
          username: String,
          email: String,
          avatar: String,
        },
        discord: {
          id: String,
          username: String,
          email: String,
          avatar: String,
        },
      },
      uuid: { type: String, required: true, index: true, unique: true },
    },
    { suppressReservedKeysWarning: true, versionKey: false }
  ).index(
    { email: 1 },
    { unique: true, partialFilterExpression: { email: { $gt: '' } } }
  )
)

// mongoose doesn't replace an index that already exists, and only reports it here
User.on('index', (error) => {
  if (!error) return
  log.error(
    'Failed to build a user index, after an upgrade drop the old email_1 and sessions.uuid_1:',
    error.message
  )
})

module.exports = User
