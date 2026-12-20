import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { formBuilderPlugin } from '@payloadcms/plugin-form-builder'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { rmSync } from 'node:fs'
import { buildConfig, getPayload } from 'payload'

rmSync('./repro.db', { force: true })

// Collect emails instead of sending them.
const sent = []

const payload = await getPayload({
  config: buildConfig({
    collections: [],
    db: sqliteAdapter({ client: { url: 'file:./repro.db' }, push: true }),
    editor: lexicalEditor(),
    email: () => ({
      name: 'capture',
      defaultFromAddress: 'site@example.com',
      defaultFromName: 'Site',
      sendEmail: async (message) => {
        sent.push(message)
      },
    }),
    plugins: [formBuilderPlugin({})],
    secret: 'repro',
    telemetry: false,
    typescript: { autoGenerate: false },
  }),
})

const text = (value) => ({
  type: 'text', detail: 0, format: 0, mode: 'normal', style: '', text: value, version: 1,
})
const block = { direction: 'ltr', format: '', indent: 0, version: 1 }

const message = {
  root: {
    ...block,
    type: 'root',
    children: [
      {
        ...block,
        type: 'paragraph',
        children: [
          text('Hello {{name}} '),
          {
            ...block,
            id: '1',
            type: 'link',
            children: [text('your link')],
            fields: { linkType: 'custom', newTab: false, url: 'https://example.com/{{path}}' },
            version: 3,
          },
        ],
        textFormat: 0,
      },
    ],
  },
}

const form = await payload.create({
  collection: 'forms',
  data: {
    confirmationMessage: message,
    confirmationType: 'message',
    emails: [
      {
        emailFrom: 'site@example.com',
        emailTo: '{{email}}',
        message,
        replyTo: '{{email}}',
        subject: 'Enquiry from {{name}}',
      },
    ],
    fields: [
      { name: 'name', blockType: 'text' },
      { name: 'email', blockType: 'email' },
      { name: 'path', blockType: 'text' },
    ],
    title: 'Contact',
  },
  overrideAccess: true,
})

await payload.create({
  collection: 'form-submissions',
  data: {
    form: form.id,
    submissionData: [
      { field: 'name', value: "Pat O'Brien & Sons" },
      { field: 'email', value: "pat.o'brien@example.com" },
      { field: 'path', value: 'search?a=1&b=2' },
    ],
  },
  overrideAccess: true,
})

const [email] = sent
const expected = {
  to: "pat.o'brien@example.com",
  replyTo: "pat.o'brien@example.com",
  subject: "Enquiry from Pat O'Brien & Sons",
}

for (const [key, value] of Object.entries(expected)) {
  console.log(`${email[key] === value ? 'ok  ' : 'FAIL'} ${key}\n  expected: ${value}\n  actual:   ${email[key]}`)
}

const href = email.html.match(/href="([^"]*)"/)?.[1]
const expectedHref = 'https://example.com/search?a=1&amp;b=2'
console.log(`${href === expectedHref ? 'ok  ' : 'FAIL'} link href\n  expected: ${expectedHref}\n  actual:   ${href}`)

// The body is HTML, so escaping is correct here.
const bodyEscaped = email.html.includes('Pat O&#39;Brien &amp; Sons')
console.log(`${bodyEscaped ? 'ok  ' : 'FAIL'} body text is escaped`)

process.exit(0)
