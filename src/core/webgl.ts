let cachedWebGLSupport: boolean | null = null

/**
 * Safely checks whether the current browser environment supports WebGL.
 * Caches the result and immediately releases any temporary context.
 */
export function isWebGLAvailable(): boolean {
  if (cachedWebGLSupport !== null) return cachedWebGLSupport
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    cachedWebGLSupport = false
    return false
  }
  try {
    const canvas = document.createElement('canvas')
    const gl =
      canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) ??
      canvas.getContext('webgl', { failIfMajorPerformanceCaveat: false }) ??
      canvas.getContext('experimental-webgl')
    if (!gl) {
      cachedWebGLSupport = false
      return false
    }
    const loseCtx = (gl as WebGLRenderingContext).getExtension('WEBGL_lose_context')
    if (loseCtx) loseCtx.loseContext()
    cachedWebGLSupport = true
    return true
  } catch {
    cachedWebGLSupport = false
    return false
  }
}
