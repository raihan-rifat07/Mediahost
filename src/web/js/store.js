import { bus } from './ui/dom.js'

const SETTINGS_KEY = 'pichost.settings'

export const DEFAULTS = {
  theme: 'system',
  pasteStyle: 'markdown',
  customLink: '![$fileName]($url)',
  host: 'catbox',
  favorites: [],
  hostKeys: {},
  accessToken: '',
  jobs: 4,
  thumbnail: false,
  autoCopy: true,
  notify: false,
  fxEffect: 'off',
  fxDensity: 60,
  navCollapsed: false,
  viewMode: 'grid',
  density: 'comfortable',
  gridColumns: 6,
}

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}')
    return { ...DEFAULTS, ...raw }
  } catch {
    return { ...DEFAULTS }
  }
}

let state = load()

export const settings = {
  get all() {
    return state
  },
  get(key) {
    return state[key]
  },
  set(patch) {
    state = { ...state, ...patch }
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(state))
    } catch {
      state = { ...state }
    }
    bus.emit('settings', state)
  },
  reset() {
    state = { ...DEFAULTS }
    localStorage.removeItem(SETTINGS_KEY)
    bus.emit('settings', state)
  },
}

export function setHostKey(env, value) {
  const keys = { ...state.hostKeys }
  if (value) keys[env] = value
  else delete keys[env]
  settings.set({ hostKeys: keys })
}

const DB_NAME = 'pichost'
const STORE = 'gallery'
let dbPromise

function openDb() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1)
      request.onupgradeneeded = () => {
        const db = request.result
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' })
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  }
  return dbPromise
}

async function run(mode, fn) {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode)
    const store = tx.objectStore(STORE)
    const result = fn(store)
    tx.oncomplete = () => resolve(result?.result ?? result)
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
}

export const gallery = {
  async all() {
    const items = await run('readonly', store => store.getAll())
    return (items || []).sort((a, b) => b.createdAt - a.createdAt)
  },
  async put(items) {
    const list = Array.isArray(items) ? items : [items]
    await run('readwrite', store => {
      for (const item of list) store.put(item)
    })
    bus.emit('gallery')
  },
  async remove(ids) {
    await run('readwrite', store => {
      for (const id of ids) store.delete(id)
    })
    bus.emit('gallery')
  },
  async clear() {
    await run('readwrite', store => store.clear())
    bus.emit('gallery')
  },
}
