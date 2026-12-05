// The one seam between the app and whichever WhatsApp service delivers the
// message (Meta Cloud API today). Everything above this file speaks only in
// terms of "send this template to this number"; swapping provider means
// writing another implementation of WhatsAppProvider, nothing else.

export type TemplateMessage = {
  /** E.164, e.g. +923001234567 */
  to: string
  templateName: string
  languageCode: string
  /** Body variables in order: {{1}}, {{2}}, … */
  bodyParams: string[]
  /** Optional PDF shown as the template's document header. */
  document?: { bytes: Uint8Array; filename: string }
}

export type SendResult =
  | { ok: true; messageId: string }
  // `retryable` false = the number/template is wrong, retrying cannot help.
  | { ok: false; error: string; retryable: boolean }

export interface WhatsAppProvider {
  send(message: TemplateMessage): Promise<SendResult>
}
