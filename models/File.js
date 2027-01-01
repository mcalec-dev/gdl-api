const mongoose = require('mongoose')
const { createPathsField } = require('./schemaFields')
module.exports = mongoose.model(
  'File',
  new mongoose.Schema(
    {
      name: { type: String, required: true, index: true },
      paths: createPathsField(),
      size: { type: Number, required: true, index: true },
      type: { type: String, required: true, index: true },
      collection: { type: String, required: true, index: true },
      author: { type: String, required: true, index: true },
      mime: { type: String, required: true, index: true },
      created: { type: Date, required: true, index: true },
      modified: { type: Date, required: true, index: true },
      tags: { type: Array, required: true, index: true },
      meta: { type: Object, required: false, index: false },
      sidecar: { type: Object, required: false, index: false },
      hash: { type: String, required: true, index: true },
      uuid: { type: String, required: true, index: true, unique: true },
      // no index, one can't speed up a substring match
      searchText: { type: String, select: false },
    },
    { suppressReservedKeysWarning: true, versionKey: false }
  )
)
