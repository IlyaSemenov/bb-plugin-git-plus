/** Text decoded from Git output, with replacement characters for invalid UTF-8 bytes. */
export interface DecodedText {
  text: string
  isUtf8: boolean
}

// `ignoreBOM` keeps a leading U+FEFF, which starts the original path of a rename when its name does.
const strictDecoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true })

/** Decodes each NUL-separated value in the output of a Git command with `-z`. */
export function decodeNulSeparated(output: Buffer): DecodedText[] {
  const values: DecodedText[] = []
  let start = 0
  while (start < output.length) {
    let end = output.indexOf(0, start)
    if (end === -1) end = output.length
    const bytes = output.subarray(start, end)
    try {
      values.push({ text: strictDecoder.decode(bytes), isUtf8: true })
    } catch {
      values.push({ text: bytes.toString("utf8"), isUtf8: false })
    }
    start = end + 1
  }
  return values
}
