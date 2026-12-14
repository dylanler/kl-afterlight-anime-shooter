import { warning, counterWindow } from './combat'

const ink = '#0a0919'
const cyan = '#78ffff'
const touch = matchMedia('(pointer: coarse)').matches

// One pair of shrinking brackets for the earliest collision, regardless of
// volley size. The chevrons appear only while a counter can actually land.
export function drawTiming(c: CanvasRenderingContext2D, eta: number, charged: boolean,
  teach: boolean, aim: number, angle: number) {
  const ready = charged && eta <= counterWindow
  document.getElementById('blink')!.classList.toggle('ready', ready)
  if (eta > warning) return
  const r = 22 + 24 * eta / warning
  const tint = ready ? cyan : charged ? '#ffb54b' : '#ff437b'
  c.save()
  c.translate(innerWidth / 2, innerHeight * aim)
  c.lineCap = 'round'
  c.beginPath()
  for (const angle of [0, Math.PI]) {
    c.moveTo(r * Math.cos(angle - 0.88), r * Math.sin(angle - 0.88))
    c.arc(0, 0, r, angle - 0.88, angle + 0.88)
  }
  if (ready) {
    for (const side of [-1, 1]) {
      c.moveTo((r + 11) * side, -6)
      c.lineTo((r + 6) * side, 0)
      c.lineTo((r + 11) * side, 6)
    }
  }
  c.strokeStyle = ink
  c.lineWidth = 6
  c.stroke()
  c.strokeStyle = tint
  c.lineWidth = ready ? 3.5 : 2
  c.stroke()
  // The dart tracks the projectile itself, including orphaned shots.
  c.save()
  c.rotate(angle)
  c.translate(0, -r - (ready ? 19 : 9))
  c.beginPath()
  c.moveTo(0, -10)
  c.lineTo(9, 5)
  c.lineTo(0, 2)
  c.lineTo(-9, 5)
  c.closePath()
  c.strokeStyle = ink
  c.lineWidth = 4
  c.stroke()
  c.fillStyle = tint
  c.fill()
  c.restore()
  if (ready && teach) {
    const key = touch ? 'BLINK' : 'SHIFT'
    if (Math.cos(angle) < -0.45) c.translate(0, -76)
    c.fillStyle = tint
    c.fillRect(-24, 29, 48, 18)
    c.font = 'italic 900 15px "Barlow Condensed"'
    c.fillStyle = ink
    c.fillText(key, 0, 43)
  }
  c.restore()
}

// Slanted manga panel using Arya's actual portrait. Crop tightly around
// her eye and let the print and the portrait travel at different speeds.
export function drawCutIn(c: CanvasRenderingContext2D, face: HTMLImageElement, progress: number) {
  const scale = Math.min(innerWidth / 940, innerHeight / 580, 1.65)
  const size = innerWidth < 520 ? Math.min(0.78, innerWidth / 510) : scale
  const slide = Math.max(0, 1 - progress * 8) ** 3
  const fade = Math.min(1, (1 - progress) * 4)
  c.save()
  c.translate(-size * (325 * slide + 42 * (1 - fade)), innerHeight * 0.31)
  c.scale(size, size)
  c.rotate(-0.088)
  c.globalAlpha = fade
  c.fillStyle = cyan
  c.fillRect(-12, -48, 351, 3)
  c.fillRect(-12, 44, 264, 6)
  c.beginPath()
  c.moveTo(-12, -43)
  c.lineTo(315, -43)
  c.lineTo(265, 43)
  c.lineTo(-12, 43)
  c.closePath()
  c.fillStyle = ink
  c.fill()
  c.save()
  c.clip()
  if (face.naturalWidth) {
    c.drawImage(face, -87 + 22 * progress, -230, 345, 345)
  }
  const shade = c.createLinearGradient(96, 0, 204, 0)
  shade.addColorStop(0, 'transparent')
  shade.addColorStop(1, ink)
  c.fillStyle = shade
  c.fillRect(96, -44, 217, 88)
  c.fillStyle = cyan
  for (let i = 0; i < 18; i++) {
    const y = (i * 37) % 86 - 43
    const x = (i * 94 + progress * 272) % 383 - 85
    if (Math.abs(y) > 23 || x > 115) c.fillRect(x, y, 22 + (i % 6) * 11, 1.5)
  }
  c.restore()
  c.translate(224 - 14 * progress, 0)
  c.lineJoin = 'round'
  c.lineWidth = 9
  c.strokeStyle = ink
  c.font = 'italic 900 65px "Barlow Condensed"'
  c.strokeText('BALAS!', 0, 8)
  c.fillStyle = cyan
  c.fillText('BALAS!', -2, 11)
  c.fillStyle = 'white'
  c.fillText('BALAS!', 0, 8)
  c.fillStyle = '#ceff2d'
  c.fillRect(-65, 17, 114, 23)
  c.font = 'italic 900 18px "Barlow Condensed"'
  c.fillStyle = ink
  c.fillText('BLINK  +1', -8, 35)
  c.restore()
}
