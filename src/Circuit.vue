<script setup lang="ts">
// The board motif is drawn at print resolution and recoloured with the document.
import { computed } from 'vue'
import { doc } from './store'
const board = computed(() => {
  const color = doc.value.style.color
  const c = document.createElement('canvas')
  c.width = 1050
  c.height = 534
  const p = c.getContext('2d')!
  p.scale(3, 3)
  p.translate(215, 89)
  p.scale(1, 0.57)
  p.rotate(-Math.PI / 4)
  function box(r: number, z: number, fill: string, stroke: string, width = 1, radius = 7) {
    p.save()
    p.translate(z, -z)
    p.beginPath()
    p.roundRect(-r, -r, 2 * r, 2 * r, radius)
    p.fillStyle = fill
    p.fill()
    p.strokeStyle = stroke
    p.lineWidth = width
    p.stroke()
    p.restore()
  }
  for (let k = 0; k < 4; k++) {
    p.rotate(Math.PI / 2)
    for (let i = -5; i < 6; i++) {
      const x = i * 9,
        y = 82 + ((i * 19 + 200) % 39),
        dx = i % 2 === 0 ? 28 : 0,
        end = 159 + ((i * 13 + 99) % 73)
      p.strokeStyle = color + (i % 3 ? '52' : '94')
      p.lineWidth = 1.3
      p.beginPath()
      p.moveTo(x, 51)
      p.lineTo(x, y)
      p.lineTo(x + Math.sign(i) * dx, y + dx)
      p.lineTo(x + Math.sign(i) * dx, end)
      p.stroke()
      p.beginPath()
      p.arc(x + Math.sign(i) * dx, end, 3.2, 0, Math.PI * 2)
      p.fillStyle = i % 2 ? 'white' : color + '66'
      p.fill()
      p.stroke()
      if (i % 3 === 1) {
        p.fillStyle = color
        p.fillRect(x - 2, y - 10, 4, 11)
      }
    }
    for (let i = 0; i < 10; i++)
      for (let j = 0; j < 10; j++) {
        p.fillStyle = color + '33'
        p.fillRect(65 + i * 12, 65 + j * 12, 2, 2)
      }
  }
  box(64, 0, color + '17', color + '99', 1.4)
  for (let k = 0; k < 4; k++) {
    p.rotate(Math.PI / 2)
    for (let j = -5; j <= 5; j++) {
      p.fillStyle = color + '88'
      p.fillRect(j * 8 - 2, 48, 4, 11)
      p.fillStyle = color
      p.fillRect(j * 8 - 2, 55, 4, 2)
    }
  }
  for (let i = 0; i < 13; i++) box(50, i, color, color)
  box(50, 13, 'white', color, 2)
  box(45, 13, color + '1a', color + '88')
  box(38, 13, color + '22', color, 1.4)
  p.translate(13, -13)
  p.fillStyle = color
  p.beginPath()
  p.arc(-31, 31, 2.6, 0, 7)
  p.fill()
  p.font = 'bold 29px Consolas,monospace'
  p.textAlign = 'center'
  p.fillText('</>', 0, 9)
  p.resetTransform()
  p.globalCompositeOperation = 'destination-in'
  const fade = p.createRadialGradient(640, 263, 95, 640, 263, 500)
  fade.addColorStop(0, 'black')
  fade.addColorStop(1, 'transparent')
  p.fillStyle = fade
  p.fillRect(0, 0, c.width, c.height)
  const edge = p.createLinearGradient(0, 0, 0, 534)
  edge.addColorStop(0, 'transparent')
  edge.addColorStop(0.19, 'black')
  edge.addColorStop(0.78, 'black')
  edge.addColorStop(1, 'transparent')
  p.fillStyle = edge
  p.fillRect(0, 0, c.width, c.height)
  return c.toDataURL()
})
</script>
<template><img alt="" :src="board" class="circuit" draggable="false" /></template>
