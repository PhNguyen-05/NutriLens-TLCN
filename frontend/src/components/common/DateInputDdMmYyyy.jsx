import { useRef, useState } from 'react'
import {
  formatDateInputMask,
  isoToDdMmYyyy,
  isValidIsoDate,
  parseDdMmYyyyToIso,
} from '../../utils/dateFormat'

/**
 * Ô nhập ngày hiển thị chuẩn dd/mm/yyyy kèm nút lịch native.
 * Giá trị đầu vào/đầu ra luôn ở dạng ISO YYYY-MM-DD để đồng bộ với API & state.
 */
export default function DateInputDdMmYyyy({
  id,
  name,
  value = '',
  min = '',
  max = '',
  onChange,
  onValidityChange,
  allowEmpty = false,
  revertOnBlur = true,
  placeholder = 'dd/mm/yyyy',
  className = '',
  inputClassName = '',
  style,
  title = 'Chọn ngày (dd/mm/yyyy)',
  ariaLabel,
  disabled = false,
  pickerPosition = 'right',
}) {
  const [draft, setDraft] = useState(null)
  const pickerRef = useRef(null)

  const displayValue = draft !== null ? draft : isoToDdMmYyyy(value)

  function handleTextChange(e) {
    const masked = formatDateInputMask(e.target.value)
    setDraft(masked)

    if (!masked.trim()) {
      onValidityChange?.(true)
      if (allowEmpty) onChange?.('')
      return
    }

    const iso = parseDdMmYyyyToIso(masked, { minIso: min, maxIso: max })
    if (iso) {
      onValidityChange?.(true)
      onChange?.(iso)
    } else {
      onValidityChange?.(false)
    }
  }

  function handleBlur() {
    if (draft === null) return
    const trimmed = draft.trim()

    if (!trimmed) {
      if (allowEmpty) {
        onValidityChange?.(true)
        onChange?.('')
        setDraft(null)
      } else {
        onValidityChange?.(true)
        setDraft(null)
      }
      return
    }

    const iso = parseDdMmYyyyToIso(trimmed, { minIso: min, maxIso: max })
    if (iso) {
      onValidityChange?.(true)
      onChange?.(iso)
      setDraft(null)
    } else if (revertOnBlur) {
      onValidityChange?.(true)
      setDraft(null)
    } else {
      onValidityChange?.(false)
    }
  }

  function handlePickerChange(e) {
    const nextIso = e.target.value
    setDraft(null)
    onValidityChange?.(true)
    if (nextIso || allowEmpty) {
      onChange?.(nextIso)
    }
  }

  function openNativePicker() {
    if (disabled) return
    try {
      pickerRef.current?.showPicker?.()
    } catch {
      // Fallback: input type="date" phủ lên icon sẽ tự mở khi click trực tiếp
    }
  }

  return (
    <div
      className={`nl-date-input ${pickerPosition === 'left' ? 'nl-date-input--picker-left' : ''} ${className}`.trim()}
      style={style}
      title={title}
    >
      <input
        id={id}
        name={name}
        type="text"
        inputMode="numeric"
        maxLength={10}
        placeholder={placeholder}
        aria-label={ariaLabel || title}
        className={`nl-date-input__text ${inputClassName}`.trim()}
        value={displayValue}
        onChange={handleTextChange}
        onBlur={handleBlur}
        disabled={disabled}
      />
      <label
        className="nl-date-input__picker"
        title="Mở lịch chọn ngày"
        onClick={openNativePicker}
      >
        <i className="bi bi-calendar3" aria-hidden="true" />
        <input
          ref={pickerRef}
          type="date"
          tabIndex={-1}
          aria-hidden="true"
          value={isValidIsoDate(value) ? value.slice(0, 10) : ''}
          min={min || undefined}
          max={max || undefined}
          onChange={handlePickerChange}
          disabled={disabled}
        />
      </label>
    </div>
  )
}
