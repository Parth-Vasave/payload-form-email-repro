# Form builder emails: submission values are HTML-escaped in plain-text fields

Minimal reproduction for `@payloadcms/plugin-form-builder` 3.97.0. It uses SQLite and captures emails instead of sending them.

```sh
npm install
npm start
```

It creates a form whose email uses `{{email}}` and `{{name}}`, submits it as `Pat O'Brien & Sons` / `pat.o'brien@example.com`, and compares the captured email with the expected values.

- `to`, `replyTo` and `subject` contain HTML entities (`FAIL`)
- a link URL containing a variable is escaped twice (`FAIL`)
- the HTML body text is escaped, which is correct (`ok`)
