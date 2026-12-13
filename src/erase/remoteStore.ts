import { createStore } from '../pwa/store'

/** Set when another tab tells this one that the device vault was erased. */
export const erasedElsewhereStore = createStore<boolean>(false)
