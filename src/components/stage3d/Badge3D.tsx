import { useEffect, useMemo } from 'react'
import * as THREE from 'three'

export interface Badge3DProps {
  text: string
  position: [number, number, number]
  bg?: string
  border?: string
  color?: string
  scale?: number
  fontSize?: number
  depthTest?: boolean
  renderOrder?: number
}

/**
 * Lightweight WebGL-native pill badge rendered as a Three.js Sprite + CanvasTexture.
 * Avoids DOM portals/createRoot so React 19 unmounts never hit removeChild errors.
 */
export function Badge3D({
  text,
  position,
  bg = '#3B2314',
  border = '#FFD38D',
  color = '#FFF8EA',
  scale = 0.44,
  fontSize = 28,
  depthTest = false,
  renderOrder = 10,
}: Badge3DProps) {
  const { texture, aspect } = useMemo(() => {
    if (typeof document === 'undefined') {
      return { texture: null as THREE.CanvasTexture | null, aspect: 1 }
    }
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      return { texture: null as THREE.CanvasTexture | null, aspect: 1 }
    }

    const font = `800 ${fontSize}px system-ui, -apple-system, "Segoe UI", sans-serif`
    ctx.font = font
    const metrics = ctx.measureText(text)
    const padX = Math.round(fontSize * 0.68)
    const padY = Math.round(fontSize * 0.36)
    const w = Math.max(Math.ceil(metrics.width) + padX * 2, fontSize + padX)
    const h = Math.ceil(fontSize * 1.15) + padY * 2

    canvas.width = w
    canvas.height = h

    // Re-apply font after canvas resize
    ctx.font = font
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    const r = Math.min(h / 2, 16)
    const bw = 3

    // Pill background
    ctx.beginPath()
    ctx.roundRect(bw / 2, bw / 2, w - bw, h - bw, r)
    ctx.fillStyle = bg
    ctx.fill()
    ctx.lineWidth = bw
    ctx.strokeStyle = border
    ctx.stroke()

    // Crisp label text
    ctx.fillStyle = color
    ctx.fillText(text, w / 2, h / 2 + 1)

    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.minFilter = THREE.LinearFilter
    tex.magFilter = THREE.LinearFilter
    tex.needsUpdate = true

    return { texture: tex, aspect: w / h }
  }, [text, bg, border, color, fontSize])

  useEffect(() => {
    return () => {
      texture?.dispose()
    }
  }, [texture])

  if (!texture) return null

  return (
    <sprite
      position={position}
      scale={[scale * aspect, scale, 1]}
      renderOrder={renderOrder}
    >
      <spriteMaterial
        map={texture}
        transparent
        depthTest={depthTest}
        depthWrite={false}
      />
    </sprite>
  )
}
