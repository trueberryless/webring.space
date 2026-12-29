<template>
  <UAlert
    color="neutral"
    variant="subtle"
    icon="i-pixelarticons-lock"
    :description="$t('group.access')"
    :actions="[
      {
        label: $t('group.allow'),
        color: 'neutral',
        variant: 'subtle',
        onClick: () => void requestGroupAccess(),
      },
    ]"
  />
</template>
