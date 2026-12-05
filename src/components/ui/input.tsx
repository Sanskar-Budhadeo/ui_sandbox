import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Field types where browser/password-manager autofill is genuinely useful
 * (sign-in, sign-up, checkout). Everything else — the clinical/registration
 * forms — opts out by default so Chrome stops dropping saved addresses,
 * names and phone numbers into unrelated boxes. Any field can still opt in
 * by passing an explicit autoComplete token (e.g. autoComplete="given-name").
 */
const AUTOFILL_FRIENDLY_TYPES = new Set(["password", "email"])

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, autoComplete, ...props }, ref) => {
    const resolvedAutoComplete =
      autoComplete ??
      (type && AUTOFILL_FRIENDLY_TYPES.has(type) ? undefined : "off")

    return (
      <input
        type={type}
        autoComplete={resolvedAutoComplete}
        data-form-type={resolvedAutoComplete === "off" ? "other" : undefined}
        className={cn(
          "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-base ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)

Input.displayName = "Input"

export { Input }
