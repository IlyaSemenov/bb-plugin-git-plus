import { experimental_copyToClipboard, experimental_showErrorToast } from "@get-bb/plugin-sdk/app"

/** Copies plain text through bb and shows an error when the clipboard is unavailable. */
export async function copyText(text: string, fallbackMessage: string) {
  const written = await experimental_copyToClipboard({ text })
  if (!written) experimental_showErrorToast({ error: null, fallbackMessage })
  return written
}
