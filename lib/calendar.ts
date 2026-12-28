type CalendarEvent = { id: string; name: string; start_at: string; end_at?: string | null; venue: string | null; area: string | null; ticket_url: string | null };

const stamp = (value: string) => new Date(value).toISOString().replace(/[-:]|\.\d{3}/g, "");
const escape = (value: string) => value.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");

/** A one-event calendar file that phones and calendar apps can open. */
export function calendarFile(event: CalendarEvent, now = new Date()) {
  // With no end time, block out two hours.
  const end = event.end_at ?? new Date(new Date(event.start_at).getTime() + 2 * 3600000).toISOString();
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Whats On London//EN", "BEGIN:VEVENT",
    `UID:${event.id}@whatson`, `DTSTAMP:${stamp(now.toISOString())}`, `DTSTART:${stamp(event.start_at)}`, `DTEND:${stamp(end)}`,
    `SUMMARY:${escape(event.name)}`, `LOCATION:${escape([event.venue, event.area].filter(Boolean).join(", "))}`,
    ...(event.ticket_url ? [`URL:${event.ticket_url.replace(/\s/g, "")}`] : []),
    "END:VEVENT", "END:VCALENDAR", ""].join("\r\n");
}
