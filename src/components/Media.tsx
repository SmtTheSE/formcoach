import { useEffect, useRef, useState } from 'react'
import {
  hasShowcase,
  mediaFrames,
  mediaPoster,
  mediaVideoUrl,
  prefersReducedMotion,
  stillSrcSet,
} from '../lib/assets'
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
  const [inView, setInView] = useState(false)
  useEffect(() => {
    if (!active || !node) return
    const io = new IntersectionObserver(
      ([entry]) => setInView(Boolean(entry?.isIntersecting)),
      { rootMargin: '80px', threshold: 0.15 },
    )
    io.observe(node)
    return () => io.disconnect()
  }, [active, node])
  return { setNode, inView }
}

function ImageLoop({
  frames,
  alt,
  className,
  animate,
  sizes,
  width,
  height,
}: {
  frames: string[]
  alt: string
  className?: string
  animate: boolean
  sizes: string
  width: number
  height: number
}) {
  const { setNode, inView } = useInView(animate && frames.length > 1)
  const running = animate && frames.length > 1 && inView
  if (frames.length === 1 || !animate) {
    return (
      <img
        className={className}
        src={frames[0]}
        alt={alt}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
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
        <img
          key={src}
          src={src}
          alt={i === 0 ? alt : ''}
          aria-hidden={i > 0}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          width={width}
          height={height}
        />
      ))}
    </span>
  )
}

export function ExerciseMedia({
  exercise,
  character,
  className,
  playOnHover = true,
  forceStill,
  alt,
  sizes = '44px',
  detail = false,
}: Props) {
  const reduced = prefersReducedMotion()
  const videoUrl = mediaVideoUrl(exercise, character)
  const localVideo = Boolean(exercise.media?.local || exercise.animation)
  const canVideo = Boolean(videoUrl) && !reduced && !forceStill && (detail || localVideo)
  const { setNode, inView } = useInView(canVideo && !playOnHover)
  const [hover, setHover] = useState(false)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const poster = mediaPoster(exercise, character, detail)
  const frames = mediaFrames(exercise, character)
  const playing = canVideo && (playOnHover ? hover : inView)
  const label = alt ?? `${exercise.name.en} demonstration`

  useEffect(() => {
    const el = videoRef.current
    if (!el) return
    if (playing) {
      const run = el.play()
      if (run) void run.catch(() => undefined)
    } else {
      el.pause()
    }
  }, [playing])

  if (!hasShowcase(exercise) && !poster && frames.length === 0) {
    return (
      <span className={`media-placeholder ${className ?? ''}`} aria-hidden>
        <span>No showcase</span>
      </span>
    )
  }

  if (playing && videoUrl) {
    return (
      <video
        ref={(node) => {
          videoRef.current = node
          setNode(node)
        }}
        className={className}
        poster={poster ?? undefined}
        muted
        loop
        playsInline
        autoPlay
        preload="metadata"
        width={detail ? 960 : 256}
        height={detail ? 960 : 256}
        onMouseEnter={() => playOnHover && setHover(true)}
        onMouseLeave={() => setHover(false)}
        onFocus={() => playOnHover && setHover(true)}
        onBlur={() => setHover(false)}
        aria-label={label}
      >
        <source src={videoUrl} type="video/mp4" />
      </video>
    )
  }

  if (videoUrl && !poster && frames.length === 0) {
    return (
      <video
        className={className}
        src={videoUrl}
        muted
        playsInline
        preload="metadata"
        width={detail ? 960 : 256}
        height={detail ? 960 : 256}
        aria-label={label}
      />
    )
  }

  if (frames.length > 0) {
    return (
      <span
        onMouseEnter={() => playOnHover && canVideo && setHover(true)}
        onMouseLeave={() => setHover(false)}
        onFocus={() => playOnHover && canVideo && setHover(true)}
        onBlur={() => setHover(false)}
        style={{ display: 'contents' }}
      >
        <ImageLoop
          frames={frames}
          alt={label}
          className={className}
          animate={!reduced && !forceStill && exercise.media?.kind === 'image_loop'}
          sizes={sizes}
          width={detail ? 1024 : 256}
          height={detail ? 1024 : 256}
        />
      </span>
    )
  }

  return (
    <img
      ref={setNode}
      className={className}
      src={poster ?? undefined}
      srcSet={exercise.animation && !detail ? stillSrcSet(exercise, character) : undefined}
      sizes={sizes}
      alt={label}
      loading="lazy"
      decoding="async"
      width={detail ? 1024 : 256}
      height={detail ? 1024 : 256}
      onMouseEnter={() => playOnHover && canVideo && setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => playOnHover && canVideo && setHover(true)}
      onBlur={() => setHover(false)}
    />
  )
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
