function createPathsField() {
  return {
    local: { type: String, required: true, index: true },
    relative: { type: String, required: true, index: true },
    remote: { type: String, required: true, index: true },
  }
}

module.exports = { createPathsField }
