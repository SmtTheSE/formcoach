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
import { loopCanAnimate } from '../lib/media-motion'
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
  priority?: boolean
}

function useInView(active: boolean, assumeVisible: boolean) {
  const [node, setNode] = useState<HTMLElement | null>(null)
  const [inView, setInView] = useState(assumeVisible)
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
  onReady,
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
  onReady?: () => void
}) {
  const [failed, setFailed] = useState(false)
  const [loaded, setLoaded] = useState(false)
  if (!src || failed) {
    return <span className={`media-placeholder ${className ?? ''}`} aria-hidden />
  }
  return (
    <img
      className={`${className ?? ''}${loaded ? '' : ' is-loading'}`}
      src={src}
      srcSet={srcSet}
      alt={alt}
      loading={eager || priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : 'auto'}
      decoding="async"
      referrerPolicy="no-referrer"
      sizes={sizes}
      width={width}
      height={height}
      onLoad={() => {
        setLoaded(true)
        onReady?.()
      }}
      onError={() => {
        setFailed(true)
        onReady?.()
      }}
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
  const { setNode, inView } = useInView(animate && frames.length > 1, Boolean(priority || eager))
  const [loadedCount, setLoadedCount] = useState(() => (!animate || frames.length < 2 ? frames.length : 0))

  useEffect(() => {
    if (!animate || frames.length < 2) return
    let cancelled = false
    let count = 0
    const marks = frames.slice(0, 3).map(
      (src) =>
        new Promise<void>((resolve) => {
          const img = new Image()
          img.decoding = 'async'
          img.referrerPolicy = 'no-referrer'
          img.onload = () => resolve()
          img.onerror = () => resolve()
          img.src = src
        }).then(() => {
          if (cancelled) return
          count += 1
          setLoadedCount(count)
        }),
    )
    void Promise.all(marks)
    return () => {
      cancelled = true
    }
  }, [animate, frames])

  const running = animate && loopCanAnimate(loadedCount, frames.length) && inView
  const pending = animate && inView && !running
  if (frames.length === 1 || !animate) {
    return (
      <SafeImg
        className={`${className ?? ''}${pending ? ' is-pending-motion' : ''}`}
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
      className={`media-loop ${running ? 'is-running' : ''} ${pending ? 'is-pending' : ''} ${className ?? ''}`}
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
  priority,
}: {
  url: string
  poster?: string | null
  alt: string
  className?: string
  width: number
  height: number
  motion: boolean
  eager?: boolean
  priority?: boolean
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const { setNode, inView } = useInView(motion, Boolean(priority || eager))
  const [blocked, setBlocked] = useState(false)
  const [playing, setPlaying] = useState(false)
  const active = inView || Boolean(priority || eager)

  function tryPlay(el: HTMLVideoElement) {
    // Safari will not resume autoplay after pause unless the element is muted + playsInline.
    bindVideoEl(el)
    el.muted = true
    el.defaultMuted = true
    el.playsInline = true
    const run = el.play()
    if (run) {
      void run.then(() => {
        setBlocked(false)
        setPlaying(true)
      }).catch(() => {
        setBlocked(true)
        setPlaying(false)
      })
    }
  }

  useEffect(() => {
    const el = videoRef.current
    if (!el) return
    bindVideoEl(el)
    if (!motion || !active) {
      el.pause()
      try {
        if (el.readyState >= 1) el.currentTime = 0
      } catch {
        // Some engines reject a seek on a newly attached element.
      }
      setPlaying(false)
      return
    }
    if (el.readyState >= 2) tryPlay(el)
  }, [url, motion, active])

  function retry() {
    const el = videoRef.current
    if (!el) return
    tryPlay(el)
  }

  const waiting = motion && active && !playing

  return (
    <span ref={setNode} className={`media-video ${waiting ? 'is-waiting' : ''} ${className ?? ''}`}>
      <video
        ref={videoRef}
        src={active ? url : undefined}
        poster={poster ?? undefined}
        muted
        loop
        playsInline
        autoPlay
        preload={priority || eager ? 'metadata' : active ? 'metadata' : 'none'}
        width={width}
        height={height}
        aria-label={alt}
        onLoadedData={(e) => {
          if (motion && active) tryPlay(e.currentTarget)
        }}
        onCanPlay={(e) => {
          if (motion && active) tryPlay(e.currentTarget)
        }}
        onPlaying={() => {
          setBlocked(false)
          setPlaying(true)
        }}
        onPause={(e) => {
          if (e.currentTarget.ended) return
          setPlaying(false)
        }}
        onClick={retry}
      />
      {!motion && poster ? (
        <img className="media-still-poster" src={poster} alt="" aria-hidden />
      ) : null}
      {waiting && <span className="media-shimmer" aria-hidden />}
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
  priority = false,
}: Props) {
  const { motion: motionOn } = useAppContext()
  const motion = motionOn && !forceStill
  const videoUrl = mediaVideoUrl(exercise, character)
  const poster = mediaPoster(exercise, character, detail)
  const frames = mediaFrames(exercise, character)
  const label = alt ?? `${exercise.name.en} demonstration`
  const eager = detail || priority
  const width = detail ? 1024 : 256
  const height = detail ? 1024 : 256
  const isStill = exercise.mediaKind === 'image' || (!videoUrl && (exercise.media?.kind === 'image' || (frames.length <= 1 && exercise.mediaKind !== 'video')))
  const showStillBadge = Boolean(isStill && hasShowcase(exercise) && !detail)
  const mediaClass = showStillBadge ? undefined : className

  if (!hasShowcase(exercise) && !poster && frames.length === 0 && !videoUrl) {
    const compact = Boolean(className?.includes('table-thumb'))
    return (
      <span className={`media-placeholder ${className ?? ''}`} aria-hidden title="No showcase">
        {compact ? null : <span>No showcase</span>}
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
        priority={priority}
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
        priority={priority}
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
        priority={priority}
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
      priority
      sizes="100vw"
    />
  )
}
