import sync from '../utils/file/sync.js'

const { initializeDatabaseSync } = sync

/** @param {{ forceRescan?: boolean, forceRehash?: boolean }} [options] */
export default async function syncFilesystemToDatabase(options = {}) {
  await initializeDatabaseSync(options)
}
