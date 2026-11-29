import { Play } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  hasShowcase,
  mediaFrames,
  mediaPoster,
  mediaVideoUrl,
  stillSrcSet,
} from '../lib/assets'
import { useAppContext } from '../lib/context'
import type { Character, Exercise } from '../lib/types'

type Props = {
  exercise: Exercise
  character: Character
  className?: string
  playOnHover?: boolean
  forceStill?: boolean
  alt?: string
  sizes?: string
  detail?: boolean
}

function useInView(active: boolean) {
  const [node, setNode] = useState<HTMLElement | null>(null)
  // Assume visible until the observer reports otherwise so iOS / virtualized
  // rows start animating immediately instead of waiting on a missed callback.
  const [inView, setInView] = useState(true)
  useEffect(() => {
    if (!active || !node) return
    const io = new IntersectionObserver(
      ([entry]) => setInView(Boolean(entry?.isIntersecting)),
      { root: null, rootMargin: '120px', threshold: 0.01 },
    )
    io.observe(node)
    return () => io.disconnect()
  }, [active, node])
  return { setNode, inView }
}

function bindVideoEl(el: HTMLVideoElement) {
  el.muted = true
  el.defaultMuted = true
  el.playsInline = true
  el.loop = true
  el.autoplay = true
  el.setAttribute('muted', '')
  el.setAttribute('autoplay', '')
  el.setAttribute('loop', '')
  el.setAttribute('playsinline', '')
  el.setAttribute('webkit-playsinline', 'true')
}

function SafeImg({
  src,
  alt,
  className,
  eager,
  priority,
  sizes,
  width,
  height,
  srcSet,
}: {
  src?: string | null
  alt: string
  className?: string
  eager?: boolean
  priority?: boolean
  sizes?: string
  width: number
  height: number
  srcSet?: string
}) {
  const [failed, setFailed] = useState(false)
  if (!src || failed) {
    return <span className={`media-placeholder ${className ?? ''}`} aria-hidden />
  }
  return (
    <img
      className={className}
      src={src}
      srcSet={srcSet}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : 'auto'}
      decoding="async"
      referrerPolicy="no-referrer"
      sizes={sizes}
      width={width}
      height={height}
      onError={() => setFailed(true)}
    />
  )
}

function ImageLoop({
  frames,
  alt,
  className,
  animate,
  sizes,
  width,
  height,
  eager,
  priority,
}: {
  frames: string[]
  alt: string
  className?: string
  animate: boolean
  sizes: string
  width: number
  height: number
  eager?: boolean
  priority?: boolean
}) {
  const { setNode, inView } = useInView(animate && frames.length > 1)
  const [loaded, setLoaded] = useState(() => !animate || frames.length < 2)

  useEffect(() => {
    if (!animate || frames.length < 2) return
    let cancelled = false
    const pending = frames.slice(0, 3).map(
      (src) =>
        new Promise<void>((resolve) => {
          const img = new Image()
          img.decoding = 'async'
          img.referrerPolicy = 'no-referrer'
          img.onload = () => resolve()
          img.onerror = () => resolve()
          img.src = src
        }),
    )
    void Promise.all(pending).then(() => {
      if (!cancelled) setLoaded(true)
    })
    return () => {
      cancelled = true
    }
  }, [animate, frames])

  const running = animate && frames.length > 1 && loaded && inView
  if (frames.length === 1 || !animate) {
    return (
      <SafeImg
        className={className}
        src={frames[0]}
        alt={alt}
        eager={eager}
        priority={priority}
        sizes={sizes}
        width={width}
        height={height}
      />
    )
  }
  return (
    <span
      ref={setNode}
      className={`media-loop ${running ? 'is-running' : ''} ${className ?? ''}`}
    >
      {frames.slice(0, 3).map((src, i) => (
        <SafeImg
          key={src}
          src={src}
          alt={i === 0 ? alt : ''}
          eager={eager || i < 2}
          priority={priority && i === 0}
          width={width}
          height={height}
        />
      ))}
    </span>
  )
}

function AutoVideo({
  url,
  poster,
  alt,
  className,
  width,
  height,
  motion,
  eager,
}: {
  url: string
  poster?: string | null
  alt: string
  className?: string
  width: number
  height: number
  motion: boolean
  eager?: boolean
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const { setNode, inView } = useInView(motion)
  const [blocked, setBlocked] = useState(false)

  useEffect(() => {
    const el = videoRef.current
    if (!el) return
    bindVideoEl(el)
    if (!motion || !inView) {
      el.pause()
      return
    }
    const run = el.play()
    if (run) {
      void run.then(() => setBlocked(false)).catch(() => setBlocked(true))
    }
  }, [url, motion, inView])

  function retry() {
    const el = videoRef.current
    if (!el) return
    bindVideoEl(el)
    void el.play().then(() => setBlocked(false)).catch(() => setBlocked(true))
  }

  return (
    <span ref={setNode} className={`media-video ${className ?? ''}`}>
      <video
        ref={videoRef}
        src={url}
        poster={poster ?? undefined}
        muted
        loop
        playsInline
        autoPlay
        preload={eager ? 'auto' : 'metadata'}
        width={width}
        height={height}
        aria-label={alt}
        onPlay={() => setBlocked(false)}
        onClick={retry}
      />
      {blocked && (
        <button type="button" className="media-play-badge" onClick={retry} aria-label={`Play ${alt}`}>
          <Play size={22} strokeWidth={1.75} fill="currentColor" />
        </button>
      )}
    </span>
  )
}

export function ExerciseMedia({
  exercise,
  character,
  className,
  forceStill,
  alt,
  sizes = '44px',
  detail = false,
}: Props) {
  const { motion: motionOn } = useAppContext()
  const motion = motionOn && !forceStill
  const videoUrl = mediaVideoUrl(exercise, character)
  const poster = mediaPoster(exercise, character, detail)
  const frames = mediaFrames(exercise, character)
  const label = alt ?? `${exercise.name.en} demonstration`
  const eager = detail
  const width = detail ? 1024 : 256
  const height = detail ? 1024 : 256
  const isStill = exercise.mediaKind === 'image' || (!videoUrl && (exercise.media?.kind === 'image' || (frames.length <= 1 && exercise.mediaKind !== 'video')))
  const showStillBadge = Boolean(isStill && hasShowcase(exercise) && !detail)
  const mediaClass = showStillBadge ? undefined : className

  if (!hasShowcase(exercise) && !poster && frames.length === 0 && !videoUrl) {
    return (
      <span className={`media-placeholder ${className ?? ''}`} aria-hidden>
        <span>No showcase</span>
      </span>
    )
  }

  let inner: ReactNode
  if (videoUrl) {
    inner = (
      <AutoVideo
        url={videoUrl}
        poster={poster}
        alt={label}
        className={mediaClass}
        width={detail ? 960 : 256}
        height={detail ? 960 : 256}
        motion={motion}
        eager={eager}
      />
    )
  } else if (frames.length > 0) {
    inner = (
      <ImageLoop
        frames={frames}
        alt={label}
        className={mediaClass}
        animate={motion && exercise.media?.kind === 'image_loop'}
        sizes={sizes}
        width={width}
        height={height}
        eager={eager}
        priority={eager}
      />
    )
  } else {
    inner = (
      <SafeImg
        className={mediaClass}
        src={poster}
        srcSet={exercise.animation && !detail ? stillSrcSet(exercise, character) : undefined}
        sizes={sizes}
        alt={label}
        eager={eager}
        priority={eager}
        width={width}
        height={height}
      />
    )
  }

  if (showStillBadge) {
    return (
      <span className={`media-still-wrap ${className ?? ''}`}>
        {inner}
        <span className="still-badge">Still</span>
      </span>
    )
  }
  return inner
}

export function LoopingClip({
  exercise,
  character,
  className,
}: {
  exercise: Exercise
  character: Character
  className?: string
}) {
  return (
    <ExerciseMedia
      exercise={exercise}
      character={character}
      className={className}
      playOnHover={false}
      detail
      sizes="100vw"
    />
  )
}
