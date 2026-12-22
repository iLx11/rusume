import { z } from 'zod'
import DOMPurify from 'dompurify'
import {
  UserRound,
  CircleUserRound,
  Cpu,
  GraduationCap,
  BriefcaseBusiness,
  FolderOpen,
  BookOpen,
  Award,
  Heart,
  Languages,
  FileText,
  Wrench,
  Link2,
  Code2,
  Trophy,
  Lightbulb,
  Star,
  Mail,
  Phone,
  MapPin,
  Github,
  Globe,
  Calendar,
  Shapes,
  Image,
  Type,
  Square,
  Minus,
  Circle,
  Triangle,
  BadgeCheck,
  Building2,
  Layers,
  Terminal,
  Monitor,
} from 'lucide-vue-next'

export const icons = {
  UserRound,
  CircleUserRound,
  Cpu,
  GraduationCap,
  BriefcaseBusiness,
  FolderOpen,
  BookOpen,
  Award,
  Heart,
  Languages,
  FileText,
  Wrench,
  Link2,
  Code2,
  Trophy,
  Lightbulb,
  Star,
  Mail,
  Phone,
  MapPin,
  Github,
  Globe,
  Calendar,
  Shapes,
  Image,
  Type,
  Square,
  Minus,
  Circle,
  Triangle,
  BadgeCheck,
  Building2,
  Layers,
  Terminal,
  Monitor,
}
export const presets = {
  个人简介: 'CircleUserRound',
  专业技能: 'Cpu',
  开源项目: 'FolderOpen',
  工作经历: 'BriefcaseBusiness',
  教育经历: 'GraduationCap',
  实习经历: 'Building2',
  项目经历: 'Code2',
  获奖经历: 'Trophy',
  资格证书: 'Award',
  语言能力: 'Languages',
  兴趣爱好: 'Heart',
  作品链接: 'Link2',
  校园经历: 'BookOpen',
  自定义模块: 'FileText',
} as const
export const swatches = ['#3066d6', '#173452', '#0c917c', '#7960cf', '#df7540', '#d74362', '#30343c']
export const themes = [
  ['tech', '简约科技', swatches[0]],
  ['business', '沉稳商务', swatches[1]],
  ['fresh', '清新雅致', swatches[2]],
  ['mono', '学术经典', swatches[6]],
  ['creative', '创意排版', swatches[3]],
  ['warm', '暖调简历', swatches[4]],
  ['press', '黑白打印', '#000000'],
  ['studio', '工程履历', '#006c70'],
] as const
export const fonts = [
  '微软雅黑',
  '等线',
  '宋体',
  '黑体',
  '楷体',
  '苹方',
  'Arial',
  'Georgia',
  'Times New Roman',
]
export const fontList = [
  'Microsoft YaHei',
  'DengXian',
  'SimSun',
  'SimHei',
  'KaiTi',
  'PingFang SC',
  'Arial',
  'Georgia',
  'Times New Roman',
]
export const uid = () => crypto.randomUUID()
const hex = z.string().regex(/^#[\da-f]{6}$/i)
const num = (min: number, max: number) => z.number().min(min).max(max)
export function clean(raw: string) {
  return DOMPurify.sanitize(raw, {
    ALLOWED_TAGS: [
      'b',
      'i',
      'em',
      'strong',
      'u',
      'strike',
      's',
      'a',
      'span',
      'font',
      'div',
      'p',
      'br',
      'ul',
      'ol',
      'li',
      'sub',
      'sup',
      'mark',
    ],
    ALLOWED_ATTR: ['color', 'style', 'href', 'size', 'face', 'start'],
    ALLOW_DATA_ATTR: false,
    ALLOWED_URI_REGEXP: /^(https?:\/\/|mailto:|tel:|[^:]*$)/i,
  })
}
DOMPurify.addHook('uponSanitizeAttribute', (node, data) => {
  if (data.attrName === 'style')
    data.attrValue = data.attrValue
      .split(';')
      .filter(
        (d) =>
          /^\s*(color|background-color|font-size|font-family|font-weight|font-style|text-decoration|text-align|line-height)\s*:\s*[\w\s#.,%'"\u4e00-\u9fff()-]+$/i.test(
            d,
          ) && !/url\(/i.test(d),
      )
      .join(';')
  if (data.attrName === 'href' && !validLink(data.attrValue)) data.keepAttr = false
  if (data.attrName === 'start' && (node.nodeName !== 'OL' || !/^-?\d{1,9}$/.test(data.attrValue))) data.keepAttr = false
})
export function validLink(v: string) {
  return /^(https?:\/\/|mailto:|tel:)/i.test(v) ? v : undefined
}
export function plain(html: string) {
  const el = document.createElement('div')
  el.innerHTML = clean(html.replace(/<br\s*\/?>|<\/(div|p|li)>/gi, '\n'))
  return el.textContent?.trim() || ''
}
export function rich(text: string) {
  const el = document.createElement('div')
  el.textContent = text
  return el.innerHTML.replace(/\r?\n/g, '<br>')
}
const html = z.string().max(150000).transform(clean)
const image = z
  .string()
  .max(6000000)
  .regex(/^(?:data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+)?$/)
const icon = z.enum(Object.keys(icons) as [keyof typeof icons, ...(keyof typeof icons)[]])
const id = z.string().regex(/^[\w-]{1,64}$/)
const entrySchema = z.object({
  id,
  head: html,
  meta: html,
  tags: html,
  body: html,
  url: z.string(),
  src: image.optional(),
  imageSize: num(60, 145).optional(),
  icon,
  hidden: z.boolean(),
})
const sectionSchema = z.object({
  id,
  title: html,
  icon,
  kind: z.enum(['profile', 'section', 'page']),
  hidden: z.boolean(),
  items: z.array(entrySchema).max(200),
  breakBefore: z.boolean(),
  showTitle: z.boolean(),
})
const elementSchema = z.object({
  id,
  kind: z.enum(['text', 'image', 'icon', 'shape', 'chip']),
  page: num(0, 199).int(),
  x: num(0, 794),
  y: num(0, 1123),
  w: num(8, 794),
  h: num(4, 1123),
  rotation: num(-180, 180),
  opacity: num(0, 1),
  color: hex,
  text: html,
  src: image,
  size: num(8, 96),
  icon,
  locked: z.boolean(),
  round: num(0, 100),
})
export const schema = z
  .object({
    version: z.literal(1),
    id,
    name: z.string().max(150),
    style: z.object({
      theme: z.enum(['tech', 'business', 'fresh', 'mono', 'creative', 'warm', 'press', 'studio']),
      color: hex,
      font: z.union([num(0, fonts.length - 1).int(), z.string().regex(/^FolioFont[a-f0-9]{32}$/)]),
      size: num(11, 20),
      heading: num(15, 28),
      line: num(1, 2.5),
      gap: num(4, 50),
      margin: num(16, 85),
      inset: num(16, 90),
      paper: hex,
      numbers: z.boolean(),
      art: z.boolean(),
      // Old backups without this field retain their original layout.
      compactPages: z.boolean().default(false),
    }),
    sections: z.array(sectionSchema).min(1).max(200),
    elements: z.array(elementSchema).max(400),
  })
  .refine((d) => {
    const ids = [
      ...d.sections.flatMap((s) => [s.id, ...s.items.map((i) => i.id)]),
      ...d.elements.map((e) => e.id),
    ]
    return (
      new Set(ids).size === ids.length &&
      d.sections.some((s) => s.kind === 'profile' && s.items.length > 0)
    )
  })
export type Resume = z.infer<typeof schema>
export type Section = z.infer<typeof sectionSchema>
export type Item = z.infer<typeof entrySchema>
export type Layer = z.infer<typeof elementSchema>
export type BodyFragment = {
  start: number
  html: string
  isCurrent: (source: string) => boolean
  write: (source: string, html: string) => string | undefined
}
export type Block = { section: Section; item?: Item; first: boolean; fragment?: BodyFragment }
export const item = (
  head = '',
  body = '',
  tags = '',
  meta = '',
  url = '',
  icon: Item['icon'] = 'Link2',
): Item => ({ id: uid(), head, meta, tags, body, url, icon, hidden: false })
export function section(title: string, items = [item()], hidden = false): Section {
  return {
    id: uid(),
    title,
    items,
    hidden,
    kind: 'section',
    icon: presets[title as keyof typeof presets] || 'FileText',
    showTitle: true,
    breakBefore: false,
  }
}
export const defaults: Resume['style'] = {
  theme: 'tech',
  color: swatches[0],
  font: 0,
  size: 15,
  heading: 20,
  line: 1.72,
  gap: 25,
  margin: 51,
  inset: 43,
  paper: '#ffffff',
  numbers: false,
  art: false,
  compactPages: true,
}
export function initial(): Resume {
  const profile = section('基本信息')
  profile.kind = 'profile'
  profile.icon = 'UserRound'
  return {
    id: uid(),
    version: 1,
    name: '未命名简历',
    style: { ...defaults },
    elements: [],
    sections: [profile, ...['个人简介', '工作经历', '项目经历', '专业技能', '教育经历'].map(title => section(title))],
  }
}
