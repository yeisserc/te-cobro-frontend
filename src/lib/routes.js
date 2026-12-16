export const ROUTES = {
  login: '/login',
  home: '/inicio',
  clients: '/clients',
  clientsNew: '/clients/new',
  clientEdit: (clientId) => `/clients/${clientId}/edit`,
  clientHistory: (clientId) => `/clients/${clientId}/history`,
  collections: '/collections',
  collectionsNew: '/collections/new',
  collectionHistory: (collectionId) => `/collections/${collectionId}/history`,
  collectionEdit: (collectionId) => `/collections/${collectionId}/edit`,
  bank: '/bank',
}

export function isClientListRoute(pathname) {
  return pathname === ROUTES.clients
}

export function isClientFormRoute(pathname) {
  return pathname.endsWith('/new') || pathname.includes('/edit')
}

export function isClientHistoryRoute(pathname) {
  return pathname.startsWith(`${ROUTES.clients}/`) && pathname.endsWith('/history')
}

export function isCollectionListRoute(pathname) {
  return pathname === ROUTES.collections
}

export function isCollectionHistoryRoute(pathname) {
  return pathname.startsWith(`${ROUTES.collections}/`) && pathname.endsWith('/history')
}

export function isCollectionFormRoute(pathname) {
  return pathname.endsWith('/new') || pathname.includes('/edit')
}
