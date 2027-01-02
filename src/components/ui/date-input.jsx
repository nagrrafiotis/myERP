import * as React from "react"
import { flushSync } from "react-dom"
import { CalendarIcon } from "lucide-react"
import { el } from "date-fns/locale"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { europeanToIso, isoToEuropean, toIsoDay } from "@/lib/dates"
import { cn } from "@/lib/utils"

const INVALID = "Γράψε την ημερομηνία ως ηη/μμ/εεεε"

// Takes the place of <input type="date">, which follows the browser's language and may show mm/dd/yyyy.
// Same contract: value and e.target.value are yyyy-MM-dd. Here the text is always dd/mm/yyyy.
const DateInput = React.forwardRef(({ value, onChange, onBlur, onKeyDown, className, disabled, style, ...props }, ref) => {
  const iso = (value || "").slice(0, 10)
  const [text, setText] = React.useState(isoToEuropean(iso))
  const [open, setOpen] = React.useState(false)
  const input = React.useRef(null)
  const wrapper = React.useRef(null)
  const emitted = React.useRef(iso)
  const latest = React.useRef()
  latest.current = { iso, onChange, onBlur, onKeyDown, open }
  React.useImperativeHandle(ref, () => input.current)

  React.useEffect(() => {
    if (iso !== emitted.current) setText(isoToEuropean(iso))
    emitted.current = iso
  }, [iso])

  React.useEffect(() => {
    input.current?.setCustomValidity(text && !europeanToIso(text) ? INVALID : "")
  }, [text])

  const emit = (next) => {
    if (next === latest.current.iso) return
    emitted.current = next
    latest.current.onChange?.({ target: { value: next, name: props.name, type: "date" } })
  }
  const type = (e) => {
    let next = e.target.value
    const atEnd = e.target.selectionStart === next.length
    if (atEnd && next.length > text.length && /^(\d{2}|\d{2}\/\d{2})$/.test(next)) next += "/"
    setText(next)
    const typed = europeanToIso(next, { shortYear: false })
    if (typed || !next) emit(typed)
  }
  // Accepts "2/1/27" once the typing is over. Text that is no date goes back to the saved one.
  const settle = () => {
    const typed = europeanToIso(text)
    setText(isoToEuropean(typed || (text ? latest.current.iso : "")))
    if (typed) emit(typed)
  }

  const selected = iso ? new Date(`${iso}T00:00:00`) : undefined
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <div
          ref={wrapper}
          style={style}
          onBlur={(e) => {
            // Still in the field while the calendar is open.
            if (!latest.current.open && !wrapper.current?.contains(e.relatedTarget)) latest.current.onBlur?.(e)
          }}
          className={cn(
            "flex h-9 w-full min-w-[7.5rem] items-center rounded-md border border-input bg-transparent pl-3 pr-1 text-base shadow-sm transition-colors focus-within:ring-1 focus-within:ring-ring md:text-sm",
            disabled && "cursor-not-allowed opacity-50",
            className
          )}>
          <input
            {...props}
            ref={input}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder="ηη/μμ/εεεε"
            disabled={disabled}
            value={text}
            onChange={type}
            onKeyDown={(e) => {
              if (e.key === "Enter") flushSync(settle)
              latest.current.onKeyDown?.(e)
            }}
            onBlur={() => flushSync(settle)}
            className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed" />
          <PopoverTrigger asChild>
            <button type="button" tabIndex={-1} disabled={disabled} aria-label="Άνοιγμα ημερολογίου" className="shrink-0 rounded p-1 text-gray-500 hover:text-gray-900">
              <CalendarIcon className="h-4 w-4" />
            </button>
          </PopoverTrigger>
        </div>
      </PopoverAnchor>
      <PopoverContent
        align="start"
        className="w-auto p-0"
        onClick={(e) => e.stopPropagation()}
        onCloseAutoFocus={(e) => { e.preventDefault(); input.current?.focus() }}>
        <Calendar
          mode="single"
          locale={el}
          selected={selected}
          defaultMonth={selected}
          onSelect={(day) => {
            if (day) {
              setText(isoToEuropean(toIsoDay(day)))
              emit(toIsoDay(day))
            }
            setOpen(false)
          }} />
      </PopoverContent>
    </Popover>
  )
})
DateInput.displayName = "DateInput"

export { DateInput }
