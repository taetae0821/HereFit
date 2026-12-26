const P = {
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM16 16l5 5',
  bag: 'M5 8h14l1 13H4L5 8ZM9 8V6a3 3 0 0 1 6 0v2',
  user: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM4 21c.6-4 3.8-6 8-6s7.4 2 8 6',
  heart: 'M12 20.5S3.5 15.5 3.5 9.4A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8.5 2.4C20.5 15.5 12 20.5 12 20.5Z',
  menu: 'M3 7h18M3 12h18M3 17h18',
  close: 'M5 5l14 14M19 5 5 19',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  chevron: 'm6 9 6 6 6-6',
  arrow: 'M4 12h16M14 6l6 6-6 6',
  rotateLeft: 'M4 5v5h5M4.5 10a8 8 0 1 1-.4 4',
  rotateRight: 'M20 5v5h-5M19.5 10a8 8 0 1 0 .4 4',
} as const
export function Icon({ name, size = 20, fill = false }: { name: keyof typeof P; size?: number; fill?: boolean }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={1.6} strokeLinecap="square" aria-hidden="true"><path d={P[name]} /></svg>
}
