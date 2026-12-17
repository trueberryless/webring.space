<script setup lang="ts" generic="T extends string">
const model = defineModel<T>({ required: true })
const { items, legend } = defineProps<{
  items: readonly { value: T; label: string; description?: string }[]
  legend: string
}>()
const name = useId()
</script>

<template>
  <fieldset>
    <legend class="mb-1 text-sm font-medium">{{ legend }}</legend>
    <div class="choice-list">
      <label v-for="item in items" :key="item.value" class="choice" :data-checked="model === item.value || undefined">
        <input v-model="model" class="choice-radio" type="radio" :name="name" :value="item.value" />
        <span class="min-w-0">
          <span class="block text-sm font-medium">{{ item.label }}</span>
          <span v-if="item.description" class="text-muted block text-sm">{{ item.description }}</span>
        </span>
      </label>
    </div>
  </fieldset>
</template>
