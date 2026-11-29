import { useState } from 'react'
import { animSrc, prefersReducedMotion, stillSrc } from '../lib/assets'
import type { Character, Exercise } from '../lib/types'

type Props = {
  exercise: Exercise
  character: Character
  className?: string
  playOnHover?: boolean
  forceStill?: boolean
  alt?: string
}

export function ExerciseMedia({
  exercise,
  character,
  className,
  playOnHover = true,
  forceStill,
  alt,
}: Props) {
  const [hover, setHover] = useState(false)
  const still = stillSrc(exercise, character)
  const canAnimate = exercise.animation && !prefersReducedMotion() && !forceStill
  const src = hover && canAnimate ? animSrc(exercise.id, character) : still

  return (
    <img
      className={className}
      src={src}
      alt={alt ?? `${exercise.name.en} ${character} demonstration`}
      loading="lazy"
      decoding="async"
      width={512}
      height={512}
      onMouseEnter={() => {
        if (playOnHover && canAnimate) setHover(true)
      }}
      onMouseLeave={() => setHover(false)}
      onFocus={() => {
        if (playOnHover && canAnimate) setHover(true)
      }}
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
  const src = reduced || !exercise.animation
    ? stillSrc(exercise, character)
    : animSrc(exercise.id, character)
  return (
    <img
      className={className}
      src={src}
      alt={`${exercise.name.en} ${character} demonstration`}
      width={640}
      height={640}
    />
  )
}
