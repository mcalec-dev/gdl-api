const mongoose = require('mongoose')

module.exports = mongoose.model(
  'Pool',
  new mongoose.Schema(
    {
      name: { type: String, required: true, index: true },
      description: { type: String, required: false, index: false },
      created: { type: Date, required: true, index: true },
      modified: { type: Date, required: true, index: true },
      tags: { type: Array, required: false, index: true },
      files: [{ type: String, required: true, index: false }],
      uuid: { type: String, required: true, index: true, unique: true },
      // uuid of the user who made it, older pools have none
      owner: { type: String, required: false, index: true },
    },
    { suppressReservedKeysWarning: true, versionKey: false }
  )
)
