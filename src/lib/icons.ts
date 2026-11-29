import {
  Activity,
  Armchair,
  ArrowUpToLine,
  BicepsFlexed,
  Box,
  Cable,
  Circle,
  CircleDashed,
  CircleDot,
  Columns3,
  Dumbbell,
  Footprints,
  Heart,
  HeartPulse,
  Infinity as InfinityIcon,
  MoveUp,
  PersonStanding,
  StretchHorizontal,
  Weight,
  type LucideIcon,
} from 'lucide-react'

export const EQUIPMENT_ICON: Record<string, LucideIcon> = {
  bodyweight: PersonStanding,
  dumbbell: Dumbbell,
  barbell: Weight,
  ez_bar: Weight,
  kettlebell: CircleDot,
  cable: Cable,
  loop_band: InfinityIcon,
  resistance_band: InfinityIcon,
  flat_bench: Armchair,
  incline_bench: Armchair,
  decline_bench: Armchair,
  smith_machine: Columns3,
  pull_up_bar: ArrowUpToLine,
  ab_wheel: Circle,
  bosu_ball: Circle,
  rings: CircleDashed,
  rower: Activity,
  hack_squat: Columns3,
  plyo_box: Box,
  plates: Circle,
  chest_fly_machine: StretchHorizontal,
  machine: Columns3,
  medicine_ball: Circle,
  swiss_ball: Circle,
  foam_roller: Box,
  other: Dumbbell,
}

export const BODY_ICON: Record<string, LucideIcon> = {
  chest: Heart,
  back: StretchHorizontal,
  shoulders: MoveUp,
  upper_arms: BicepsFlexed,
  lower_arms: BicepsFlexed,
  upper_legs: Footprints,
  lower_legs: Footprints,
  core: CircleDot,
  full_body: PersonStanding,
  cardio: HeartPulse,
  waist: CircleDot,
}

export function equipmentIcon(id: string | undefined): LucideIcon {
  if (!id) return Dumbbell
  return EQUIPMENT_ICON[id] ?? Dumbbell
}

export function bodyIcon(id: string | undefined): LucideIcon {
  if (!id) return PersonStanding
  return BODY_ICON[id] ?? PersonStanding
}
