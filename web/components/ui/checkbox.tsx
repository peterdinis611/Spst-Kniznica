"use client"

import { Checkbox as CheckboxPrimitive } from "@base-ui/react/checkbox"
import { cn } from "@/lib/utils"
import { CheckIcon } from "@/components/icons"

function Checkbox({ className, ...props }: CheckboxPrimitive.Root.Props) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        "peer inline-flex size-4 shrink-0 items-center justify-center rounded-[3px] border border-rule bg-paper text-accent-foreground outline-none",
        "data-checked:border-accent data-checked:bg-accent data-indeterminate:border-accent data-indeterminate:bg-accent",
        "focus-visible:border-sage focus-visible:ring-3 focus-visible:ring-ring/50",
        "disabled:cursor-not-allowed data-disabled:cursor-not-allowed",
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        data-slot="checkbox-indicator"
        className="flex items-center justify-center text-current data-indeterminate:hidden"
      >
        <CheckIcon className="size-3" />
      </CheckboxPrimitive.Indicator>
      <span
        aria-hidden
        data-slot="checkbox-dash"
        className="hidden h-0.5 w-2 rounded-full bg-current"
      />
    </CheckboxPrimitive.Root>
  )
}

export { Checkbox }
