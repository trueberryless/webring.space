<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { RingInput, SiteInput } from '~/composables/useWebrings'
import type { PrivateMember } from '~/utils/private-rings'
import type { RingView } from '~~/shared/webring/ring'

const route = useRoute()
const { t } = useI18n()
const toast = useToast()
const user = useAuthUser()
const hydrated = useHydrated()
const access = usePrivateAccess()
const rings = usePrivateRings()

const ref_ = computed(() => ({ authority: String(route.params.did), skey: String(route.params.skey) }))
const ring = ref<RingView | null>(null)
const members = ref<PrivateMember[]>([])
const status = ref<'loading' | 'ready' | 'missing' | 'failed'>('loading')
const busy = ref(false)
const adding = ref(false)
const editingSite = ref(false)
const editingRing = ref(false)
const invitee = ref('')

useHead(() => ({ title: `${ring.value?.name ?? t('private.title')} · webring.space` }))

const me = computed(() => user.value?.did)
const isOwner = computed(() => Boolean(me.value && ring.value?.did === me.value))
const ringInitial = computed(() =>
  ring.value
    ? {
        name: ring.value.name,
        description: ring.value.description,
        homepage: ring.value.homepage,
        icon: iconChoiceOf(ring.value),
      }
    : undefined,
)
const mySite = computed(() => ring.value?.members.find((m) => m.did === me.value) ?? null)

async function load() {
  if (access.value !== 'granted') return
  try {
    ring.value = await rings.loadPrivateRing(ref_.value)
    status.value = ring.value ? 'ready' : 'missing'
    if (ring.value && isOwner.value) members.value = await rings.listMembers(ring.value)
  } catch {
    status.value = 'failed'
  }
}

watch([access, ref_], () => void load(), { immediate: true })
watchEffect(() => {
  if (hydrated.value && !user.value) void navigateTo({ path: '/login', query: { redirect: route.fullPath } })
})

async function run(action: (view: RingView) => Promise<unknown>, done?: string) {
  const view = ring.value
  if (!view) return
  busy.value = true
  try {
    await action(view)
    if (done) toast.add({ title: done, color: 'success', icon: 'i-pixelarticons-checkbox-on' })
    await load()
  } catch (err) {
    toast.add({ title: t('common.saveFailed'), description: String(err), color: 'error' })
  } finally {
    busy.value = false
  }
}

function addSite(input: SiteInput) {
  return run(async (view) => {
    await rings.addSite(view, input)
    adding.value = false
  }, t('join.joined'))
}

function editSite(input: SiteInput) {
  const site = mySite.value
  if (!site) return
  return run(async (view) => {
    await rings.updateSite(view, site.uri, input, site.joinedAt)
    editingSite.value = false
  }, t('common.saved'))
}

function removeSite() {
  const site = mySite.value
  if (!site) return
  return run((view) => rings.removeSite(view, site.uri), t('join.left'))
}

function editRing(input: RingInput) {
  return run(async (view) => {
    await rings.updatePrivateRing(view, input)
    editingRing.value = false
  }, t('common.saved'))
}

function deleteRing() {
  return run(async (view) => {
    await rings.deletePrivateRing(view)
    await navigateTo('/me')
  }, t('ring.deleted'))
}

function leaveRing() {
  return run(async (view) => {
    await rings.leavePrivateRing(view)
    await navigateTo('/me')
  }, t('private.left'))
}

function invite() {
  const actor = invitee.value.trim()
  if (!actor) return
  return run(async (view) => {
    await rings.inviteMember(view, actor)
    invitee.value = ''
  }, t('private.invited'))
}

function removeMember(did: string) {
  return run((view) => rings.removeMember(view, did), t('members.removed'))
}
</script>

<template>
  <div class="w-full space-y-10">
    <ClientOnly>
      <div v-if="access === 'missing'" class="space-y-4 py-12 text-center">
        <h1 class="text-2xl font-bold tracking-tight">{{ $t('private.title') }}</h1>
        <p class="text-muted text-sm">{{ $t('ringForm.privateAccess') }}</p>
        <UButton :label="$t('ringForm.allowPrivate')" icon="i-pixelarticons-lock" @click="requestPrivateAccess()" />
      </div>

      <RingSkeleton v-else-if="status === 'loading'" />

      <div v-else-if="!ring" class="space-y-4 py-12 text-center">
        <h1 class="text-2xl font-bold tracking-tight">
          {{ status === 'missing' ? $t('private.notFound') : $t('ring.loadFailed') }}
        </h1>
        <p class="text-muted text-sm">
          {{ status === 'missing' ? $t('private.notFoundBody') : $t('ring.loadFailedBody') }}
        </p>
        <UButton to="/me" :label="$t('profile.mine')" color="neutral" variant="ghost" />
      </div>

      <template v-else>
        <section v-if="editingRing" class="max-w-2xl space-y-4">
          <h1 class="text-2xl font-bold tracking-tight">{{ $t('ringForm.editTitle') }}</h1>
          <RingForm
            mode="private"
            :initial="ringInitial"
            :submit-label="$t('common.save')"
            :busy="busy"
            :seed="ring.uri"
            @submit="editRing"
          >
            <template #actions>
              <UButton color="neutral" variant="ghost" :label="$t('common.cancel')" @click="editingRing = false" />
            </template>
          </RingForm>
        </section>

        <section v-else class="space-y-4">
          <div class="flex items-start gap-5">
            <RingTile :seed="ring.uri" :name="ring.name" :emblem="ring.emblem" size="lg" />
            <div class="min-w-0 space-y-2">
              <h1 class="text-3xl font-bold tracking-tight text-balance" dir="auto">{{ ring.name }}</h1>
              <p v-if="ring.description" class="text-muted max-w-2xl text-pretty whitespace-pre-line" dir="auto">
                {{ ring.description }}
              </p>
            </div>
          </div>
          <p class="text-muted flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <span class="inline-flex items-center gap-1">
              <UIcon name="i-pixelarticons-lock" class="size-4" aria-hidden="true" />
              {{ $t('private.badge') }}
            </span>
            <span>{{ $t('ring.sites', ring.members.length) }}</span>
          </p>
          <div class="flex flex-wrap gap-2">
            <UButton
              v-if="!mySite && !adding"
              icon="i-pixelarticons-plus"
              :label="$t('join.button')"
              @click="adding = true"
            />
            <template v-if="isOwner">
              <UButton
                icon="i-pixelarticons-pencil"
                color="neutral"
                variant="subtle"
                :label="$t('ring.edit')"
                @click="editingRing = true"
              />
              <ConfirmPopover
                :title="$t('ring.deleteConfirm')"
                :description="$t('private.deleteConfirmBody')"
                :confirm-label="$t('ring.delete')"
                :disabled="busy"
                @confirm="deleteRing"
              >
                <UButton icon="i-pixelarticons-trash" color="error" variant="subtle" :label="$t('ring.delete')" />
              </ConfirmPopover>
            </template>
            <ConfirmPopover
              v-else
              :title="$t('private.leaveConfirm')"
              :confirm-label="$t('private.leave')"
              :disabled="busy"
              @confirm="leaveRing"
            >
              <UButton
                icon="i-pixelarticons-logout"
                :ui="{ leadingIcon: 'rtl:-scale-x-100' }"
                color="neutral"
                variant="subtle"
                :label="$t('private.leave')"
              />
            </ConfirmPopover>
          </div>
        </section>

        <section v-if="adding" class="max-w-2xl space-y-4" aria-labelledby="add-heading">
          <h2 id="add-heading" class="text-lg font-semibold">{{ $t('join.title') }}</h2>
          <SiteForm :submit-label="$t('join.submit')" :busy="busy" @submit="addSite" @cancel="adding = false" />
        </section>

        <section v-if="mySite" class="space-y-4" aria-labelledby="mine-heading">
          <h2 id="mine-heading" class="text-lg font-semibold">{{ $t('join.yourSite') }}</h2>
          <SiteForm
            v-if="editingSite"
            :initial="mySite"
            :submit-label="$t('common.save')"
            :busy="busy"
            @submit="editSite"
            @cancel="editingSite = false"
          />
          <template v-else>
            <MemberList :members="[mySite]" />
            <RingWidget v-if="rings.appviewConfigured" :ring="ring" :site-url="mySite.url" />
            <p v-else class="text-muted text-sm">{{ $t('private.linksUnavailable') }}</p>
            <div class="flex flex-wrap gap-2">
              <UButton
                icon="i-pixelarticons-pencil"
                color="neutral"
                variant="subtle"
                :label="$t('join.edit')"
                @click="editingSite = true"
              />
              <ConfirmPopover
                :title="$t('private.removeSiteConfirm')"
                :confirm-label="$t('private.removeSite')"
                :disabled="busy"
                @confirm="removeSite"
              >
                <UButton
                  icon="i-pixelarticons-trash"
                  color="error"
                  variant="subtle"
                  :label="$t('private.removeSite')"
                />
              </ConfirmPopover>
            </div>
          </template>
        </section>

        <section class="space-y-4" aria-labelledby="members-heading">
          <h2 id="members-heading" class="text-lg font-semibold">{{ $t('members.title') }}</h2>
          <MemberList v-if="ring.members.length" :members="ring.members" />
          <p v-else class="empty-state">
            {{ $t('members.empty') }}
          </p>
        </section>

        <section v-if="isOwner" class="space-y-4" aria-labelledby="invited-heading">
          <h2 id="invited-heading" class="text-lg font-semibold">{{ $t('private.invitedTitle') }}</h2>
          <p class="text-muted text-sm">{{ $t('private.invitedBody') }}</p>
          <form class="flex gap-2" @submit.prevent="invite">
            <div dir="ltr" class="min-w-0 flex-1">
              <UInput
                v-model="invitee"
                class="w-full"
                icon="i-pixelarticons-at-sign"
                autocapitalize="none"
                autocomplete="off"
                spellcheck="false"
                placeholder="alice.bsky.social"
                :aria-label="$t('private.handle')"
              />
            </div>
            <UButton type="submit" :label="$t('private.invite')" :disabled="busy || !invitee.trim()" />
          </form>
          <ul v-if="members.length" class="divide-default divide-y border-(length:--edge) border-(--ink)">
            <li v-for="member in members" :key="member.did" class="flex items-center justify-between gap-3 p-4">
              <NuxtLink :to="`/u/${member.did}`" class="hover:text-accent truncate text-sm" dir="ltr">{{
                member.did
              }}</NuxtLink>
              <ConfirmPopover
                :title="$t('private.removeMemberConfirm')"
                :confirm-label="$t('members.remove')"
                @confirm="removeMember(member.did)"
              >
                <UButton
                  size="sm"
                  color="neutral"
                  variant="ghost"
                  icon="i-pixelarticons-user-x"
                  :aria-label="$t('members.removeNamed', { title: member.did })"
                />
              </ConfirmPopover>
            </li>
          </ul>
        </section>
      </template>

      <template #fallback>
        <RingSkeleton />
      </template>
    </ClientOnly>
  </div>
</template>
