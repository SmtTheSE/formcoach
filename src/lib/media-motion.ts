/** Start a two-frame loop as soon as both images are ready; do not wait for a third. */
export function loopCanAnimate(loadedFrames: number, frameCount: number): boolean {
  return frameCount > 1 && loadedFrames >= Math.min(2, frameCount)
}

export function isPartialData(data: { meta?: { partial?: boolean } } | null | undefined): boolean {
  return Boolean(data?.meta?.partial)
}
