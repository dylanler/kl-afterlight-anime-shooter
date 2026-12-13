const icons = {
  locate:
    '<circle cx="12" cy="12" r="8"/><circle fill="currentColor" stroke="none" cx="12" cy="12" r="3"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/>',
  sound:
    '<path d="M3 9h4l6-5v16l-6-5H3z" fill="currentColor"/><path d="M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  mute: '<path d="M3 9h4l6-5v16l-6-5H3z" fill="currentColor"/><path d="m17 9 5 6m0-6-5 6"/>',
  full: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  exit: '<path d="M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5"/>',
  play: '<path d="M5 2 22 12 5 22Z" fill="currentColor" stroke="none"/>',
  pause: '<path stroke-width="5" stroke-linecap="butt" d="M7 4v16m10-16v16"/>',
  fast: '<path d="m1 4 8 8-8 8h6l8-8-8-8zm10 0 8 8-8 8h5l8-8-8-8Z" fill="currentColor" stroke="none"/>',
  pad: '<path d="M7 5h10c3 0 4 4.5 5 10s-2.6 5-5.5 1H7.6C4.3 20.3 1 20.5 2 15S4 5 7 5Z"/><path d="M6 10.6h4m-2-2v4m7.3-1.1h.1m2.1-2.3h.1"/>',
  gear: '<path d="m10 2-.6 2.3-2 .9-2.2-.9-2.4 3.8L4.5 10v3.6l-1.8 2 2.4 4.1 2.5-.9 2 .9.4 2.3h4l.5-2.3 2.1-.9 2.3.9 2.5-4.1-1.9-2V10l1.8-1.9-2.4-3.8-2.4.9-2-.9L14 2Z"/><circle cx="12" cy="12" r="3.6"/>',
  close: '<path d="m5 5 14 14M19 5 5 19"/>',
  cup: '<path d="M5 7h12l-1 13H6zM17 9h3q4 6-3 6M10 7l3-5h4M6 12h10"/>',
  bolt: '<path d="M15 1 3 14h8l-2 9 12-14h-8Z" fill="currentColor"/>',
  jump: '<path d="m3 13 9-9 9 9M3 21l9-9 9 9"/>',
  home: '<path d="m2 11 10-9 10 9m-18-1v11h6v-7h4v7h6V10"/>',
  retry: '<path d="M3 11a9 9 0 1 1 2 7M3 4v7h7"/>',
}
export function icon(name: string) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2" stroke-linejoin="round">${icons[name as keyof typeof icons]}</svg>`
}
