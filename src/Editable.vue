<script setup lang="ts">
import { ref, watch, onMounted } from 'vue'
import { clean } from './model'
import { preview, busy } from './store'
const v = defineModel<string>({ required: true })
const props = defineProps<{ readonly?: boolean; single?: boolean }>()
const field = ref<HTMLElement>()
function sync() {
  if (field.value && field.value.innerHTML !== v.value) field.value.innerHTML = v.value
}
onMounted(sync)
watch(v, sync)
function input(event?: Event) {
  if (event instanceof InputEvent && event.isComposing) return
  if (field.value) v.value = clean(field.value.innerHTML)
}
function paste(e: ClipboardEvent) {
  document.execCommand('insertText', false, e.clipboardData?.getData('text/plain') || '')
}
</script>
<template>
  <div
    ref="field"
    class="editable"
    :contenteditable="!props.readonly && !preview && !busy"
    spellcheck="false"
    @input="input"
    @compositionend="input()"
    @paste.prevent="paste"
    @drop.prevent
    @keydown.enter="single && $event.preventDefault()"
  />
</template>
