import * as React from "react"
import { cn } from "cn"
import { inputBase } from "@/shared/ui/input"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(inputBase, "flex field-sizing-content min-h-20 px-3 py-2 leading-relaxed", className)}
      {...props}
    />
  )
}

export { Textarea }
