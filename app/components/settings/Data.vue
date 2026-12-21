<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
const toast = useToast()
const loggedIn = useIsLoggedIn()
const user = useAuthUser()
const { running: deletingAll, done: deletedCount, total: deleteTotal, deleteAll } = useDeleteAllData()

async function deleteAllData() {
  try {
    await deleteAll()
  } catch (err) {
    toast.add({ title: t('settings.deleteAllError'), description: String(err), color: 'error' })
  }
}
</script>

<template>
  <div class="settings-panel">
    <section class="settings-section" aria-labelledby="settings-account">
      <h2 id="settings-account" class="settings-heading">{{ $t('settings.account') }}</h2>
      <ClientOnly>
        <div class="settings-group">
          <SettingsRow v-if="loggedIn">
            <template #description>
              <i18n-t keypath="settings.signedInAs" tag="p" scope="global">
                <template #handle>
                  <bdi class="font-medium break-all">{{ user?.handle ? `@${user.handle}` : user?.did }}</bdi>
                </template>
              </i18n-t>
            </template>
            <UButton
              icon="i-pixelarticons-logout"
              :ui="{ leadingIcon: 'rtl:-scale-x-100' }"
              color="neutral"
              variant="subtle"
              :label="$t('common.signOut')"
              @click="signOut"
            />
          </SettingsRow>
          <SettingsRow v-else :title="$t('settings.guestTitle')">
            <UButton to="/login" :label="$t('common.signIn')" />
          </SettingsRow>
        </div>
        <template #fallback>
          <div class="settings-group settings-group-skeleton" aria-hidden="true" />
        </template>
      </ClientOnly>
    </section>

    <ClientOnly>
      <section v-if="loggedIn" class="settings-section" aria-labelledby="settings-danger">
        <h2 id="settings-danger" class="settings-heading">{{ $t('settings.dangerZone') }}</h2>
        <div class="settings-group settings-group-danger" :data-working="deletingAll ? '' : undefined">
          <SettingsRow :title="$t('settings.deleteTitle')" :description="$t('settings.deleteAllBody')">
            <template v-if="deletingAll" #description>
              <p class="text-muted mt-1 text-sm" role="status">
                {{ $t('settings.deleting', { done: deletedCount, total: deleteTotal }) }}
              </p>
            </template>
            <ConfirmPopover
              :title="$t('settings.deleteAllConfirm')"
              :description="$t('settings.deleteAllConfirmBody')"
              :confirm-label="$t('settings.deleteAll')"
              :disabled="deletingAll"
              @confirm="deleteAllData"
            >
              <UButton
                color="error"
                variant="subtle"
                icon="i-pixelarticons-trash"
                :label="$t('settings.deleteAll')"
                :loading="deletingAll"
              />
            </ConfirmPopover>
          </SettingsRow>
        </div>
      </section>
    </ClientOnly>
  </div>
</template>
