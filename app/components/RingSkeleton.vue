<template>
  <div class="w-full space-y-10" aria-hidden="true">
    <div class="space-y-4">
      <div class="flex items-start gap-5">
        <div class="bg-muted size-16 shrink-0 animate-pulse border-(length:--edge) border-(--ink) max-sm:hidden" />
        <div class="min-w-0 flex-1 space-y-2">
          <div class="bg-muted h-9 w-64 max-w-full animate-pulse sm:h-10" />
          <div class="bg-muted h-6 w-full max-w-xl animate-pulse" />
        </div>
      </div>
      <div class="bg-muted h-5 w-72 max-w-full animate-pulse" />
      <div class="bg-muted h-[2.375rem] w-32 animate-pulse" />
    </div>
    <div class="space-y-4">
      <div class="bg-muted h-7 w-24 animate-pulse" />
      <RingListSkeleton :rows="3" />
    </div>
  </div>
</template>
