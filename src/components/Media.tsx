import { Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { demoSource, hasReferenceMedia, mediaFrames, mediaPoster, mediaVideoUrl } from '../lib/assets'
import { useAppContext } from '../lib/context'
import { loopCanAnimate } from '../lib/media-motion'
import type { Character, Exercise } from '../lib/types'
import { ImageOff } from 'lucide-react'
import { MuscleMap } from './MuscleMap'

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

/** Licensed realistic photo / render / clip for this row, if any. */
function RealMedia({ exercise, className, animate, detail, priority }: {
  exercise: Exercise
  className?: string
  animate: boolean
  detail: boolean
  priority?: boolean
}) {
  const media = exercise.media!
  const videoUrl = mediaVideoUrl(exercise)
  const poster = mediaPoster(exercise)
  const frames = mediaFrames(exercise)
  const label = `${exercise.name.en} demonstration`
  const size = detail ? 1024 : 384
  return (
    <span className={`real-media ${className ?? ''}`}>
      {videoUrl ? (
        <AutoVideo url={videoUrl} poster={poster} alt={label} width={size} height={size} motion={animate} eager={detail || priority} priority={priority} />
      ) : (
        <ImageLoop
          frames={frames}
          alt={label}
          animate={animate && media.kind === 'image_loop'}
          sizes={detail ? '100vw' : '(max-width: 600px) 50vw, 240px'}
          width={size}
          height={size}
          eager={detail || priority}
          priority={priority}
        />
      )}
    </span>
  )
}

/**
 * When there is no studio render: a dark studio card with the exercise's own
 * muscles highlighted on an anatomical front/back map (or a placeholder).
 */
function MuscleCard({ exercise, className, detail, label }: { exercise: Exercise; className?: string; detail: boolean; label?: string }) {
  const primary = exercise.primaryMuscles ?? []
  const secondary = exercise.secondaryMuscles ?? []
  const name = label ?? `${exercise.name.en}: muscles worked`
  if (!primary.length) {
    return (
      <span className={`muscle-card is-empty ${className ?? ''}`} role="img" aria-label={`${exercise.name.en}: no demonstration yet`}>
        <ImageOff size={detail ? 40 : 22} strokeWidth={1.5} aria-hidden />
        {!className?.includes('table-thumb') && <span className="muscle-card-note">No demonstration yet</span>}
      </span>
    )
  }
  return (
    <span className={`muscle-card ${detail ? 'is-detail' : ''} ${className ?? ''}`}>
      <MuscleMap primary={primary} secondary={secondary} label={name} className="muscle-card-map" />
      {!className?.includes('table-thumb') && <span className="muscle-card-note">Muscles worked</span>}
    </span>
  )
}

/**
 * Primary visual, best first: realistic CC0 studio render, then a real exercise
 * video (self-hosted, credited), then a labelled similar or same-muscles demo,
 * then a studio-style muscle map.
 */
export function ExerciseMedia({ exercise, className, forceStill, alt, detail = false, priority }: Props) {
  const { motion } = useAppContext()
  const thumb = Boolean(className?.includes('table-thumb'))
  const animate = motion && !forceStill && !thumb
  const src = demoSource(exercise)
  if (src) {
    const media = <RealMedia exercise={src.exercise} className={src.similarTo ? undefined : className} animate={animate} detail={detail} priority={priority} />
    if (!src.similarTo) return media
    return (
      <span className={`similar-demo ${className ?? ''}`}>
        {media}
        {!thumb && (
          <span className="similar-badge">
            {src.sameMuscles ? 'Same muscles' : 'Similar'}: {src.similarTo}
          </span>
        )}
      </span>
    )
  }
  return <MuscleCard exercise={exercise} className={className} detail={detail} label={alt} />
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
  return <ExerciseMedia exercise={exercise} character={character} className={className} detail priority />
}

/** Credit line for the primary media (required for CC BY / CC BY-SA items). */
export function MediaCredit({ exercise }: { exercise: Exercise }) {
  const src = demoSource(exercise)
  if (!src) {
    return <>No demonstration yet. The map shows the muscles this exercise works (strong red: primary).</>
  }
  const media = src.exercise.media!
  const lead = src.similarTo ? (
    src.sameMuscles ? (
      <strong>No demo for this exercise yet. Showing {src.similarTo}, which trains the same muscles. </strong>
    ) : (
      <strong>No demo for this exact exercise. Showing the similar {src.similarTo}. </strong>
    )
  ) : null
  return (
    <>
      {lead}
      {media.credit}{' '}
      <a href={media.licenseUrl} target="_blank" rel="noreferrer">
        {media.license}
      </a>
    </>
  )
}

/** Optional credited reference photo or clip (wger, CC BY / CC BY-SA), collapsed by default. */
export function ReferenceMedia({ exercise }: { exercise: Exercise }) {
  const { motion } = useAppContext()
  // Third-party servers are contacted only after the viewer opens the panel.
  const [opened, setOpened] = useState(false)
  if (!hasReferenceMedia(exercise)) return null
  const media = exercise.media!
  return (
    <details className="reference-media" onToggle={(e) => setOpened((e.currentTarget as HTMLDetailsElement).open)}>
      <summary>Reference {media.kind === 'video' ? 'clip' : 'photos'}</summary>
      <div className="reference-frame">
        {opened && <RealMedia exercise={exercise} animate={motion} detail />}
      </div>
      <div className="reference-credit">
        {media.credit}{' '}
        <a href={media.licenseUrl} target="_blank" rel="noreferrer">
          {media.license}
        </a>
      </div>
    </details>
  )
}
