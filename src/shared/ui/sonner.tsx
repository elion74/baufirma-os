"use client"

import { useTheme } from "next-themes"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, CircleAlertIcon, Loader2Icon } from "lucide-react"

/** v2 Toasts – neutral und klein, Hairline + schwebender Schatten; Farbe nur im Status-Icon. */
const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme()

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      gap={8}
      icons={{
        success: <CircleCheckIcon className="size-4 text-success" strokeWidth={1.75} />,
        info: <InfoIcon className="size-4 text-muted-foreground" strokeWidth={1.75} />,
        warning: <TriangleAlertIcon className="size-4 text-warning" strokeWidth={1.75} />,
        error: <CircleAlertIcon className="size-4 text-danger" strokeWidth={1.75} />,
        loading: <Loader2Icon className="size-4 animate-spin text-muted-foreground" strokeWidth={1.75} />,
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "8px",
          "--width": "340px",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast:
            "cn-toast gap-2.5! px-3.5! py-3! text-[0.8125rem]! shadow-[0_1px_2px_rgba(0,0,0,.06),0_8px_24px_rgba(0,0,0,.08)]!",
          title: "font-medium!",
          description: "text-muted-foreground!",
          actionButton: "bg-primary! text-primary-foreground! rounded-md! font-medium!",
          cancelButton: "bg-muted! text-foreground! rounded-md!",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
