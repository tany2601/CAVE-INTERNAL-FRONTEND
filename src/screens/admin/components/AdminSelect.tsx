import { Select } from "../../../components/ui"

export function AdminSelect({
  value,
  onChange,
  options,
  full,
  leading,
  placeholder,
  className = "",
}: {
  value: string
  onChange: (value: string) => void
  options: string[]
  full?: boolean
  leading?: React.ReactNode
  /** Shown while no option is chosen (value is ""). */
  placeholder?: string
  className?: string
}) {
  return (
    <Select
      value={value}
      onChange={onChange}
      options={options}
      leading={leading}
      placeholder={placeholder}
      className={`admin-select ${full ? "w-full" : "w-full sm:w-52"} ${className}`}
    />
  )
}
