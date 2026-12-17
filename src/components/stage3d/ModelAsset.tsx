import { Component, Suspense, useEffect, useMemo } from 'react'
import type { ReactNode } from 'react'
import { useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'

interface ErrorBoundaryProps {
  fallback: ReactNode
  children: ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
}

class ModelErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback
    }
    return this.props.children
  }
}

interface LoadedGlbProps {
  url: string
  scale?: number | [number, number, number]
  position?: [number, number, number]
  rotation?: [number, number, number]
}

function LoadedGlb({ url, scale = 1, position, rotation }: LoadedGlbProps) {
  const gltf = useGLTF(url)
  const { invalidate } = useThree()

  const cloned = useMemo(() => {
    const copy = gltf.scene.clone(true)
    copy.traverse((obj) => {
      const mesh = obj as THREE.Mesh
      if (mesh.isMesh) {
        mesh.castShadow = true
        mesh.receiveShadow = true
      }
    })
    return copy
  }, [gltf.scene])

  useEffect(() => {
    invalidate()
  }, [cloned, invalidate])

  return <primitive object={cloned} scale={scale} position={position} rotation={rotation} />
}

/**
 * Preloads a list of .glb model URLs so scene transitions display models without delay.
 */
export function preloadModels(urls: readonly string[]): void {
  for (const url of urls) {
    useGLTF.preload(url)
  }
}

export interface ModelAssetProps {
  url?: string
  scale?: number | [number, number, number]
  position?: [number, number, number]
  rotation?: [number, number, number]
  fallback: ReactNode
}

/**
 * Loads a Draco-compressed .glb asset when `url` is supplied and reachable,
 * falling back seamlessly to procedural 3D geometry while loading or if missing.
 */
export function ModelAsset({ url, scale, position, rotation, fallback }: ModelAssetProps) {
  if (!url) {
    return <>{fallback}</>
  }

  return (
    <ModelErrorBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <LoadedGlb url={url} scale={scale} position={position} rotation={rotation} />
      </Suspense>
    </ModelErrorBoundary>
  )
}
