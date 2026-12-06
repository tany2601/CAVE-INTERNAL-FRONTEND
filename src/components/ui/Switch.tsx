/**
 * An on / off switch. The knob sits in a flex track with equal padding on every side, so it is centred in both
 * directions in either position (no hand-measured offsets).
 */
export function Switch({
  checked,
  onChange,
  label,
  size = "md",
  disabled,
}: {
  checked: boolean
  onChange: (next: boolean) => void
  /** What the switch controls, for screen readers. */
  label: string
  size?: "sm" | "md"
  disabled?: boolean
}) {
  const track = size === "sm" ? "h-7 w-12" : "h-8 w-14"
  const knob = size === "sm" ? "h-[22px] w-[22px]" : "h-[26px] w-[26px]"
  // track width − knob − both paddings (3px each)
  const slide = size === "sm" ? "translate-x-5" : "translate-x-6"
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className={`inline-flex shrink-0 items-center rounded-full p-[3px] ring-1 ring-inset transition-colors disabled:opacity-50 ${track} ${
        checked ? "bg-[#3D6FA8] ring-[#3D6FA8]" : "bg-[var(--elevated)] ring-[var(--border)]"
      }`}
      onClick={() => onChange(!checked)}
    >
      <span className={`block rounded-full bg-white shadow-sm transition-transform duration-200 ${knob} ${checked ? slide : "translate-x-0"}`} />
    </button>
  )
}
