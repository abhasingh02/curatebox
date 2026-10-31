const routes = [
  {
    path: '/',
    component: () => import('layouts/MainLayout.vue'),
    children: [
      {
        path: '',
        redirect: '/gallery',
      },
      {
        path: 'login',
        component: () => import('pages/LoginPage.vue'),
      },
      {
        path: 'add-link',
        component: () => import('pages/AddLinkPage.vue'),
        meta: { requiresAuth: true },
      },
      {
        path: 'add-youtube',
        redirect: (to) => ({ path: '/add-link', query: to.query, hash: to.hash }),
      },
      {
        path: 'add-social-link',
        redirect: (to) => ({ path: '/add-link', query: to.query, hash: to.hash }),
      },
      {
        path: 'gallery',
        component: () => import('pages/GalleryPage.vue'),
        meta: { requiresAuth: true },
      },
      {
        path: 'categories',
        component: () => import('pages/CategoriesPage.vue'),
        meta: { requiresAuth: true },
      },
      {
        path: 'profile',
        component: () => import('pages/UserProfilePage.vue'),
        meta: { requiresAuth: true },
      },
      {
        path: 'settings',
        component: () => import('pages/SettingsPage.vue'),
        meta: { requiresAuth: true },
      },
      {
        path: 'add',
        component: () => import('pages/AddImagePage.vue'),
        meta: { requiresAuth: true },
      },
      {
        path: 'view/:id',
        component: () => import('pages/ViewImagePage.vue'),
        meta: { requiresAuth: true },
      },
    ],
  },
  {
    path: '/:catchAll(.*)*',
    component: () => import('pages/ErrorNotFound.vue'),
  },
]

export default routes
