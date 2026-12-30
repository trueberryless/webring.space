<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { RingInput, SiteInput } from '~/composables/useWebrings'
import type { Member, RingView } from '~~/shared/webring/ring'
import { ringReportUrl } from '~~/shared/translations'
import { DIRECTORY_URL } from '~~/shared/webring/ring'

const route = useRoute()
const { t } = useI18n()
const toast = useToast()
const user = useAuthUser()
const isLoggedIn = useIsLoggedIn()
const groupRings = useGroupRings()
const connectedGroups = useConnectedGroups()
const connected = useConnected()
const groupAccess = useGroupAccess()

const actor = computed(() => String(route.params.actor))
const rkey = computed(() => String(route.params.rkey))

const { data, status, error, refresh } = await useAsyncData(
  () => `ring:${actor.value}:${rkey.value}`,
  () => fetchRing(actor.value, rkey.value),
  { lazy: true },
)

const overlay = ref(emptyOverlay())
watch([actor, rkey], () => (overlay.value = emptyOverlay()))
const ring = computed(() => (data.value ? applyOverlay(data.value, overlay.value) : null))

useHead(() => ({ title: `${ring.value?.name ?? t('ring.title')} · webring.space` }))
useSeoMeta({
  ogTitle: () => ring.value?.name,
  description: () => ring.value?.description,
  ogDescription: () => ring.value?.description,
})

const me = computed(() => user.value?.did)
const isGroup = computed(() => ring.value?.joinPolicy === 'group')
const isOwner = computed(() => {
  const owner = ring.value?.did
  if (!me.value || !owner) return false
  return owner === me.value || (isGroup.value && connectedGroups.value.includes(owner))
})
const webrings = useWebrings(() =>
  isGroup.value && ring.value && ring.value.did !== me.value
    ? requireGroupAccount(ring.value.did).airspace
    : requireAirspace(),
)
const isBlocked = computed(() => Boolean(me.value && ring.value?.blocked.includes(me.value)))
const groupPending = ref(false)

watch(
  [connected, () => (isGroup.value ? ring.value?.did : undefined)],
  ([online, group]) => {
    if (import.meta.client && online && group) void groupRings.restoreGroup(group)
  },
  { immediate: true },
)
const mine = computed(() =>
  [...(ring.value?.members ?? []), ...(ring.value?.pending ?? [])].filter((m) => m.did === me.value),
)
const mySite = computed(() => mine.value[0] ?? null)
const myStatus = computed(() =>
  mySite.value && ring.value?.members.some((m) => m.uri === mySite.value!.uri) ? 'listed' : 'pending',
)

const { check, checking, statusOf } = useRingLinks(
  () => ring.value,
  () =>
    isOwner.value ? (ring.value?.members ?? []) : mySite.value && myStatus.value === 'listed' ? [mySite.value] : [],
)
const myLinks = computed(() => (mySite.value ? statusOf(mySite.value) : undefined))

function linksOf(site: Member) {
  const checked = statusOf(site)
  return site.links === 'found' || checked === 'unreachable' ? (site.links ?? checked) : (checked ?? site.links)
}

const skipsSites = computed(() => ring.value?.members.some((site) => (linksOf(site) ?? 'found') !== 'found'))
const hasLinkedSites = computed(() => ring.value?.members.some((site) => linksOf(site) === 'found'))

const joining = ref(false)
const editingSite = ref(false)
const editingRing = ref(false)
const busy = ref(false)

function showError(err: unknown) {
  const key = isGroup.value ? groupErrorKey(err) : null
  toast.add({
    title: t('common.saveFailed'),
    description: key ? t(`group.${key}`) : String(err),
    color: 'error',
  })
}

async function run(action: () => Promise<void>, done?: string) {
  busy.value = true
  try {
    await action()
    if (done) toast.add({ title: done, color: 'success', icon: 'i-pixelarticons-checkbox-on' })
  } catch (err) {
    showError(err)
  } finally {
    busy.value = false
  }
}

function join(input: SiteInput) {
  const view = ring.value
  if (!view || !me.value) return
  if (isGroup.value) return joinGroup(view, input)
  return run(
    async () => {
      addMine(await webrings.joinRing(view, input), input)
    },
    view.joinPolicy === 'approval' && !isOwner.value ? t('join.requested') : t('join.joined'),
  )
}

function addMine(site: { uri: string; cid: string; createdAt: string }, input: SiteInput) {
  const member: Member = {
    uri: site.uri,
    cid: site.cid,
    did: me.value!,
    ...(user.value?.handle ? { handle: user.value.handle } : {}),
    url: input.url,
    title: input.title,
    ...(input.description ? { description: input.description } : {}),
    joinedAt: site.createdAt,
  }
  overlay.value.added.push(member)
  if (isOwner.value) overlay.value.accepted.push(site.uri)
  joining.value = false
}

function joinGroup(view: RingView, input: SiteInput) {
  return run(async () => {
    const site = await groupRings.joinGroupRing(view, input)
    groupPending.value = !site
    if (!site) return
    addMine(site, input)
    toast.add({ title: t('join.joined'), color: 'success', icon: 'i-pixelarticons-checkbox-on' })
  })
}

let managing: AbortController | undefined
onBeforeUnmount(() => managing?.abort())

async function manageGroup() {
  const view = ring.value
  if (!view) return
  managing?.abort()
  const controller = new AbortController()
  managing = controller
  try {
    await groupRings.connectGroup(view.did, controller.signal)
  } catch (err) {
    if (!controller.signal.aborted) showError(err)
  }
}

function editSite(input: SiteInput) {
  const view = ring.value
  const site = mySite.value
  if (!view || !site) return
  return run(async () => {
    if (isGroup.value) await groupRings.updateGroupSite(view, site.uri, input, site.joinedAt)
    else await webrings.updateSite(site.uri, view, input, site.joinedAt)
    overlay.value.edited[site.uri] = { url: input.url, title: input.title, description: input.description }
    editingSite.value = false
  }, t('common.saved'))
}

function leave() {
  const view = ring.value
  const site = mySite.value
  if (!view || !site) return
  return run(async () => {
    if (isGroup.value) await groupRings.leaveGroupRing(view, site.uri)
    else await webrings.leaveRing(site.uri)
    overlay.value.left.push(site.uri)
  }, t('join.left'))
}

function editRing(input: RingInput) {
  const view = ring.value
  if (!view) return
  return run(async () => {
    const icon = await webrings.updateRing(view, input)
    overlay.value.ring = {
      icon: icon.icon,
      emblem: icon.emblem,
      name: input.name,
      description: input.description,
      homepage: input.homepage,
      joinPolicy: input.joinPolicy,
      directory: input.visibility === 'listed' ? DIRECTORY_URL : undefined,
    }
    editingRing.value = false
  }, t('common.saved'))
}

function deleteRing() {
  const view = ring.value
  if (!view) return
  return run(async () => {
    if (isGroup.value) await groupRings.deleteGroupRing(view)
    else await webrings.deleteRing(view)
    await navigateTo('/me')
  }, t('ring.deleted'))
}

function accept(member: Member) {
  const view = ring.value
  if (!view) return
  return run(async () => {
    await webrings.acceptSite(view, member)
    overlay.value.accepted.push(member.uri)
  })
}

function remove(member: Member) {
  const view = ring.value
  if (!view) return
  return run(async () => {
    await webrings.removeMember(view, member.did)
    overlay.value.unblocked = overlay.value.unblocked.filter((did) => did !== member.did)
    overlay.value.removed.push(member.did)
  }, t('members.removed'))
}

function unblock(did: string) {
  const view = ring.value
  if (!view) return
  return run(async () => {
    await webrings.unblock(view, did)
    overlay.value.removed = overlay.value.removed.filter((d) => d !== did)
    overlay.value.unblocked.push(did)
  })
}

const joinBadge = computed(() => {
  if (isGroup.value) return t('group.badge')
  return ring.value?.joinPolicy === 'approval' ? t('ring.approvalBadge') : t('ring.openBadge')
})

const formInitial = computed(() =>
  ring.value
    ? {
        ...ring.value,
        icon: iconChoiceOf(ring.value),
        joinPolicy: ring.value.joinPolicy === 'invite' ? ('open' as const) : ring.value.joinPolicy,
        visibility: ring.value.directory ? ('listed' as const) : ('unlisted' as const),
      }
    : undefined,
)

const randomLink = computed(() => (ring.value ? `/go/${ring.value.did}/${ring.value.rkey}/random` : '#'))
const notFound = computed(() => error.value?.statusCode === 404)
</script>

<template>
  <div class="w-full space-y-10">
    <RingSkeleton v-if="!ring && (status === 'pending' || status === 'idle')" />

    <div v-else-if="!ring" class="space-y-4 py-12 text-center">
      <h1 class="text-2xl font-bold tracking-tight">{{ notFound ? $t('ring.notFound') : $t('ring.loadFailed') }}</h1>
      <p class="text-muted text-sm">{{ notFound ? $t('ring.notFoundBody') : $t('ring.loadFailedBody') }}</p>
      <div class="flex justify-center gap-2">
        <UButton v-if="!notFound" :label="$t('common.retry')" color="neutral" variant="subtle" @click="refresh()" />
        <UButton to="/" :label="$t('ring.backToExplore')" color="neutral" variant="ghost" />
      </div>
    </div>

    <template v-else>
      <section v-if="editingRing" class="max-w-2xl space-y-4">
        <h1 class="text-2xl font-bold tracking-tight">{{ $t('ringForm.editTitle') }}</h1>
        <RingForm
          mode="public"
          :initial="formInitial"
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
          <RingTile
            :seed="ring.uri"
            :name="ring.name"
            :did="ring.did"
            :icon="ring.icon"
            :emblem="ring.emblem"
            size="lg"
          />
          <div class="min-w-0 space-y-2">
            <h1 class="text-3xl text-balance sm:text-4xl" dir="auto">{{ ring.name }}</h1>
            <p v-if="ring.description" class="text-muted max-w-2xl text-pretty whitespace-pre-line" dir="auto">
              {{ ring.description }}
            </p>
          </div>
        </div>
        <p class="text-muted flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <NuxtLink :to="`/u/${ring.handle ?? ring.did}`" class="hover:text-accent">
            {{ $t('ring.byline', { handle: isolate(ring.handle ?? ring.did) }) }}
          </NuxtLink>
          <span>{{ $t('ring.sites', ring.members.length) }}</span>
          <span>{{ joinBadge }}</span>
          <span v-if="!ring.directory">{{ $t('ring.unlistedBadge') }}</span>
          <a
            v-if="ring.homepage"
            :href="ring.homepage"
            target="_blank"
            rel="noopener"
            class="hover:text-accent inline-flex items-center gap-1"
          >
            {{ $t('ring.homepage') }}
            <UIcon name="i-pixelarticons-external-link" class="size-4" aria-hidden="true" />
            <span class="sr-only">{{ $t('a11y.newTab') }}</span>
          </a>
        </p>
        <ClientOnly>
          <div class="flex flex-wrap gap-2">
            <UButton
              v-if="isLoggedIn && !mySite && !joining && !isBlocked"
              icon="i-pixelarticons-plus"
              :label="ring.joinPolicy === 'approval' && !isOwner ? $t('join.request') : $t('join.button')"
              @click="joining = true"
            />
            <UButton
              v-else-if="!isLoggedIn"
              icon="i-pixelarticons-login"
              :ui="{ leadingIcon: 'rtl:-scale-x-100' }"
              :to="{ path: '/login', query: { redirect: route.fullPath } }"
              :label="$t('join.signIn')"
            />
            <UButton
              v-if="hasLinkedSites"
              :to="randomLink"
              external
              icon="i-pixelarticons-shuffle"
              color="neutral"
              variant="subtle"
              :label="$t('ring.random')"
            />
            <UButton
              v-if="isGroup && isLoggedIn && !isOwner"
              icon="i-pixelarticons-users"
              color="neutral"
              variant="ghost"
              :label="$t('group.manage')"
              @click="manageGroup"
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
                :description="$t('ring.deleteConfirmBody')"
                :confirm-label="$t('ring.delete')"
                :disabled="busy"
                @confirm="deleteRing"
              >
                <UButton icon="i-pixelarticons-trash" color="error" variant="subtle" :label="$t('ring.delete')" />
              </ConfirmPopover>
            </template>
          </div>
          <template #fallback>
            <div class="h-8" aria-hidden="true" />
          </template>
        </ClientOnly>
      </section>

      <ClientOnly>
        <section v-if="joining" class="max-w-2xl space-y-4" aria-labelledby="join-heading">
          <h2 id="join-heading" class="text-lg font-semibold">{{ $t('join.title') }}</h2>
          <p class="text-muted text-sm">{{ $t('join.twoSteps') }}</p>
          <p v-if="ring.joinPolicy === 'approval' && !isOwner" class="text-muted text-sm">
            {{ $t('join.approvalNote') }}
          </p>
          <p v-if="isGroup" class="text-muted text-sm">{{ $t('group.joinNote') }}</p>
          <GroupAccessAlert v-if="isGroup && groupAccess === 'missing'" />
          <SiteForm v-else :submit-label="$t('join.submit')" :busy="busy" @submit="join" @cancel="joining = false" />
          <UAlert
            v-if="groupPending"
            role="status"
            color="warning"
            variant="subtle"
            icon="i-pixelarticons-clock"
            :description="$t('group.pending')"
          />
        </section>

        <section v-if="mySite" class="space-y-4" aria-labelledby="mine-heading">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 id="mine-heading" class="text-lg font-semibold">{{ $t('join.yourSite') }}</h2>
            <UBadge
              :color="myStatus === 'listed' ? 'success' : 'warning'"
              variant="subtle"
              :label="myStatus === 'listed' ? $t('join.listed') : $t('join.pending')"
            />
          </div>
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
            <div v-if="myStatus === 'listed'" class="space-y-3">
              <h3 class="font-semibold">{{ $t('widget.title') }}</h3>
              <RingWidget :ring="ring" :site-url="mySite.url" />
              <div class="flex flex-wrap items-center gap-3">
                <UButton
                  icon="i-pixelarticons-search"
                  :label="$t('widget.check')"
                  :loading="checking"
                  :disabled="checking"
                  @click="check(mySite)"
                />
                <span role="status"><LinkBadge v-if="myLinks" :status="myLinks" /></span>
              </div>
              <p v-if="myLinks === 'missing'" class="text-muted text-sm">{{ $t('widget.missingBody') }}</p>
            </div>
            <p v-else class="text-muted text-sm">{{ $t('join.pendingBody') }}</p>
            <div class="flex flex-wrap gap-2">
              <UButton
                icon="i-pixelarticons-pencil"
                color="neutral"
                variant="subtle"
                :label="$t('join.edit')"
                @click="editingSite = true"
              />
              <ConfirmPopover
                :title="$t('join.leaveConfirm')"
                :confirm-label="$t('join.leave')"
                :disabled="busy"
                @confirm="leave"
              >
                <UButton
                  icon="i-pixelarticons-logout"
                  :ui="{ leadingIcon: 'rtl:-scale-x-100' }"
                  color="error"
                  variant="subtle"
                  :label="$t('join.leave')"
                />
              </ConfirmPopover>
            </div>
          </template>
        </section>

        <section v-if="isOwner && ring.pending.length" class="space-y-4" aria-labelledby="pending-heading">
          <h2 id="pending-heading" class="text-lg font-semibold">
            {{ $t('members.pending', ring.pending.length) }}
          </h2>
          <MemberList :members="ring.pending">
            <template #actions="{ member }">
              <UButton size="sm" icon="i-pixelarticons-check" :label="$t('members.accept')" @click="accept(member)" />
              <ConfirmPopover
                :title="$t('members.declineConfirm')"
                :confirm-label="$t('members.decline')"
                @confirm="remove(member)"
              >
                <UButton
                  size="sm"
                  color="neutral"
                  variant="ghost"
                  icon="i-pixelarticons-close"
                  :aria-label="$t('members.decline')"
                />
              </ConfirmPopover>
            </template>
          </MemberList>
        </section>
      </ClientOnly>

      <section class="space-y-4" aria-labelledby="members-heading">
        <h2 id="members-heading" class="text-lg font-semibold">{{ $t('members.title') }}</h2>
        <p v-if="skipsSites" class="text-muted text-sm">{{ $t('members.skipped') }}</p>
        <MemberList v-if="ring.members.length" :members="ring.members" :links-of="linksOf">
          <template v-if="isOwner" #actions="{ member }">
            <ConfirmPopover
              v-if="member.did !== me"
              :title="$t('members.removeConfirm')"
              :description="$t('members.removeConfirmBody')"
              :confirm-label="$t('members.remove')"
              @confirm="remove(member)"
            >
              <UButton
                size="sm"
                color="neutral"
                variant="ghost"
                icon="i-pixelarticons-user-x"
                :aria-label="$t('members.removeNamed', { title: member.title })"
              />
            </ConfirmPopover>
          </template>
        </MemberList>
        <p v-else class="empty-state">
          {{ $t('members.empty') }}
        </p>
      </section>

      <ClientOnly>
        <section v-if="isOwner && ring.blocked.length" class="space-y-4" aria-labelledby="blocked-heading">
          <h2 id="blocked-heading" class="text-lg font-semibold">{{ $t('members.blocked') }}</h2>
          <p class="text-muted text-sm">{{ $t('members.blockedBody') }}</p>
          <ul class="divide-default divide-y border-(length:--edge) border-(--ink)">
            <li v-for="did in ring.blocked" :key="did" class="flex items-center justify-between gap-3 p-4">
              <NuxtLink :to="`/u/${did}`" class="hover:text-accent truncate text-sm">{{ did }}</NuxtLink>
              <UButton
                size="sm"
                color="neutral"
                variant="subtle"
                :label="$t('members.unblock')"
                @click="unblock(did)"
              />
            </li>
          </ul>
        </section>
      </ClientOnly>

      <a
        :href="ringReportUrl(ring)"
        target="_blank"
        rel="noopener noreferrer"
        class="text-muted hover:text-accent inline-flex items-center gap-1 text-sm"
      >
        <UIcon name="i-pixelarticons-flag" class="size-4" aria-hidden="true" />
        {{ $t('ring.report') }}
        <span class="sr-only">{{ $t('a11y.newTab') }}</span>
      </a>
    </template>
  </div>
</template>
