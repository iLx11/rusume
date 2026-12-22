<script setup lang="ts">
import { computed } from 'vue'
import {
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Trash2,
  Plus,
  Settings2,
  Palette,
  Check,
  RefreshCcw,
  ImagePlus,
  FileUp,
  Copy,
  ArrowUpToLine,
  ArrowDownToLine,
  Pipette,
  PenLine,
  X,
} from 'lucide-vue-next'
import {
  doc,
  docs,
  toast,
  active as s,
  pane,
  layer as l,
  modal,
  drawer,
  move,
  removeSection,
  removeLayer,
  upload,
  pick,
  count,
} from './store'
import { defaults, swatches, plain, rich, item, icons, uid } from './model'
import FontSelect from './FontSelect.vue'
import { hasFont, inlineFonts, removeFont } from './fonts'
import Templates from './Templates.vue'
import Editable from './Editable.vue'
const t = computed(() => doc.value.style)
defineProps<{ importing: boolean }>()
const emit = defineEmits<{ importFont: [] }>()
const missingInline = computed(() => [...inlineFonts(doc.value)].some(id => !hasFont(id)))
async function deleteFont() {
  const id = t.value.font
  if (typeof id !== 'string') return
  if (docs.value.some(d => (d !== doc.value && d.style.font === id) ||
    inlineFonts(d).has(id))) {
    toast('其他简历或局部文字仍在使用此字体，请先更换')
    return
  }
  if (!confirm('从本机移除此字体，并恢复默认字体？')) return
  try {
    await removeFont(id)
    if (t.value.font === id) t.value.font = defaults.font
  } catch { toast('无法移除字体') }
}
const controls = [
  ['size', '正文字号', 11, 20, 1, 'px'],
  ['heading', '标题字号', 15, 28, 1, 'px'],
  ['line', '行间距', 1, 2.5, 0.05, ''],
  ['gap', '模块间距', 4, 50, 1, 'px'],
  ['margin', '左右边距', 16, 85, 1, 'px'],
  ['inset', '上下边距', 16, 90, 1, 'px'],
] as const
const sizeKeys = [
  ['x', '横坐标', 0, 780],
  ['y', '纵坐标', 0, 1110],
  ['w', '宽度', 12, 794],
  ['h', '高度', 5, 1122],
  ['rotation', '旋转', -180, 180],
] as const
function clone() {
  if (l.value) {
    const copy = {
      ...l.value,
      id: uid(),
      x: Math.min(770, l.value.x + 12),
      y: Math.min(1100, l.value.y + 15),
    }
    doc.value.elements.push(copy)
    pick(copy.id)
  }
}
function addContact(icon: keyof typeof icons) {
  s.value.items.push(item('', '', '', '', '', icon))
}
</script>
<template>
  <aside class="right" :class="{ shown: drawer === 'right' }">
    <div class="tabs">
      <button :class="{ on: pane === 'style' }" @click="pane = 'style'"><Palette />全局样式</button
      ><button :class="{ on: pane === 'edit' }" @click="pane = 'edit'">
        <PenLine />{{ l ? '元素编辑' : '内容编辑' }}</button
      ><button class="narrow" @click="drawer = ''" title="关闭"><X /></button>
    </div>
    <div class="scroll" v-if="pane === 'style'">
      <div class="group">
        <div class="label">
          简历模板<button @click="modal = 'templates'">全部模板 <ChevronRight /></button>
        </div>
        <Templates />
      </div>
      <div class="group">
        <div class="label">
          主题色<small>{{ t.color.toUpperCase() }}</small>
        </div>
        <div class="colors">
          <button
            v-for="c in swatches"
            :key="c"
            :title="c"
            :style="{ background: c }"
            :class="{ on: c === t.color }"
            @click="t.color = c"
          >
            <Check v-if="t.color === c" /></button
          ><label class="custom" title="自定义颜色"
            ><Pipette /><input type="color" v-model="t.color"
          /></label>
        </div>
      </div>
      <div class="group format">
        <div class="label">
          字体与排版<button title="重置样式" @click="doc.style = { ...defaults }">
            <RefreshCcw />重置
          </button>
        </div>
        <div class="font-setting">
          <label>全局字体<FontSelect v-model="t.font" :disabled="importing" @import="emit('importFont')" /></label>
          <div class="font-actions">
            <button :disabled="importing" title="导入字体（TTF、OTF、WOFF、WOFF2，最大 32 MB）" @click="emit('importFont')">
              <FileUp />{{ importing ? '正在导入…' : '导入字体' }}
            </button>
            <button class="danger" v-if="typeof t.font === 'string' && hasFont(t.font)" :disabled="importing" @click="deleteFont">
              <Trash2 />移除字体
            </button>
          </div>
          <small v-if="!hasFont(t.font) || missingInline" class="error">{{ !hasFont(t.font) ? '全局' : '局部' }}字体缺失，已使用备用字体。请重新导入原字体文件。</small>
        </div>
        <label v-for="[key, label, min, max, step, unit] in controls" :key="key"
          >{{ label
          }}<input
            type="range"
            :min="min"
            :max="max"
            :step="step"
            v-model.number="t[key]"
            :style="{ '--p': ((t[key] - min) / (max - min)) * 100 + '%' }"
          /><span>{{ t[key] }} {{ unit }}</span></label
        >
      </div>
      <div class="group format">
        <div class="label">页面设置</div>
        <div class="pagination-setting">
          <label>自动紧凑分页<input class="switch" type="checkbox" v-model="t.compactPages" aria-describedby="pagination-hint" /></label>
          <p class="setting-note" id="pagination-hint">长条目可在段落或列表项之间跨页。可直接点击纸面编辑，离开正文后重新分页。独立分页符仍生效。</p>
        </div>
        <label>纸张颜色<input type="color" v-model="t.paper" /></label>
        <label>页眉插画<input class="switch" type="checkbox" v-model="t.art" /></label>
        <label>显示页码<input class="switch" type="checkbox" v-model="t.numbers" /></label>
      </div>
    </div>
    <div v-else-if="l" class="scroll edit" :key="l.id">
      <div class="group">
        <div class="label">
          <Settings2 />元素属性<button title="复制" @click="clone"><Copy /></button
          ><button
            title="置顶"
            @click="move(doc.elements, doc.elements.indexOf(l), doc.elements.length - 1)"
          >
            <ArrowUpToLine /></button
          ><button title="置底" @click="move(doc.elements, doc.elements.indexOf(l), 0)">
            <ArrowDownToLine />
          </button>
        </div>
        <label>锁定位置<input v-model="l.locked" type="checkbox" class="switch" /></label>
        <fieldset :disabled="l.locked">
          <label
            >所在页<select v-model="l.page">
              <option v-for="n in count" :value="n - 1">第 {{ n }} 页</option>
            </select></label
          >
          <label v-for="[key, label, min, max] in sizeKeys"
            >{{ label
            }}<input
              type="number"
              :min="min"
              :max="max"
              :value="l[key]"
              @change="
                l[key] = Math.min(
                  max,
                  Math.max(min, Number(($event.target as HTMLInputElement).value) || 0),
                )
              "
          /></label>
        </fieldset>
        <label
          >不透明度<input type="range" v-model.number="l.opacity" min="0" max="1" step=".05"
        /></label>
        <label v-if="['shape', 'image'].includes(l.kind)"
          >圆角<input type="range" v-model.number="l.round" min="0" max="50"
        /></label>
        <button class="outline wide" v-if="l.kind === 'image'" @click="upload(false, l)">
          <ImagePlus />替换图片
        </button>
        <label v-else>颜色<input type="color" v-model="l.color" /></label>
        <template v-if="l.kind === 'text'"
          ><label>字号<input type="range" min="8" max="96" v-model.number="l.size" /></label
          ><Editable class="editor" v-model="l.text"
        /></template>
        <div class="icons" v-if="l.kind === 'icon'">
          <button
            v-for="(ico, name) in icons"
            :class="{ on: l.icon === name }"
            @click="l.icon = name"
            :title="name"
          >
            <component :is="ico" />
          </button>
        </div>
        <button class="danger wide" @click="removeLayer"><Trash2 />删除元素</button>
      </div>
    </div>
    <div v-else class="scroll edit" :key="s.id">
      <div class="group">
        <div class="label">
          {{ plain(s.title) || '模块设置'
          }}<input
            type="checkbox"
            class="switch"
            :checked="!s.hidden"
            @change="s.hidden = !s.hidden"
            title="在简历中显示"
          />
        </div>
        <template v-if="s.kind === 'section'">
          <input
            :value="plain(s.title)"
            @input="s.title = rich(($event.target as HTMLInputElement).value)"
            placeholder="模块名称"
          />
          <label>显示标题<input type="checkbox" class="switch" v-model="s.showTitle" /></label>
          <label>另起一页<input type="checkbox" class="switch" v-model="s.breakBefore" :disabled="t.compactPages" :aria-describedby="t.compactPages ? 'module-pagination-hint' : undefined" /></label>
          <p v-if="t.compactPages" class="setting-note" id="module-pagination-hint">自动紧凑分页已开启。在「全局样式 → 页面设置」关闭后，本项才生效。</p>
          <details>
            <summary>模块图标</summary>
            <div class="icons">
              <button
                v-for="(ico, name) in icons"
                :title="name"
                :class="{ on: s.icon === name }"
                @click="s.icon = name"
              >
                <component :is="ico" />
              </button>
            </div>
          </details>
        </template>
        <template v-if="s.kind === 'profile'">
          <label>姓名或昵称</label><Editable v-model="s.items[0].head" single class="editor" />
          <label>求职意向</label><Editable v-model="s.items[0].meta" single class="editor" />
          <button class="outline wide" @click="upload(true,s.items[0])"><ImagePlus />{{s.items[0].src?'更换':'上传'}}证件照</button>
          <button v-if="s.items[0].src" class="danger wide" @click="s.items[0].src=''" ><Trash2/>移除证件照</button>
        </template>
      </div>
      <template v-for="(it, i) in s.items" :key="it.id">
        <div class="group" v-if="s.kind !== 'profile' || i">
          <div class="label">
            {{ s.kind === 'profile' ? '联系方式' : '内容' }} {{ s.kind === 'profile' ? i : i + 1 }}
            <button
              title="上移"
              :disabled="i <= (s.kind === 'profile' ? 1 : 0)"
              @click="move(s.items, i, i - 1)"
            >
              <ChevronUp />
            </button>
            <button title="下移" :disabled="i === s.items.length - 1" @click="move(s.items, i, i + 1)">
              <ChevronDown />
            </button>
            <button title="删除此项" @click="s.items.splice(i, 1)"><Trash2 /></button>
          </div>
          <div class="row">
            <select v-if="s.kind === 'profile'" v-model="it.icon">
              <option
                v-for="(label, k) in {
                  Globe: '网站',
                  Mail: '邮箱',
                  Phone: '电话',
                  MapPin: '城市',
                  Github: 'GitHub',
                  Link2: '链接',
                  Calendar: '日期',
                  UserRound: '其他',
                }"
                :value="k"
              >
                {{ label }}
              </option>
            </select>
            <input
              :value="plain(it.head)"
              @input="it.head = rich(($event.target as HTMLInputElement).value)"
              :placeholder="s.kind === 'profile' ? '填写信息' : '条目标题（可选）'"
            />
          </div>
          <input v-model="it.url" placeholder="链接地址（可选）" />
          <template v-if="s.kind !== 'profile'">
            <input
              :value="plain(it.meta)"
              @input="it.meta = rich(($event.target as HTMLInputElement).value)"
              placeholder="时间或备注"
            />
            <input v-model="it.tags" placeholder="标签，用逗号分隔" />
            <Editable :id="`entry-body-${it.id}`" v-model="it.body" class="editor body" />
            <button class="outline wide" @click="upload(false,it)"><ImagePlus/>{{it.src?'更换':'添加'}}条目配图</button>
            <template v-if="it.src">
              <label>配图大小<input type="range" min="60" max="145" :value="it.imageSize||91" @input="it.imageSize=Number(($event.target as HTMLInputElement).value)"/></label>
              <button class="danger wide" @click="it.src=''" ><Trash2/>移除配图</button>
            </template>
          </template>
        </div>
      </template>
      <div class="group">
        <button v-if="s.kind === 'profile'" class="outline wide" @click="addContact('Mail')">
          <Plus />添加联系方式
        </button>
        <button
          v-else-if="s.kind === 'section'"
          class="outline wide"
          @click="
            s.items.push(item('新条目', '点击编辑内容'));
            s.hidden = false
          "
        >
          <Plus />添加条目
        </button>
        <button class="danger wide" v-if="s.kind !== 'profile'" @click="removeSection(s)">
          <Trash2 />删除模块
        </button>
      </div>
    </div>
  </aside>
</template>
