<script setup lang="ts">
import { computed } from 'vue'
import { Check } from 'lucide-vue-next'
import { themes } from './model'
import { doc, modal } from './store'
const props = defineProps<{ full?: boolean }>()
const visibleThemes = computed(() => {
  if (props.full) return themes
  const index = themes.findIndex(([id]) => id === doc.value.style.theme)
  return index < 3 ? themes.slice(0, 3) : [themes[0], themes[1], themes[index]]
})
function choose(t: (typeof themes)[number]) {
  Object.assign(doc.value.style, {
    theme: t[0],
    color: t[2],
    art: t[0] === 'tech' && !doc.value.elements.some((e) => e.kind === 'image'),
  })
  modal.value = ''
}
</script>
<template>
  <div class="templates" :class="{ full }">
    <button
      v-for="t in visibleThemes"
      :key="t[0]"
      :title="t[1]"
      @click="choose(t)"
      :class="{ on: doc.style.theme === t[0] }"
    >
      <div :class="['sample', 't-' + t[0]]" :style="{ '--c': t[2] }">
        <div class="t-title"><b /><i /><em /></div>
        <div class="t-line" v-for="i in 4" :key="i"><b /><i /><i /><i /></div>
        <span v-if="doc.style.theme === t[0]"><Check /></span>
      </div>
      {{ t[1] }}
    </button>
  </div>
</template>
