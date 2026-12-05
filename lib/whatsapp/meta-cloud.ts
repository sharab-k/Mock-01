import type { SendResult, TemplateMessage, WhatsAppProvider } from './provider'

const GRAPH = 'https://graph.facebook.com/v21.0'

type Config = { phoneNumberId: string; token: string }

// Meta WhatsApp Cloud API. Needs WHATSAPP_PHONE_NUMBER_ID and WHATSAPP_TOKEN
// (a permanent System User token) — see .env.example.
export function metaCloudProvider(config: Config, fetchImpl: typeof fetch = fetch): WhatsAppProvider {
  const headers = { Authorization: `Bearer ${config.token}` }

  async function uploadDocument(doc: NonNullable<TemplateMessage['document']>): Promise<string> {
    const form = new FormData()
    form.append('messaging_product', 'whatsapp')
    form.append('type', 'application/pdf')
    form.append('file', new Blob([doc.bytes as BlobPart], { type: 'application/pdf' }), doc.filename)
    const res = await fetchImpl(`${GRAPH}/${config.phoneNumberId}/media`, { method: 'POST', headers, body: form })
    const json = (await res.json().catch(() => ({}))) as { id?: string; error?: { message?: string } }
    if (!res.ok || !json.id) throw new Error(json.error?.message ?? `Media upload failed (${res.status})`)
    return json.id
  }

  return {
    async send(message: TemplateMessage): Promise<SendResult> {
      try {
        const components: unknown[] = []
        if (message.document) {
          const id = await uploadDocument(message.document)
          components.push({ type: 'header', parameters: [{ type: 'document', document: { id, filename: message.document.filename } }] })
        }
        components.push({ type: 'body', parameters: message.bodyParams.map((text) => ({ type: 'text', text })) })

        const res = await fetchImpl(`${GRAPH}/${config.phoneNumberId}/messages`, {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: message.to.replace(/^\+/, ''),
            type: 'template',
            template: { name: message.templateName, language: { code: message.languageCode }, components },
          }),
        })
        const json = (await res.json().catch(() => ({}))) as { messages?: { id: string }[]; error?: { message?: string } }
        if (res.ok && json.messages?.[0]?.id) return { ok: true, messageId: json.messages[0].id }

        // 429 and 5xx are worth retrying; a 4xx (bad number, unapproved template) is not.
        const retryable = res.status === 429 || res.status >= 500
        return { ok: false, error: json.error?.message ?? `HTTP ${res.status}`, retryable }
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Network error', retryable: true }
      }
    },
  }
}
