import * as SliderPrimitive from '@radix-ui/react-slider'
import { cn } from '@/lib/utils'

type SliderProps = {
  value: number
  min: number
  max: number
  step?: number
  onValueChange: (value: number) => void
  label: string
  testId: string
}

export function Slider({
  value,
  min,
  max,
  step = 1,
  onValueChange,
  label,
  testId,
}: SliderProps) {
  return (
    <SliderPrimitive.Root
      className="relative flex h-6 w-full touch-none items-center"
      value={[value]}
      min={min}
      max={max}
      step={step}
      onValueChange={(next) => onValueChange(next[0] ?? min)}
      aria-label={label}
    >
      <SliderPrimitive.Track className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-line">
        <SliderPrimitive.Range className="absolute h-full bg-copper" />
      </SliderPrimitive.Track>
      <SliderPrimitive.Thumb
        data-testid={testId}
        aria-label={label}
        className={cn(
          'block h-4 w-4 rounded-full border border-copper bg-sand shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-copper/50',
        )}
      />
    </SliderPrimitive.Root>
  )
}
