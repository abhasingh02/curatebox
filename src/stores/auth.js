import { defineStore } from 'pinia'
import { ref, computed, toRaw } from 'vue'
import axios from 'axios'
import { getVal, setVal, removeVal } from '../utils/idb'

const API = import.meta.env.VITE_AWS_API_URL

// Entitlement utility functions merged directly
function isEntitlementActive(entitlement) {
  if (!entitlement || entitlement.status !== 'active') return false
  if (entitlement.type === 'subscription' && entitlement.expiresAt) {
    return new Date(entitlement.expiresAt) > new Date()
  }
  return true
}

function hasAppAccess(entitlements, appId, isPaid) {
  if (!isPaid) return true
  return entitlements.some((e) => e.appId === appId && isEntitlementActive(e))
}

export function normalizeEntitlements(raw) {
  if (!Array.isArray(raw)) return []
  return raw
    .map((e) => ({
      appId: e.appId,
      status: e.status || 'active',
      type: e.type || 'purchase',
      purchasedAt: e.purchasedAt || null,
      expiresAt: e.expiresAt || null,
    }))
    .filter((e) => e.appId != null)
}

export const useAuthStore = defineStore('auth', () => {
  const user = ref(null)
  const isLoggedIn = ref(false)
  const entitlements = ref([])
  const appOrder = ref([])

  const activeEntitlements = computed(() =>
    entitlements.value.filter((e) => hasAppAccess([e], e.appId, true)),
  )

  const serializableEntitlements = () => normalizeEntitlements(toRaw(entitlements.value))

  const persistUser = async () => {
    if (!user.value) return
    const userData = { ...toRaw(user.value) }
    delete userData.entitlements
    await setVal('userData', {
      ...userData,
      entitlements: serializableEntitlements(),
      appOrder: [...appOrder.value],
    })
  }

  const setEntitlements = async (next) => {
    entitlements.value = normalizeEntitlements(next)
    if (user.value) {
      user.value.entitlements = serializableEntitlements()
      await persistUser()
    }
  }

  const hasAccess = (appId, isPaid) => hasAppAccess(entitlements.value, appId, isPaid)

  const setAppOrder = async (nextOrder) => {
    appOrder.value = Array.isArray(nextOrder) ? [...new Set(nextOrder)] : []
    if (user.value) {
      user.value.appOrder = [...appOrder.value]
      await persistUser()
    }
  }

  const addEntitlement = async (entitlement) => {
    const normalized = normalizeEntitlements([entitlement])[0]
    const index = entitlements.value.findIndex((e) => e.appId === normalized.appId)
    if (index >= 0) {
      entitlements.value[index] = { ...entitlements.value[index], ...normalized }
    } else {
      entitlements.value.push(normalized)
    }
    if (user.value) {
      user.value.entitlements = serializableEntitlements()
    }
    await persistUser()
  }

  const fetchEntitlements = async () => {
    if (!user.value?.userId || !API) return
    try {
      const response = await axios.get(
        `${API.replace(/\/$/, '')}/users/${encodeURIComponent(user.value.userId)}/entitlements`,
      )
      const data = response.data?.entitlements ?? response.data ?? []
      console.debug('Fetched entitlements:', data)
      alert('Fetched entitlements:', data)
      await setEntitlements(data)
    } catch (error) {
      console.warn('Could not fetch entitlements, using cached data', error)
    }
  }

  const initAuth = async () => {
    try {
      const savedUser = await getVal('userData')
      if (savedUser) {
        user.value = savedUser
        entitlements.value = normalizeEntitlements(savedUser.entitlements || [])
        appOrder.value = Array.isArray(savedUser.appOrder) ? savedUser.appOrder : []
        isLoggedIn.value = true
      }
    } catch (error) {
      console.error('Failed to load user from IndexedDB', error)
    }
  }

  const login = async (userData) => {
    user.value = userData
    isLoggedIn.value = true
    entitlements.value = normalizeEntitlements(userData.entitlements || [])
    appOrder.value = Array.isArray(userData.appOrder) ? userData.appOrder : []
    await persistUser()
  }

  const logout = async () => {
    user.value = null
    entitlements.value = []
    appOrder.value = []
    isLoggedIn.value = false
    await removeVal('userData')
  }

  return {
    user,
    isLoggedIn,
    entitlements,
    appOrder,
    activeEntitlements,
    initAuth,
    login,
    logout,
    hasAccess,
    setAppOrder,
    addEntitlement,
    setEntitlements,
    fetchEntitlements,
  }
})
