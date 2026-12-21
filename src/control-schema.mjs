import { z } from 'zod'

// Also imported by the stdio adapter. No executable paths, file paths, URLs,
// raw HTML, profile fields or model settings are part of this protocol.
const id = z.string().regex(/^[\w-]{1,64}$/)
const label = z.string().trim().min(1).max(300)
const fields = {
  title: z.string().max(300).optional(),
  date: z.string().max(120).optional(),
  tags: z.string().max(600).optional(),
  body: z.string().max(30000).optional(),
}
const operation = z.discriminatedUnion('op', [
  z.strictObject({ op: z.literal('update_item'), id, ...fields }),
  z.strictObject({ op: z.literal('replace_text'), id, find: z.string().min(1).max(5000), replace: z.string().max(5000) }),
  z.strictObject({ op: z.literal('add_item'), sectionId: id, ...fields }),
  z.strictObject({ op: z.literal('remove_item'), id }),
  z.strictObject({ op: z.literal('rename_section'), id, title: label }),
  z.strictObject({ op: z.literal('move_section'), id, targetId: id, position: z.enum(['before', 'after']) }),
  z.strictObject({ op: z.literal('add_section'), title: label, body: z.string().max(30000) }),
  z.strictObject({ op: z.literal('remove_section'), id }),
])
export const readFields = {
  practiceId: z.uuid().optional().describe('教程练习专用。传入后只允许访问该次临时练习，不读取正式简历。'),
}
export const editFields = {
  ...readFields,
  documentId: id,
  revision: z.string().regex(/^[a-f0-9]{64}$/),
  operations: z.array(operation).min(1).max(60),
  dryRun: z.boolean().optional(),
}
export const requestSchema = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('read'), ...readFields }),
  z.strictObject({ action: z.literal('apply'), ...editFields }),
])
