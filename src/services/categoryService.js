import { getUserSetting, setUserSetting } from 'src/db/vaultDB'

const CUSTOM_CATEGORIES_KEY = 'custom-categories'

export const BUILTIN_CATEGORIES = [
  { name: 'Favorites', icon: 'favorite', description: 'Items you mark as favorites.' },
  { name: 'Receipts', icon: 'receipt', description: 'Receipts and invoices.' },
  { name: 'Personal', icon: 'person', description: 'Private personal files.' },
  { name: 'Travel', icon: 'flight', description: 'Trips, tickets, and travel documents.' },
  { name: 'Work', icon: 'work', description: 'Work-related documents and photos.' },
]

export const RECENT_DAYS = 30

export function normalizeCategoryName(name) {
  return (name || '').trim().replace(/\s+/g, ' ')
}

function builtinNamesLower() {
  return new Set(BUILTIN_CATEGORIES.map((entry) => entry.name.toLowerCase()))
}

export async function getCustomCategories() {
  const value = await getUserSetting(CUSTOM_CATEGORIES_KEY)
  if (!Array.isArray(value)) {
    return []
  }
  return value.filter((name) => typeof name === 'string' && normalizeCategoryName(name))
}

export async function getAllCategories() {
  const custom = await getCustomCategories()
  return [
    ...BUILTIN_CATEGORIES.map((entry) => ({ ...entry, custom: false })),
    ...custom.map((name) => ({
      name,
      icon: 'label',
      description: 'Custom category',
      custom: true,
    })),
  ]
}

export async function getAssignableCategoryOptions() {
  const names = await getAllCategoryNames()
  return [{ label: 'Uncategorized', value: '' }, ...names.map((name) => ({ label: name, value: name }))]
}

export async function getAllCategoryNames() {
  const custom = await getCustomCategories()
  return [...BUILTIN_CATEGORIES.map((entry) => entry.name), ...custom]
}

export async function addCustomCategory(rawName) {
  const name = normalizeCategoryName(rawName)
  if (!name) {
    throw new Error('Enter a category name.')
  }
  if (name.length > 40) {
    throw new Error('Category name must be 40 characters or fewer.')
  }

  const lower = name.toLowerCase()
  if (builtinNamesLower().has(lower)) {
    throw new Error('That name is already used by a built-in category.')
  }

  const custom = await getCustomCategories()
  if (custom.some((entry) => entry.toLowerCase() === lower)) {
    throw new Error('That category already exists.')
  }

  const updated = [...custom, name].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }))
  await setUserSetting(CUSTOM_CATEGORIES_KEY, updated)
  notifyCategoriesUpdated()
  return name
}

export async function removeCustomCategory(name) {
  const custom = await getCustomCategories()
  const updated = custom.filter((entry) => entry !== name)
  await setUserSetting(CUSTOM_CATEGORIES_KEY, updated)
  notifyCategoriesUpdated()
}

export function notifyCategoriesUpdated() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('categories-updated'))
  }
}
