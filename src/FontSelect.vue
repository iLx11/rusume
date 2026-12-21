<script setup lang="ts">
import { fonts } from './model'
import { hasFont, localFonts, type FontKey } from './fonts'
const value = defineModel<FontKey>({ required: true })
const emit = defineEmits<{ import: [] }>()
function change(event: Event) {
  const select = event.target as HTMLSelectElement
  const key = select.value
  // The picker is an action. Cancel must keep the previous selection.
  if (key === 'import') {
    select.value = String(value.value)
    emit('import')
  } else value.value = key.startsWith('FolioFont') ? key : Number(key)
}
</script>
<template>
  <select :value="value" @change="change">
    <option v-if="!hasFont(value)" disabled :value="value">缺少本地字体</option>
    <option value="import">＋ 导入字体…</option>
    <optgroup v-if="localFonts.length" label="本地字体">
      <option v-for="font in localFonts" :key="font.id" :value="font.id" :title="font.name">{{ font.name }}</option>
    </optgroup>
    <option v-for="(font, i) in fonts" :key="i" :value="i">{{ font }}</option>
  </select>
</template>
