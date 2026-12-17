<template>
  <div class="w-full space-y-10" aria-hidden="true">
    <div class="space-y-4">
      <div class="space-y-2">
        <div class="bg-muted h-9 w-64 animate-pulse rounded" />
        <div class="bg-muted h-6 w-full max-w-xl animate-pulse rounded" />
      </div>
      <div class="bg-muted h-5 w-72 animate-pulse rounded" />
      <div class="bg-muted h-8 w-32 animate-pulse rounded-md" />
    </div>
    <div class="space-y-4">
      <div class="bg-muted h-7 w-24 animate-pulse rounded" />
      <RingListSkeleton :rows="3" />
    </div>
  </div>
</template>
