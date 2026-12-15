// Reuse one formatter across the rows of the log.
const localTime = new Intl.DateTimeFormat(undefined, {
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hourCycle: "h23",
  hour: "2-digit",
  minute: "numeric",
  second: "numeric",
})

/** Formats an author timestamp in the viewer's locale and time zone with a 24-hour clock. */
export function formatLocalTime(authoredAt: string) {
  return localTime.format(new Date(authoredAt))
}
