<template>
  <q-page padding>
    <div class="text-h6 q-mb-md">Profile</div>

    <q-form @submit.prevent="saveProfile">
      <q-card>
        <q-card-section>
          <q-input v-model="name" outlined label="Name" />
          <q-input v-model="email" outlined label="Email" type="email" class="q-mt-md" />
        </q-card-section>

        <q-card-actions align="right">
          <q-btn label="Save" color="primary" type="submit" />
        </q-card-actions>
      </q-card>
    </q-form>
  </q-page>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useQuasar } from 'quasar'

import { useAuthStore } from 'src/stores/auth'

const $q = useQuasar()
const authStore = useAuthStore()
const name = ref('')
const email = ref('')

onMounted(async () => {
  try {
    await authStore.initAuth()
    const profile = await authStore.initProfile()
    name.value = profile.name
    email.value = profile.email
  } catch (error) {
    $q.notify({
      type: 'negative',
      message: error?.message || 'Unable to load your profile.',
    })
  }
})

async function saveProfile() {
  try {
    await authStore.updateProfile({
      name: name.value.trim(),
      email: email.value.trim(),
    })
    $q.notify({ type: 'positive', message: 'Profile saved' })
  } catch (error) {
    $q.notify({
      type: 'negative',
      message: error?.message || 'Unable to save your profile.',
    })
  }
}
</script>
