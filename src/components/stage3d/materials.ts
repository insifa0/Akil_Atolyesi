import { useMemo } from 'react'
import * as THREE from 'three'
import woodTextureUrl from '../../assets/textures/wood_texture.jpg'
import marbleIvoryUrl from '../../assets/textures/marble_ivory.jpg'
import marbleCoralUrl from '../../assets/textures/marble_coral.jpg'
import ceramicSpeckleUrl from '../../assets/textures/ceramic_speckle.jpg'
import feltTextureUrl from '../../assets/textures/felt_texture.jpg'
import stoneSlateUrl from '../../assets/textures/stone_slate.jpg'

/**
 * Merak Adasi handcrafted clay, painted oak, and lagoon ceramic color palette.
 */
export const PALETTE_3D = {
  honeyOak: '#DFAC72',
  darkOak: '#7C4B20',
  walnut: '#4E2D10',
  lagoonTeal: '#2D8A78',
  lagoonDeep: '#1A5247',
  ivory: '#FFF5DD',
  ivoryStroke: '#C8A568',
  coral: '#F26B5B',
  coralDeep: '#B83C2E',
  gold: '#FFB81C',
  amber: '#E69F00',
  jade: '#22C55E',
  sky: '#38BDF8',
  plum: '#CC79A7',
  creamStone: '#F7EFE1',
} as const

export interface TabletopTextureSet {
  wood: THREE.Texture
  ivory: THREE.Texture
  coral: THREE.Texture
  ceramic: THREE.Texture
  felt: THREE.Texture
  slate: THREE.Texture
}

let cachedTextures: TabletopTextureSet | null = null

function loadSharedTexture(
  loader: THREE.TextureLoader,
  url: string,
  repeatX: number,
  repeatY: number,
): THREE.Texture {
  const tex = loader.load(url)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(repeatX, repeatY)
  tex.anisotropy = 4
  return tex
}

/**
 * Returns a memoized set of shared PBR textures from src/assets/textures/.
 * Textures are cached module-wide so switching games does not reload assets.
 */
export function useTabletopTextures(): TabletopTextureSet {
  return useMemo(() => {
    if (cachedTextures) return cachedTextures
    const loader = new THREE.TextureLoader()
    cachedTextures = {
      wood: loadSharedTexture(loader, woodTextureUrl, 1.8, 1.8),
      ivory: loadSharedTexture(loader, marbleIvoryUrl, 1, 1),
      coral: loadSharedTexture(loader, marbleCoralUrl, 1, 1),
      ceramic: loadSharedTexture(loader, ceramicSpeckleUrl, 2, 2),
      felt: loadSharedTexture(loader, feltTextureUrl, 2, 2),
      slate: loadSharedTexture(loader, stoneSlateUrl, 2, 2),
    }
    return cachedTextures
  }, [])
}
