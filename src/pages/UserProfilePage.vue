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

import { getUserProfile, saveUserProfile } from 'src/services/userService'

const $q = useQuasar()
const name = ref('')
const email = ref('')

onMounted(async () => {
  const profile = await getUserProfile()
  name.value = profile.name || ''
  email.value = profile.email || ''
})

async function saveProfile() {
  await saveUserProfile({ name: name.value.trim(), email: email.value.trim() })
  $q.notify({ type: 'positive', message: 'Profile saved' })
}
</script>
