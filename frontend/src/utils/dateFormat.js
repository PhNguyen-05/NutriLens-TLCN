/**
 * Các hàm tiện ích chuẩn hóa và phân tích ngày theo định dạng dd/mm/yyyy.
 */

export function isValidIsoDate(iso) {
  if (!iso || typeof iso !== 'string') return false
  const match = iso.slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return false
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12 || day < 1 || day > 31) return false
  const maxDays = new Date(year, month, 0).getDate()
  return day <= maxDays
}

export function isoToDdMmYyyy(iso) {
  if (!iso || typeof iso !== 'string') return ''
  const parts = iso.slice(0, 10).split('-')
  if (parts.length !== 3) return ''
  const [y, m, d] = parts
  if (!y || !m || !d) return ''
  return `${d.padStart(2, '0')}/${m.padStart(2, '0')}/${y}`
}

export function parseDdMmYyyyToIso(
  input,
  { allowTwoDigitYear = false, minIso = '', maxIso = '' } = {}
) {
  if (!input || typeof input !== 'string') return ''
  const normalized = input.trim().replace(/-/g, '/')
  const parts = normalized.split('/')
  if (parts.length !== 3) return ''
  const [dRaw, mRaw, yRaw] = parts.map((p) => p.trim())
  if (!dRaw || !mRaw || !yRaw) return ''

  const day = Number.parseInt(dRaw, 10)
  const month = Number.parseInt(mRaw, 10)
  let year = Number.parseInt(yRaw, 10)

  if (Number.isNaN(day) || Number.isNaN(month) || Number.isNaN(year)) return ''

  if (allowTwoDigitYear && yRaw.length === 2) {
    const curYear = new Date().getFullYear()
    const curCentury = Math.floor(curYear / 100) * 100
    const cutoff = curYear % 100
    year = year <= cutoff ? curCentury + year : curCentury - 100 + year
  } else if (yRaw.length !== 4) {
    return ''
  }

  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1900) return ''
  const maxDays = new Date(year, month, 0).getDate()
  if (day > maxDays) return ''

  const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  if (minIso && iso < minIso) return ''
  if (maxIso && iso > maxIso) return ''
  return iso
}

export function formatDateInputMask(raw) {
  const cleaned = String(raw || '').replace(/-/g, '/').replace(/[^0-9/]/g, '')
  if (cleaned.includes('/')) {
    return cleaned.slice(0, 10)
  }
  const digits = cleaned.replace(/\D/g, '').slice(0, 8)
  if (digits.length > 4) {
    return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4, 8)}`
  }
  if (digits.length > 2) {
    return `${digits.slice(0, 2)}/${digits.slice(2)}`
  }
  return digits
}
