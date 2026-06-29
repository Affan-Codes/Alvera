import type { ReactNode } from "react"
import { Input } from "@/components/ui/input"

interface FilterBarProps {
  search?: {
    value: string
    onChange: (value: string) => void
    placeholder?: string
  }
  children?: ReactNode
}

export function FilterBar({ search, children }: FilterBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      {search ? (
        <Input
          value={search.value}
          onChange={(event) => search.onChange(event.target.value)}
          placeholder={search.placeholder ?? "Search"}
          className="max-w-xs"
        />
      ) : null}
      {children}
    </div>
  )
}
