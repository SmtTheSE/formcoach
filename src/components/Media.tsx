import { useEffect, useRef, useState } from 'react'
import {
  isFull,
  prefersReducedMotion,
  stillSrc,
  stillSrcSet,
  thumbSrc,
  videoSrc,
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
  /** Use native 1024 still / full video. Default thumbs for compact cells. */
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
  const canAnimate = isFull(exercise) && exercise.animation && !reduced && !forceStill
  const { setNode, inView } = useInView(canAnimate && !playOnHover)
  const [hover, setHover] = useState(false)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const poster = detail ? stillSrc(exercise, character) : thumbSrc(exercise, character, 256)
  const playing = canAnimate && (playOnHover ? hover : inView)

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

  const label = alt ?? `${exercise.name.en} ${character} demonstration`

  if (!isFull(exercise)) {
    return (
      <span className={`media-placeholder ${className ?? ''}`} aria-hidden>
        <span>No preview</span>
      </span>
    )
  }

  if (playing) {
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
        <source src={videoSrc(exercise.id, character)} type="video/mp4" />
      </video>
    )
  }

  return (
    <img
      ref={setNode}
      className={className}
      src={poster ?? undefined}
      srcSet={detail ? undefined : stillSrcSet(exercise, character)}
      sizes={sizes}
      alt={label}
      loading="lazy"
      decoding="async"
      width={detail ? 1024 : 256}
      height={detail ? 1024 : 256}
      onMouseEnter={() => playOnHover && canAnimate && setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => playOnHover && canAnimate && setHover(true)}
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
  const reduced = prefersReducedMotion()
  const { setNode, inView } = useInView(Boolean(exercise.animation) && !reduced)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const poster = stillSrc(exercise, character)

  useEffect(() => {
    const el = videoRef.current
    if (!el) return
    if (inView) {
      const run = el.play()
      if (run) void run.catch(() => undefined)
    } else {
      el.pause()
    }
  }, [inView])

  if (!isFull(exercise)) return null

  if (reduced || !exercise.animation) {
    return (
      <img
        className={className}
        src={poster ?? undefined}
        alt={`${exercise.name.en} ${character} demonstration`}
        width={1024}
        height={1024}
      />
    )
  }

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
      width={960}
      height={960}
      aria-label={`${exercise.name.en} ${character} demonstration`}
    >
      <source src={videoSrc(exercise.id, character)} type="video/mp4" />
    </video>
  )
}
