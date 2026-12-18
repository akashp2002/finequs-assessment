// The UI stores IST wall-clock minutes in the same format as datetime-local.
// India has a fixed UTC offset. Use UTC arithmetic to avoid browser timezone changes.
export function istMinute(instant: Date) {
  return new Date(instant.getTime() + 330 * 60000).toISOString().slice(0, 16);
}
export function shift(value: string, minutes: number) {
  return new Date(Date.parse(value + "Z") + minutes * 60000)
    .toISOString()
    .slice(0, 16);
}
export function elapsed(start: string, end: string) {
  const minutes = (Date.parse(end + "Z") - Date.parse(start + "Z")) / 60000;
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  return [
    days && days + "d",
    hours && hours + "h",
    minutes % 60 && (minutes % 60) + "m",
  ]
    .filter(Boolean)
    .join(" ");
}
