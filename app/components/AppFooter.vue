<template>
  <footer class="mt-16 hidden border-t-(length:--edge) border-(--ink) bg-(--surface) md:block">
    <div class="footer-tiles" aria-hidden="true" />
    <div class="page-width flex flex-col items-center gap-3 py-6">
      <LegalLinks footer class="whitespace-nowrap" />
      <p class="kicker text-muted" aria-hidden="true">↑ ↑ ↓ ↓ ← → ← → B A</p>
    </div>
  </footer>
</template>

<style scoped>
.footer-tiles {
  height: 0.75rem;
  border-bottom: var(--edge) solid var(--ink);
  background:
    repeating-linear-gradient(
      90deg,
      transparent 0 0.75rem,
      color-mix(in srgb, var(--ink) 18%, transparent) 0.75rem 1.5rem
    ),
    repeating-linear-gradient(
      90deg,
      var(--green) 0 6rem,
      var(--cyan) 6rem 12rem,
      var(--violet) 12rem 18rem,
      var(--pink) 18rem 24rem,
      var(--orange) 24rem 30rem,
      var(--yellow) 30rem 36rem
    );
}
</style>
