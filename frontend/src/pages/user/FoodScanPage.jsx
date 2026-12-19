/**
 * FoodScanPage.jsx
 * UC13 — Nhận diện món ăn qua ảnh và thêm vào nhật ký bữa ăn.
 */

import UserHeader from '../../components/common/UserHeader'
import { useState, useRef, useCallback, useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import axiosInstance from '../../api/axiosInstance'
import { useAuth } from '../../hooks/useAuth'
import UserFooter from '../../components/common/UserFooter'
import DeleteConfirmDialog from '../../components/common/DeleteConfirmDialog'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function todayString() {
  return new Date().toLocaleDateString('sv-SE') // 'YYYY-MM-DD' theo locale Sweden
}

function roundN(v, n = 1) {
  return v == null ? 0 : Math.round(Number(v) * 10 ** n) / 10 ** n
}

const MEAL_LABELS = {
  breakfast: 'Bữa sáng',
  lunch:     'Bữa trưa',
  dinner:    'Bữa tối',
  snack:     'Ăn vặt',
}
const MEAL_START_HOURS = { breakfast: 5, lunch: 11, dinner: 17 }

function isFutureMeal(date, mealType, now = new Date()) {
  const startHour = MEAL_START_HOURS[mealType]
  return date === now.toLocaleDateString('sv-SE') && startHour != null && now.getHours() < startHour
}

const FOOD_FEEDBACK_REASONS = {
  reopen: 'Đề nghị mở lại món ăn',
  nutrition: 'Thông tin dinh dưỡng chưa chính xác',
  name_image: 'Tên món ăn hoặc hình ảnh chưa chính xác',
  other: 'Khác',
}

const EMPTY_FOOD_REQUEST_FORM = {
  name: '',
  imageUrl: '',
  caloriesPer100g: '',
  proteinPer100g: '',
  carbPer100g: '',
  fatPer100g: '',
  note: '',
}

function isPreviewableImageUrl(value) {
  return /^https?:\/\//i.test(String(value || '').trim())
}

function resolveMediaUrl(value) {
  const url = String(value || '').trim()
  if (!url) return null
  if (/^(https?:|data:|blob:)/i.test(url)) return url
  const apiOrigin = String(axiosInstance.defaults.baseURL || '').replace(/\/api\/?$/, '')
  if (!apiOrigin) return url
  return url.startsWith('/') ? `${apiOrigin}${url}` : `${apiOrigin}/${url}`
}

const MAX_SCAN_IMAGE_BYTES = 5 * 1024 * 1024

async function decodeFoodImage(file) {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file)
    return { image: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() }
  }

  const url = URL.createObjectURL(file)
  try {
    const image = await new Promise((resolve, reject) => {
      const element = new Image()
      element.onload = () => resolve(element)
      element.onerror = () => reject(new Error('Không thể đọc ảnh này. Hãy chọn ảnh JPG hoặc PNG.'))
      element.src = url
    })
    return { image, width: image.naturalWidth, height: image.naturalHeight, release: () => URL.revokeObjectURL(url) }
  } catch (error) {
    URL.revokeObjectURL(url)
    throw error
  }
}

async function prepareScanImage(file) {
  if (!file || (!file.type.startsWith('image/') && !/\.(jpe?g|png|webp|avif|heic)$/i.test(file.name))) {
    throw new Error('Vui lòng chọn một tệp hình ảnh.')
  }

  const supportedType = ['image/jpeg', 'image/png'].includes(file.type)
  if (supportedType && file.size <= MAX_SCAN_IMAGE_BYTES) return file

  const decoded = await decodeFoodImage(file)
  try {
    const maxDimension = 1800
    let scale = Math.min(1, maxDimension / Math.max(decoded.width, decoded.height))
    const qualities = [0.9, 0.84, 0.78, 0.7, 0.64]

    for (const quality of qualities) {
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(decoded.width * scale))
      canvas.height = Math.max(1, Math.round(decoded.height * scale))
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Trình duyệt không thể xử lý ảnh này.')
      context.fillStyle = '#ffffff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(decoded.image, 0, 0, canvas.width, canvas.height)

      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
      if (blob && blob.size <= MAX_SCAN_IMAGE_BYTES) {
        return new File([blob], `nutrilens-${Date.now()}.jpg`, { type: 'image/jpeg', lastModified: Date.now() })
      }
      scale *= 0.82
    }

    throw new Error('Ảnh quá lớn để xử lý. Hãy chọn ảnh có dung lượng thấp hơn.')
  } finally {
    decoded.release()
  }
}

function readImagePreview(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('Không thể mở ảnh đã chọn.'))
    reader.readAsDataURL(file)
  })
}

function formatRequestDate(value) {
  if (!value) return 'Vừa gửi'
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

function splitRequestDate(value) {
  if (!value) return { date: 'Vừa gửi', time: '' }
  const date = new Date(value)
  return {
    date: new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(date),
    time: new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' }).format(date),
  }
}

function formatRequestNutrition(request) {
  const items = [
    ['Calories', request.caloriesPer100g, 'kcal'],
    ['Protein', request.proteinPer100g, 'g'],
    ['Carb', request.carbPer100g, 'g'],
    ['Fat', request.fatPer100g, 'g'],
  ].filter(([, value]) => value != null && value !== '')

  return items.length
    ? items.map(([label, value, unit]) => `${label} ${roundN(value, 1)}${unit}`).join(' · ')
    : 'Chưa cung cấp dinh dưỡng'
}

function requestStatusClass(status) {
  if (status === 'Đã duyệt') return 'approved'
  if (status === 'Từ chối') return 'rejected'
  return 'pending'
}

function FoodRequestImage({ request, className }) {
  const imageSrc = resolveMediaUrl(request?.imageUrl)
  const [failedSrc, setFailedSrc] = useState(null)
  return (
    <span className={className}>
      {imageSrc && failedSrc !== imageSrc
        ? <img src={imageSrc} alt={request.name} onError={() => setFailedSrc(imageSrc)} />
        : <i className="bi bi-image" />}
    </span>
  )
}

function FoodRequestDetailModal({ request, onClose }) {
  if (!request) return null

  const submittedAt = splitRequestDate(request.createdAt)
  const reviewedAt = splitRequestDate(request.reviewedAt)
  const imageSrc = resolveMediaUrl(request.imageUrl)
  const isReopenRequest = request.requestType === 'reopen'
  const adminNote = request.rejectReason || (request.status === 'Đã duyệt'
    ? (isReopenRequest ? 'Admin đã chủ động kích hoạt lại món ăn.' : 'Món ăn đã được bổ sung vào danh mục.')
    : 'Chưa có phản hồi')

  return (
    <div className="fs-request-detail-overlay" role="presentation" onMouseDown={onClose}>
      <article
        className="fs-request-detail-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="food-request-detail-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="fs-request-detail-header">
          <div>
            <span>{isReopenRequest ? 'Đề nghị mở lại món ăn' : 'Yêu cầu đã gửi'}</span>
            <h2 id="food-request-detail-title">{request.name}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Đóng chi tiết yêu cầu">
            <i className="bi bi-x-lg" />
          </button>
        </header>

        <div className={`fs-request-detail-photo ${imageSrc ? 'has-image' : ''}`}>
          {imageSrc ? <img src={imageSrc} alt={`Ảnh minh họa ${request.name}`} /> : <><i className="bi bi-image" /><span>Yêu cầu này chưa có ảnh minh họa.</span></>}
        </div>

        <section className="fs-request-detail-summary">
          <div>
            <small>Ngày gửi</small>
            <strong>{submittedAt.date}</strong>
            {submittedAt.time && <span>{submittedAt.time}</span>}
          </div>
          <div>
            <small>Trạng thái</small>
            <em className={`fs-request-status-pill ${requestStatusClass(request.status)}`}>{request.status}</em>
          </div>
          <div>
            <small>Cập nhật</small>
            <strong>{request.reviewedAt ? reviewedAt.date : 'Chưa duyệt'}</strong>
            {request.reviewedAt && reviewedAt.time && <span>{reviewedAt.time}</span>}
          </div>
        </section>

        <dl className="fs-request-detail-list">
          {isReopenRequest && <div><dt>Lý do phản hồi</dt><dd>{FOOD_FEEDBACK_REASONS[request.feedbackReason] || 'Khác'}</dd></div>}
          <div><dt>{isReopenRequest ? 'Thông tin dinh dưỡng' : 'Dinh dưỡng/100g'}</dt><dd>{isReopenRequest ? 'Không áp dụng cho đề nghị mở lại món.' : formatRequestNutrition(request)}</dd></div>
          <div><dt>Ghi chú của bạn</dt><dd>{request.note || 'Không có ghi chú'}</dd></div>
          <div><dt>Phản hồi Admin</dt><dd>{adminNote}</dd></div>
        </dl>
      </article>
    </div>
  )
}

function FoodReopenRequestModal({ food, submitting, error, onClose, onSubmit }) {
  const [note, setNote] = useState('')

  return (
    <div className="fs-reopen-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !submitting) onClose() }}>
      <form className="fs-reopen-dialog" role="dialog" aria-modal="true" aria-labelledby="fs-reopen-title" onSubmit={(event) => { event.preventDefault(); onSubmit({ food, note }) }}>
        <header className="fs-reopen-header">
          <span><i className="bi bi-chat-square-text-fill" /></span>
          <div><h2 id="fs-reopen-title">Đề nghị mở lại món ăn</h2><p>Gửi đề nghị để Admin xem xét kích hoạt lại món ăn trong danh mục NutriLens.</p></div>
          <button type="button" onClick={onClose} disabled={submitting} aria-label="Đóng"><i className="bi bi-x-lg" /></button>
        </header>
        <div className="fs-reopen-food">
          {food.requestPreview ? <img src={food.requestPreview} alt={food.name} /> : <span><i className="bi bi-cup-hot" /></span>}
          <div><strong>{food.name}</strong><small>Món ăn đã tồn tại trong hệ thống</small></div>
          <em><i className="bi bi-eye-slash-fill" /> Đang bị ẩn</em>
        </div>
        <label className="fs-reopen-note"><span>Lời nhắn cho Admin <small>(tùy chọn)</small></span><textarea value={note} maxLength={500} onChange={(event) => setNote(event.target.value)} placeholder="Bạn có thể chia sẻ thêm lý do muốn sử dụng món ăn này..." /><small>{note.length}/500</small></label>
        {error && <div className="fs-alert error" role="alert"><i className="bi bi-exclamation-triangle-fill" />{error}</div>}
        <p className="fs-reopen-disclaimer">Món ăn vẫn giữ trạng thái ẩn cho đến khi Admin xem xét và chủ động kích hoạt lại.</p>
        <footer><button type="button" className="fs-button secondary" onClick={onClose} disabled={submitting}>Hủy</button><button type="submit" className="fs-button primary" disabled={submitting}><i className={`bi ${submitting ? 'bi-hourglass-split' : 'bi-send-fill'}`} />{submitting ? 'Đang gửi...' : 'Gửi đề nghị'}</button></footer>
      </form>
    </div>
  )
}

// ─── Sub-components ───────────────────────────────────────────────────────────

const FOOD_NATURAL_UNITS = {
  // Món nước / tô
  pho: 'tô',
  'bun-bo-hue': 'tô',
  'bun-rieu': 'tô',
  'bun-mam': 'tô',
  'bun-thit-nuong': 'tô',
  'banh-canh': 'tô',
  'hu-tieu': 'tô',
  'mi-quang': 'tô',
  'cao-lau': 'tô',
  'chao-long': 'tô',
  'hoanh-thanh-nuoc': 'tô',
  'bo-kho': 'tô',
  'ca-ri': 'tô',
  'canh-chua': 'tô',
  'canh-kho-qua': 'tô',
  'canh-khoai-mo': 'tô',
  'pha-lau': 'chén',
  'tau-hu': 'chén',
  'banh-duc': 'chén',

  // Bánh mì / xôi
  'banh-mi': 'ổ',
  'banh-mi-thap-cam': 'ổ',
  'banh-mi-chao': 'phần',
  'xoi-xeo': 'gói',

  // Món dĩa / phần / mẹt
  'com-tam': 'đĩa',
  'bot-chien': 'dĩa',
  'bun-dau-mam-tom': 'mẹt',
  'banh-cuon': 'dĩa',
  'banh-uot': 'dĩa',
  'banh-hoi': 'dĩa',
  'banh-beo': 'dĩa',
  'banh-bot-loc': 'dĩa',
  'banh-khot': 'dĩa',
  'banh-can': 'dĩa',
  'ha-cao': 'dĩa',
  'goi-ga': 'dĩa',
  'bo-la-lot': 'phần',
  'ga-nuong': 'phần',
  'thit-kho-trung': 'phần',
  'ca-kho-to': 'tộ',

  // Món cuốn / cái / trái
  'goi-cuon': 'cuốn',
  'banh-xeo': 'cái',
  'banh-trang-nuong': 'cái',
  'banh-chung': 'cái',
  'banh-tet': 'đòn',
  'banh-gio': 'cái',
  'banh-u': 'cái',
  'banh-pia': 'cái',
  'nem-chua': 'cái',
  'bap-nuong': 'trái',
  'banh-trang-tron': 'phần',
}

function getNaturalServingUnit(slug, name) {
  if (slug && FOOD_NATURAL_UNITS[slug]) {
    return FOOD_NATURAL_UNITS[slug]
  }
  const lowerName = (name || '').toLowerCase()
  if (
    lowerName.includes('phở') ||
    lowerName.includes('bún') ||
    lowerName.includes('hủ tiếu') ||
    lowerName.includes('mì') ||
    lowerName.includes('cháo') ||
    lowerName.includes('canh')
  ) {
    return 'tô'
  }
  if (lowerName.includes('bánh mì')) return 'ổ'
  if (lowerName.includes('cơm')) return 'dĩa'
  if (lowerName.includes('gỏi cuốn') || lowerName.includes('chả giò') || lowerName.includes('nem')) return 'cuốn'
  if (lowerName.includes('xôi')) return 'gói'
  if (lowerName.includes('trà') || lowerName.includes('cà phê') || lowerName.includes('nước')) return 'ly'
  return 'khẩu phần'
}

/**
 * Trọng lượng thực tế tiêu chuẩn của một phần ăn ngoài đời thực (gram)
 * Căn cứ theo Viện Dinh Dưỡng Quốc Gia và khảo sát ẩm thực Việt Nam.
 * Áp dụng khi dữ liệu dinh dưỡng trong DB đang được chuẩn hóa trên mốc 100g.
 */
const REALISTIC_PORTION_GRAMS = {
  // Món nước / tô tiêu chuẩn (~650g)
  pho: 450,
  'bun-bo-hue': 650,
  'bun-rieu': 650,
  'bun-mam': 650,
  'bun-thit-nuong': 450,
  'banh-canh': 600,
  'hu-tieu': 650,
  'mi-quang': 550,
  'cao-lau': 500,
  'chao-long': 550,
  'hoanh-thanh-nuoc': 500,
  'bo-kho': 500,
  'ca-ri': 500,
  'canh-chua': 500,
  'canh-kho-qua': 450,
  'canh-khoai-mo': 450,
  'pha-lau': 300,
  'tau-hu': 250,
  'banh-duc': 250,

  // Bánh mì / xôi
  'banh-mi': 180,
  'banh-mi-thap-cam': 180,
  'banh-mi-chao': 335,
  'xoi-xeo': 250,

  // Món dĩa / mẹt
  'com-tam': 450,
  'bot-chien': 300,
  'bun-dau-mam-tom': 650,
  'banh-cuon': 300,
  'banh-uot': 250,
  'banh-hoi': 250,
  'banh-beo': 200,
  'banh-bot-loc': 200,
  'banh-khot': 250,
  'banh-can': 250,
  'ha-cao': 200,
  'goi-ga': 250,
  'bo-la-lot': 250,
  'ga-nuong': 300,
  'thit-kho-trung': 250,
  'ca-kho-to': 250,

  // Món cuốn / cái / trái
  'goi-cuon': 60,
  'banh-xeo': 300,
  'banh-trang-nuong': 150,
  'banh-chung': 300,
  'banh-tet': 300,
  'banh-gio': 200,
  'banh-u': 150,
  'banh-pia': 100,
  'nem-chua': 50,
  'bap-nuong': 200,
  'banh-trang-tron': 158.5,
}

// Các khẩu phần này do NutriLens ấn định riêng, nên luôn ưu tiên hơn giá trị servingSize cũ trong DB.
const FIXED_PORTION_SLUGS = new Set([
  'pho',
  'com-tam',
  'bun-dau-mam-tom',
  'bun-bo-hue',
  'banh-trang-tron',
  'banh-mi-chao',
  'banh-mi',
  'banh-mi-thap-cam',
])

function getStandardPortionWeight(slug, name, naturalUnit, dbServingSize) {
  const dbSize = Number(dbServingSize) || 100
  if (slug && FIXED_PORTION_SLUGS.has(slug) && REALISTIC_PORTION_GRAMS[slug]) {
    return REALISTIC_PORTION_GRAMS[slug]
  }

  // Nếu DB đã chủ động cấu hình servingSize thực tế (> 120g và khác 100g) thì tôn trọng cấu hình DB
  if (dbSize > 120 && dbSize !== 100) {
    return dbSize
  }

  // Nếu DB để 100g mặc định, quy đổi theo trọng lượng đời thực chuẩn xác
  if (slug && REALISTIC_PORTION_GRAMS[slug]) {
    return REALISTIC_PORTION_GRAMS[slug]
  }

  const lowerName = (name || '').toLowerCase()
  if (
    lowerName.includes('phở') ||
    lowerName.includes('bún') ||
    lowerName.includes('hủ tiếu') ||
    lowerName.includes('mì') ||
    lowerName.includes('bánh canh') ||
    lowerName.includes('cháo')
  ) {
    return 650
  }
  if (lowerName.includes('cơm')) return 400
  if (lowerName.includes('bánh mì')) return 180
  if (lowerName.includes('xôi')) return 250
  if (lowerName.includes('gỏi cuốn')) return 60
  if (naturalUnit === 'tô') return 650
  if (naturalUnit === 'dĩa') return 400
  if (naturalUnit === 'ổ') return 180
  if (naturalUnit === 'chén') return 250
  if (naturalUnit === 'gói') return 250
  return 200
}

/** Thanh confidence với màu động */
function ConfidenceBar({ value }) {
  const pct = Math.min(100, Math.max(0, value))
  const tone = pct >= 70 ? 'high' : pct >= 40 ? 'medium' : 'low'
  return (
    <div className={`fs-confidence ${tone}`}>
      <span className="fs-confidence-track"><i style={{ width: `${pct}%` }} /></span>
      <strong>{pct}%</strong>
    </div>
  )
}

/** Bảng dinh dưỡng */
function NutritionTable({ nutrition, servings }) {
  if (!nutrition) return null
  const s = servings || 1
  const rows = [
    { label: 'Calories', value: roundN(nutrition.calories * s), unit: 'kcal', tone: 'calories', icon: 'bi-fire' },
    { label: 'Carbohydrate', value: roundN(nutrition.carbs * s), unit: 'g', tone: 'carbs', icon: 'bi-flower1' },
    { label: 'Protein', value: roundN(nutrition.protein * s), unit: 'g', tone: 'protein', icon: 'bi-circle-fill' },
    { label: 'Fat', value: roundN(nutrition.fat * s), unit: 'g', tone: 'fat', icon: 'bi-droplet-fill' },
  ]
  return (
    <div className="fs-macro-grid">
      {rows.map((row) => (
        <article className={`fs-macro-card ${row.tone}`} key={row.label}>
          <span><i className={`bi ${row.icon}`} />{row.label}</span>
          <strong>{row.value}<small> {row.unit}</small></strong>
          <small>{row.tone === 'calories' ? 'Năng lượng' : row.label === 'Protein' ? 'Chất đạm' : row.label === 'Fat' ? 'Chất béo' : 'Tinh bột'}</small>
        </article>
      ))}
    </div>
  )
}

function FoodRequestPanel({
  form,
  feedback,
  imageInputRef,
  imagePreview,
  sentRequests,
  requestsLoading,
  requestsError,
  hasMoreRequests,
  isEditing,
  submitting,
  onBack,
  onChange,
  onImageChange,
  onImageClear,
  onImageDrop,
  onOpenRequestsPage,
  onSubmit,
}) {
  const previewImage = imagePreview || (isPreviewableImageUrl(form.imageUrl) ? form.imageUrl : null)
  const hasNutrition = ['caloriesPer100g', 'proteinPer100g', 'carbPer100g', 'fatPer100g'].some((key) => form[key])
  const nutritionPreview = [
    ['Calories', form.caloriesPer100g, 'kcal'],
    ['Protein', form.proteinPer100g, 'g'],
    ['Carbohydrate', form.carbPer100g, 'g'],
    ['Chất béo', form.fatPer100g, 'g'],
  ].filter(([, value]) => value)

  return (
    <section className="fs-request-page">
      <section className="fs-request-hero">
        <div className="fs-request-hero-main">
          <span className="fs-request-hero-icon"><i className="bi bi-plus-circle-fill" /></span>
          <div>
            <h1>{isEditing ? 'Chỉnh sửa yêu cầu món ăn' : 'Yêu cầu bổ sung món ăn mới'}</h1>
            <p>Gửi thông tin món ăn chưa có trong danh mục để Admin xem xét bổ sung.</p>
          </div>
        </div>
        <button className="fs-request-back-button" type="button" onClick={onBack}>
          <i className="bi bi-arrow-left" />
          Quay lại
        </button>
      </section>

      {feedback && (
        <div className={`fs-alert ${feedback.type}`} role={feedback.type === 'error' ? 'alert' : 'status'}>
          <i className={`bi ${feedback.type === 'error' ? 'bi-exclamation-triangle-fill' : 'bi-check-circle-fill'}`} />
          {feedback.text}
        </div>
      )}

      <section className="fs-request-grid">
        <form className="fs-panel fs-request-form" onSubmit={onSubmit}>
          <section className="fs-request-section">
            <div className="fs-request-section-heading">
              <span>1</span>
              <div>
                <h2>Thông tin món ăn</h2>
              </div>
            </div>
            <label className="fs-request-field">
              <span>Tên món ăn <b>*</b></span>
              <input
                value={form.name}
                onChange={(event) => onChange('name', event.target.value)}
                placeholder="Ví dụ: Bún chả Hà Nội"
                required
              />
              <small>Chỉ tên món ăn là bắt buộc.</small>
            </label>
          </section>

          <section className="fs-request-section">
            <div className="fs-request-section-heading">
              <span>2</span>
              <div>
                <h2>Ảnh minh họa <em>(Tùy chọn)</em></h2>
              </div>
            </div>
            <div
              className={`fs-request-upload ${previewImage ? 'has-image' : ''}`}
              onDrop={onImageDrop}
              onDragOver={(event) => event.preventDefault()}
            >
              {previewImage ? (
                <img src={previewImage} alt={form.name ? `Ảnh minh họa ${form.name}` : 'Ảnh minh họa món ăn'} />
              ) : (
                <>
                  <span><i className="bi bi-image" /></span>
                  <strong>Kéo thả ảnh vào đây hoặc chọn ảnh từ thiết bị</strong>
                  <small>Định dạng JPG, PNG, WEBP | Tối đa 5MB</small>
                </>
              )}
              <div className="fs-request-upload-actions">
                {previewImage && <button type="button" onClick={onImageClear}><i className="bi bi-x-circle" />Gỡ ảnh</button>}
                <button type="button" onClick={() => imageInputRef.current?.click()}><i className="bi bi-upload" />Chọn ảnh</button>
              </div>
            </div>
            <input ref={imageInputRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={onImageChange} />
            <label className="fs-request-field">
              <span>URL ảnh minh họa</span>
              <input
                value={form.imageUrl}
                onChange={(event) => onChange('imageUrl', event.target.value)}
                placeholder="https://..."
              />
            </label>
          </section>

          <section className="fs-request-section">
            <div className="fs-request-section-heading">
              <span>3</span>
              <div>
                <h2>Thông tin dinh dưỡng trên 100g <em>(Tùy chọn)</em></h2>
              </div>
            </div>
            <div className="fs-request-nutrition-grid">
              <label className="fs-request-field">
                <span>Năng lượng (kcal)</span>
                <input type="number" min="0" step="0.1" inputMode="decimal" value={form.caloriesPer100g} onChange={(event) => onChange('caloriesPer100g', event.target.value)} placeholder="Ví dụ: 120" />
              </label>
              <label className="fs-request-field">
                <span>Protein (g)</span>
                <input type="number" min="0" step="0.1" inputMode="decimal" value={form.proteinPer100g} onChange={(event) => onChange('proteinPer100g', event.target.value)} placeholder="Ví dụ: 5.2" />
              </label>
              <label className="fs-request-field">
                <span>Carbohydrate (g)</span>
                <input type="number" min="0" step="0.1" inputMode="decimal" value={form.carbPer100g} onChange={(event) => onChange('carbPer100g', event.target.value)} placeholder="Ví dụ: 18.6" />
              </label>
              <label className="fs-request-field">
                <span>Chất béo (g)</span>
                <input type="number" min="0" step="0.1" inputMode="decimal" value={form.fatPer100g} onChange={(event) => onChange('fatPer100g', event.target.value)} placeholder="Ví dụ: 3.4" />
              </label>
            </div>
            <p className="fs-request-hint"><i className="bi bi-info-circle" />Bạn có thể để trống các giá trị chưa biết, Admin sẽ bổ sung khi duyệt.</p>
          </section>

          <section className="fs-request-section">
            <div className="fs-request-section-heading">
              <span>4</span>
              <div>
                <h2>Ghi chú cho Admin <em>(Tùy chọn)</em></h2>
              </div>
            </div>
            <label className="fs-request-field">
              <textarea
                value={form.note}
                onChange={(event) => onChange('note', event.target.value.slice(0, 500))}
                placeholder="Thông tin bổ sung về món ăn nếu có..."
                rows={4}
              />
              <small>{form.note.length}/500</small>
            </label>
          </section>

          <footer className="fs-request-form-footer">
            <span><i className="bi bi-info-circle" />Chỉ tên món ăn là bắt buộc.</span>
            <div>
              <button className="fs-button secondary" type="button" onClick={onBack}>Hủy</button>
              <button className="fs-button primary" type="submit" disabled={submitting}>
                {isEditing ? (submitting ? 'Đang cập nhật...' : 'Cập nhật') : <><i className={`bi ${submitting ? 'bi-hourglass-split' : 'bi-send-fill'}`} />{submitting ? 'Đang gửi...' : 'Gửi yêu cầu bổ sung'}</>}
              </button>
            </div>
          </footer>
        </form>

        <aside className="fs-request-side">
          <article className="fs-panel fs-request-preview">
            <h2>Xem trước yêu cầu</h2>
            <div className={`fs-request-preview-image ${previewImage ? 'has-image' : ''}`}>
              {previewImage ? <img src={previewImage} alt="" /> : <><i className="bi bi-image" /><span>Ảnh món ăn chưa được thêm</span></>}
            </div>
            <dl className="fs-request-preview-list">
              <div><dt><i className="bi bi-bookmark" />Tên món ăn:</dt><dd>{form.name || 'Chưa nhập'}</dd></div>
              <div><dt><i className="bi bi-fork-knife" />Dinh dưỡng/100g:</dt><dd>{hasNutrition ? nutritionPreview.map(([label, value, unit]) => `${label} ${value}${unit}`).join(' · ') : 'Chưa cung cấp'}</dd></div>
              <div><dt><i className="bi bi-clock" />Trạng thái:</dt><dd><span>Chờ duyệt</span></dd></div>
            </dl>
          </article>

          <article className="fs-panel fs-request-history">
            <div className="fs-request-history-head">
              <h2><i className="bi bi-send-check-fill" />Các yêu cầu đã gửi</h2>
              {hasMoreRequests && (
                <button type="button" onClick={() => onOpenRequestsPage()}>Xem tất cả</button>
              )}
            </div>
            {requestsLoading ? (
              <div className="fs-request-history-state"><span className="fs-mini-spinner" />Đang tải yêu cầu...</div>
            ) : requestsError ? (
              <div className="fs-request-history-state error"><i className="bi bi-exclamation-circle" />{requestsError}</div>
            ) : sentRequests.length ? (
              <div className="fs-request-history-list">
                {sentRequests.slice(0, 3).map((request) => {
                  return (
                    <article className="fs-request-history-item" key={request._id}>
                      <div className="fs-request-history-top">
                        <FoodRequestImage request={request} className="fs-request-history-thumb" />
                        <div>
                          <strong>{request.name}</strong>
                          <small>{request.requestType === 'reopen' ? 'Đề nghị mở lại · ' : ''}{formatRequestDate(request.createdAt)}</small>
                        </div>
                        <em className={`fs-request-status-pill ${requestStatusClass(request.status)}`}>{request.status}</em>
                      </div>
                      <p>{formatRequestNutrition(request)}</p>
                      {request.rejectReason && <small className="fs-request-reject-reason">Lý do: {request.rejectReason}</small>}
                    </article>
                  )
                })}
              </div>
            ) : (
              <div className="fs-request-history-state"><i className="bi bi-inbox" />Chưa có yêu cầu nào được gửi.</div>
            )}
          </article>
        </aside>
      </section>
    </section>
  )
}

function FoodRequestListPage({
  requests,
  requestsTotal,
  loading,
  error,
  onBack,
  onRefresh,
  onSelectRequest,
  onEditRequest,
  onDeleteRequest,
  deletingRequestId,
  deleteTarget,
  deleteError,
  deleteNotice,
  onCancelDelete,
  onConfirmDelete,
  onCloseDetail,
  selectedRequest,
}) {
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [sortOrder, setSortOrder] = useState('newest')
  const deleteNoticeRef = useRef(null)

  useEffect(() => {
    if (deleteNotice) deleteNoticeRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [deleteNotice])

  const requestStats = {
    total: requestsTotal || requests.length,
    pending: requests.filter((request) => request.status === 'Chờ duyệt').length,
    approved: requests.filter((request) => request.status === 'Đã duyệt').length,
    rejected: requests.filter((request) => request.status === 'Từ chối').length,
  }

  const filteredRequests = [...requests]
    .filter((request) => {
      const matchesQuery = request.name.toLowerCase().includes(query.trim().toLowerCase())
      const matchesStatus = statusFilter === 'all' || request.status === statusFilter
      return matchesQuery && matchesStatus
    })
    .sort((a, b) => {
      const left = new Date(a.createdAt || 0).getTime()
      const right = new Date(b.createdAt || 0).getTime()
      return sortOrder === 'oldest' ? left - right : right - left
    })

  return (
    <section className="fs-request-list-page">
      <div className="fs-request-list-breadcrumb">
        <button type="button" onClick={onBack} aria-label="Quay lại"><i className="bi bi-arrow-left" /></button>
        <span>Quay lại</span>
      </div>

      <section className="fs-request-list-hero">
        <div>
          <h1>Yêu cầu bổ sung món ăn của tôi</h1>
          <p>Theo dõi yêu cầu bổ sung món ăn và đề nghị mở lại món đang bị ẩn.</p>
          <p>Chúng tôi sẽ thông báo khi có cập nhật từ quản trị viên.</p>
        </div>
        <div className="fs-request-list-illustration">
          <i className="bi bi-clipboard2-pulse" />
          <span><i className="bi bi-plus-lg" /></span>
        </div>
      </section>

      <section className="fs-request-stat-grid">
        <article><span className="list"><i className="bi bi-card-checklist" /></span><div><small>Tổng yêu cầu</small><strong>{requestStats.total}</strong><em>Tất cả yêu cầu đã gửi</em></div></article>
        <article><span className="pending"><i className="bi bi-clock" /></span><div><small>Chờ duyệt</small><strong>{requestStats.pending}</strong><em>Đang được xem xét</em></div></article>
        <article><span className="approved"><i className="bi bi-check-circle-fill" /></span><div><small>Đã duyệt</small><strong>{requestStats.approved}</strong><em>Đã được bổ sung vào hệ thống</em></div></article>
        <article><span className="rejected"><i className="bi bi-x-circle-fill" /></span><div><small>Từ chối</small><strong>{requestStats.rejected}</strong><em>Không được chấp thuận</em></div></article>
      </section>

      <section className="fs-panel fs-request-list-panel">
        {deleteNotice && <div ref={deleteNoticeRef} className="fs-alert success fs-request-delete-notice" role="status"><i className="bi bi-check-circle-fill" aria-hidden="true" />{deleteNotice}</div>}
        <div className="fs-request-list-controls">
          <label className="fs-request-list-search"><i className="bi bi-search" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm kiếm theo tên món ăn..." /></label>
          <label className="fs-request-list-select"><i className="bi bi-funnel" /><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="all">Tất cả trạng thái</option><option value="Chờ duyệt">Chờ duyệt</option><option value="Đã duyệt">Đã duyệt</option><option value="Từ chối">Từ chối</option></select></label>
          <label className="fs-request-list-select"><i className="bi bi-calendar3" /><select value={sortOrder} onChange={(event) => setSortOrder(event.target.value)}><option value="newest">Mới nhất trước</option><option value="oldest">Cũ nhất trước</option></select></label>
        </div>

        {loading ? (
          <div className="fs-request-list-state"><span className="fs-mini-spinner" />Đang tải yêu cầu...</div>
        ) : error ? (
          <div className="fs-request-list-state error"><i className="bi bi-exclamation-circle" />{error}<button type="button" onClick={onRefresh}>Thử lại</button></div>
        ) : filteredRequests.length ? (
          <>
            <div className="fs-request-list-table-wrap">
              <table className="fs-request-list-table">
                <thead>
                  <tr>
                    <th>Tên món ăn</th>
                    <th>Ảnh minh họa</th>
                    <th>Ngày gửi</th>
                    <th>Dinh dưỡng (nếu có)</th>
                    <th>Trạng thái</th>
                    <th>Ghi chú từ Admin</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRequests.map((request, index) => {
                    const submittedAt = splitRequestDate(request.createdAt)
                    return (
                      <tr key={request._id}>
                        <td><strong>{request.name}</strong><small>{request.requestType === 'reopen' ? 'Đề nghị mở lại' : 'Yêu cầu bổ sung'} · {`#FR${String(index + 1).padStart(3, '0')}`}</small></td>
                        <td><FoodRequestImage request={request} className="fs-request-table-image" /></td>
                        <td><span className="fs-request-table-date">{submittedAt.date}<small>{submittedAt.time}</small></span></td>
                        <td>{request.requestType === 'reopen' ? 'Không áp dụng' : formatRequestNutrition(request)}</td>
                        <td><em className={`fs-request-status-pill ${requestStatusClass(request.status)}`}>{request.status}</em></td>
                        <td>{request.rejectReason || (request.status === 'Đã duyệt' ? (request.requestType === 'reopen' ? 'Admin đã kích hoạt lại món ăn.' : 'Món ăn đã được bổ sung vào danh mục.') : 'Chưa có phản hồi')}</td>
                        <td>
                          <div className="fs-request-row-actions">
                            <button className="fs-request-table-detail" type="button" onClick={() => onSelectRequest(request)}><i className="bi bi-eye" />Xem chi tiết</button>
                            {request.status === 'Chờ duyệt' && <>
                              {request.requestType !== 'reopen' && <button className="fs-request-table-edit" type="button" onClick={() => onEditRequest(request)}><i className="bi bi-pencil-square" />Sửa</button>}
                              <button className="fs-request-table-delete" type="button" onClick={() => onDeleteRequest(request)} disabled={Boolean(deletingRequestId)}>
                                <i className={`bi ${deletingRequestId === request._id ? 'bi-hourglass-split' : 'bi-trash3'}`} />{deletingRequestId === request._id ? 'Đang xóa...' : 'Xóa'}
                              </button>
                            </>}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <footer className="fs-request-list-footer">
              <span>Tổng cộng: {filteredRequests.length} yêu cầu</span>
              <div><button type="button" aria-label="Trang trước"><i className="bi bi-chevron-left" /></button><strong>1</strong><button type="button" aria-label="Trang sau"><i className="bi bi-chevron-right" /></button></div>
            </footer>
          </>
        ) : (
          <div className="fs-request-list-state"><i className="bi bi-inbox" />Không có yêu cầu phù hợp với bộ lọc hiện tại.</div>
        )}
      </section>
      <FoodRequestDetailModal request={selectedRequest} onClose={onCloseDetail} />
      {deleteTarget && <DeleteConfirmDialog
        title="Xóa yêu cầu món ăn?"
        note="Thao tác này không thể hoàn tác."
        deleting={Boolean(deletingRequestId)}
        error={deleteError}
        onCancel={onCancelDelete}
        onConfirm={onConfirmDelete}
      >
        Bạn có chắc chắn muốn xóa {deleteTarget.requestType === 'reopen' ? 'đề nghị mở lại món ăn' : 'yêu cầu bổ sung món ăn'} <strong>“{deleteTarget.name}”</strong> không?
      </DeleteConfirmDialog>}
    </section>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function FoodScanPage({ initialMode = 'scan' }) {
  const location = useLocation()
  const transferStateRef = useRef(location.state)
  const fileInputRef = useRef(null)
  const cameraInputRef = useRef(null)
  const cameraVideoRef = useRef(null)
  const cameraStreamRef = useRef(null)
  const requestImageInputRef = useRef(null)
  const { user, handleLogout } = useAuth()
  const navigate = useNavigate()
  const [profileOpen, setProfileOpen] = useState(false)
  const canOpenCamera = typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia)

  // Ảnh preview
  const [preview, setPreview]     = useState(null)   // data URL
  const [fileObj, setFileObj]     = useState(null)   // File object
  const [preparingImage, setPreparingImage] = useState(false)
  const [cameraOpen, setCameraOpen] = useState(() => Boolean(location.state?.openFoodCamera))
  const [cameraLoading, setCameraLoading] = useState(() => Boolean(location.state?.openFoodCamera && canOpenCamera))
  const [cameraError, setCameraError] = useState(() => location.state?.openFoodCamera && !canOpenCamera
    ? 'Trình duyệt chưa hỗ trợ camera trực tiếp. Bạn có thể chọn ảnh từ thiết bị.'
    : null)

  // Kết quả AI
  const [scanning, setScanning]   = useState(false)
  const [result, setResult]       = useState(null)   // { recognized, predictions, nutrition, message }
  const [scanError, setScanError] = useState(null)

  // Form thêm vào nhật ký
  const [selectedPred, setSelectedPred]   = useState(0)   // index trong predictions
  const [portionAmount, setPortionAmount] = useState(1)
  const [unitType, setUnitType]           = useState('standard') // 'standard' | 'gram'
  const [date, setDate]                   = useState(todayString)
  const [mealType, setMealType]         = useState('')
  const [foodQuery, setFoodQuery] = useState('')
  const [foodMatches, setFoodMatches] = useState([])
  const [hiddenFoodMatch, setHiddenFoodMatch] = useState(null)
  const [foodSearchLoading, setFoodSearchLoading] = useState(true)
  const [foodSearchError, setFoodSearchError] = useState(null)

  // Trạng thái lưu nhật ký
  const [saving, setSaving]     = useState(false)
  const [saveMsg, setSaveMsg]   = useState(null)  // { type:'success'|'error', text }
  const [mealLogs, setMealLogs] = useState([])
  const [dailyTotals, setDailyTotals] = useState(null)
  const [logsLoading, setLogsLoading] = useState(true)
  const [profile, setProfile] = useState(null)

  // Form yêu cầu bổ sung món ăn
  const [requestMode, setRequestMode] = useState(() => initialMode !== 'scan')
  const [requestForm, setRequestForm] = useState(EMPTY_FOOD_REQUEST_FORM)
  const [requestImagePreview, setRequestImagePreview] = useState(null)
  const [requestImageFile, setRequestImageFile] = useState(null)
  const [requestListMode, setRequestListMode] = useState(() => initialMode === 'requests')
  const [editingRequestId, setEditingRequestId] = useState(null)
  const [requestSubmitting, setRequestSubmitting] = useState(false)
  const [deletingRequestId, setDeletingRequestId] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleteError, setDeleteError] = useState('')
  const [deleteNotice, setDeleteNotice] = useState('')
  const [requestFeedback, setRequestFeedback] = useState(null)
  const [sentRequests, setSentRequests] = useState([])
  const [requestsTotal, setRequestsTotal] = useState(0)
  const [requestsLoading, setRequestsLoading] = useState(false)
  const [requestsError, setRequestsError] = useState(null)
  const [requestsExpanded, setRequestsExpanded] = useState(() => initialMode === 'requests')
  const [selectedRequest, setSelectedRequest] = useState(null)
  const [reopenFood, setReopenFood] = useState(null)
  const [reopenSubmitting, setReopenSubmitting] = useState(false)
  const [reopenError, setReopenError] = useState('')
  const [reopenFeedback, setReopenFeedback] = useState(null)

  const firstName = user?.fullName?.split(' ')[0] || 'bạn'
  const selectedPrediction = result?.predictions?.[selectedPred]
  const selectedNutrition = selectedPrediction?.nutrition ?? (selectedPred === 0 ? result?.nutrition : null)
  const selectedUnavailable = selectedPrediction?.unavailable ?? (selectedPred === 0 && Boolean(result?.unavailable))
  const selectedHiddenFood = selectedPrediction?.hiddenFood || (selectedPred === 0 ? result?.hiddenFood : null)
  const recognitionImage = preview || resolveMediaUrl(selectedNutrition?.imageUrl)
  const targetCalories = Number(profile?.nutritionGoal?.calorieTarget || 2000)

  const dbServingSize = Number(selectedNutrition?.servingSize) || 100
  const foodSlug = selectedNutrition?.slug || selectedPrediction?.slug || selectedNutrition?.foodSlug
  const foodName = selectedPrediction?.name || selectedNutrition?.foodName || selectedNutrition?.name
  const naturalUnit = getNaturalServingUnit(foodSlug, foodName)
  const standardPortionGrams = getStandardPortionWeight(foodSlug, foodName, naturalUnit, dbServingSize)

  const numPortionAmount = Number(portionAmount) || 0
  const calculatedGrams = unitType === 'gram'
    ? numPortionAmount
    : Math.round((numPortionAmount > 0 ? numPortionAmount : 1) * standardPortionGrams * 10) / 10

  const effectiveServings = calculatedGrams > 0 ? calculatedGrams / dbServingSize : 1
  const equivalentNaturalUnits = standardPortionGrams > 0 ? calculatedGrams / standardPortionGrams : 1

  async function searchFoodLibrary(query = '') {
    setFoodSearchLoading(true)
    setFoodSearchError(null)
    try {
      const { data } = await axiosInstance.get('/food/search', { params: { query } })
      setFoodMatches(data.foods || [])
      setHiddenFoodMatch(data.hiddenFood || null)
    } catch {
      setFoodMatches([])
      setHiddenFoodMatch(null)
      setFoodSearchError('Không thể tải thư viện món ăn. Vui lòng thử lại.')
    } finally {
      setFoodSearchLoading(false)
    }
  }

  function selectManualFood(food) {
    setResult({
      recognized: true,
      manual: true,
      predictions: [{ slug: food.slug, name: food.name, confidence: null }],
      nutrition: {
        foodSlug: food.slug,
        foodName: food.name,
        description: food.description,
        imageUrl: food.imageUrl,
        servingSize: food.servingSize,
        calories: food.calories,
        protein: food.protein,
        fat: food.fat,
        carbs: food.carbs,
        fiber: food.fiber,
        sodium: food.sodium,
      },
    })
    setSelectedPred(0)
    setPreview(null)
    setFileObj(null)
    setScanError(null)
    setSaveMsg(null)
    setHiddenFoodMatch(null)
    setReopenFeedback(null)
    setPortionAmount(1)
    setUnitType('standard')
    setCameraOpen(false)
    if (fileInputRef.current) fileInputRef.current.value = ''
    if (cameraInputRef.current) cameraInputRef.current.value = ''
  }

  const loadMealLogs = useCallback(async () => {
    setLogsLoading(true)
    try {
      const { data } = await axiosInstance.get('/food/meal-logs', { params: { date } })
      setMealLogs(data.logs || [])
      setDailyTotals(data.totals || null)
    } catch {
      setMealLogs([])
      setDailyTotals(null)
    } finally {
      setLogsLoading(false)
    }
  }, [date])

  const loadFoodRequests = useCallback(async (expanded = requestsExpanded) => {
    setRequestsLoading(true)
    setRequestsError(null)
    try {
      const { data } = await axiosInstance.get('/food/requests', {
        params: { limit: expanded ? 50 : 3 },
      })
      setSentRequests(data.requests || [])
      setRequestsTotal(Number(data.total || 0))
    } catch {
      setSentRequests([])
      setRequestsTotal(0)
      setRequestsError('Không thể tải danh sách yêu cầu đã gửi.')
    } finally {
      setRequestsLoading(false)
    }
  }, [requestsExpanded])

  useEffect(() => {
    let isActive = true
    axiosInstance.get('/profile')
      .then(({ data }) => { if (isActive) setProfile(data.profile || null) })
      .catch(() => { if (isActive) setProfile(null) })
    return () => { isActive = false }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadMealLogs()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [loadMealLogs])

  useEffect(() => {
    let isActive = true
    axiosInstance.get('/food/search')
      .then(({ data }) => { if (isActive) { setFoodMatches(data.foods || []); setFoodSearchLoading(false) } })
      .catch(() => { if (isActive) { setFoodSearchError('Không thể tải thư viện món ăn. Vui lòng thử lại.'); setFoodSearchLoading(false) } })
    return () => { isActive = false }
  }, [])

  useEffect(() => {
    if (!requestMode) return undefined
    const timer = window.setTimeout(() => {
      loadFoodRequests(requestsExpanded)
    }, 0)
    return () => window.clearTimeout(timer)
  }, [loadFoodRequests, requestMode, requestsExpanded])

  useEffect(() => {
    if (!cameraOpen) return undefined

    let cancelled = false
    let stream = null
    const videoElement = cameraVideoRef.current
    if (!navigator.mediaDevices?.getUserMedia) return undefined

    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
      .then((cameraStream) => {
        stream = cameraStream
        if (cancelled) {
          cameraStream.getTracks().forEach((track) => track.stop())
          return
        }
        cameraStreamRef.current = cameraStream
        if (videoElement) {
          videoElement.srcObject = cameraStream
          videoElement.play().catch(() => {})
        }
        setCameraLoading(false)
      })
      .catch((error) => {
        if (cancelled) return
        setCameraLoading(false)
        if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
          setCameraError('Bạn chưa cấp quyền sử dụng camera. Hãy cho phép camera trong trình duyệt hoặc chọn ảnh từ thiết bị.')
        } else if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
          setCameraError('Không tìm thấy camera trên thiết bị này. Bạn có thể chọn ảnh từ thiết bị.')
        } else {
          setCameraError('Không thể mở camera. Hãy kiểm tra quyền truy cập hoặc chọn ảnh từ thiết bị.')
        }
      })

    return () => {
      cancelled = true
      stream?.getTracks().forEach((track) => track.stop())
      if (cameraStreamRef.current === stream) cameraStreamRef.current = null
      if (videoElement) videoElement.srcObject = null
    }
  }, [cameraOpen])

  useEffect(() => {
    if (!cameraOpen) return undefined
    const handleCameraKeyDown = (event) => {
      if (event.key === 'Escape') setCameraOpen(false)
    }
    window.addEventListener('keydown', handleCameraKeyDown)
    return () => window.removeEventListener('keydown', handleCameraKeyDown)
  }, [cameraOpen])

  // ── Handlers ──

  const handleSelectedImage = useCallback(async (file) => {
    if (!file) return
    setPreparingImage(true)
    setScanError(null)
    setSaveMsg(null)
    try {
      const preparedFile = await prepareScanImage(file)
      const imagePreview = await readImagePreview(preparedFile)
      setResult(null)
      setSelectedPred(0)
      setPortionAmount(1)
      setUnitType('standard')
      setFileObj(preparedFile)
      setPreview(imagePreview)
    } catch (error) {
      setScanError(error.message || 'Không thể xử lý ảnh. Hãy thử chọn ảnh JPG hoặc PNG.')
    } finally {
      setPreparingImage(false)
    }
  }, [])

  useEffect(() => {
    const transfer = transferStateRef.current
    if (!transfer?.scanImageFile && !transfer?.openFoodCamera) return undefined

    transferStateRef.current = null
    navigate(`${location.pathname}${location.search}${location.hash}`, { replace: true, state: null })

    if (transfer.scanImageFile) {
      window.setTimeout(() => handleSelectedImage(transfer.scanImageFile), 0)
    }

    return undefined
  }, [handleSelectedImage, location.hash, location.pathname, location.search, navigate])

  const handleFileChange = useCallback((event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    handleSelectedImage(file)
  }, [handleSelectedImage])

  const handleDrop = useCallback((e) => {
    e.preventDefault()
    const file = e.dataTransfer.files?.[0]
    handleSelectedImage(file)
  }, [handleSelectedImage])

  const openCamera = () => {
    const canOpenCamera = Boolean(navigator.mediaDevices?.getUserMedia)
    setCameraError(canOpenCamera ? null : 'Trình duyệt chưa hỗ trợ camera trực tiếp. Bạn có thể chọn ảnh từ thiết bị.')
    setCameraLoading(canOpenCamera)
    setCameraOpen(true)
  }

  const closeCamera = () => setCameraOpen(false)

  const captureCameraImage = () => {
    const video = cameraVideoRef.current
    if (!video?.videoWidth || !video.videoHeight) {
      setCameraError('Camera chưa sẵn sàng. Vui lòng đợi hình ảnh xuất hiện rồi chụp lại.')
      return
    }

    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const context = canvas.getContext('2d')
    if (!context) {
      setCameraError('Không thể chụp ảnh trên trình duyệt này.')
      return
    }
    context.drawImage(video, 0, 0, canvas.width, canvas.height)
    canvas.toBlob((blob) => {
      if (!blob) {
        setCameraError('Không thể tạo ảnh. Hãy thử chụp lại.')
        return
      }
      const capturedImage = new File([blob], `nutrilens-camera-${Date.now()}.jpg`, {
        type: 'image/jpeg',
        lastModified: Date.now(),
      })
      setCameraOpen(false)
      handleSelectedImage(capturedImage)
    }, 'image/jpeg', 0.92)
  }

  const handleScan = async () => {
    if (!fileObj) return
    setScanning(true); setResult(null); setScanError(null); setSaveMsg(null)
    try {
      const form = new FormData()
      form.append('file', fileObj)
      const { data } = await axiosInstance.post('/food/scan', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 70_000,
      })
      setResult(data)
      setSelectedPred(0)
      setPortionAmount(1)
      setUnitType('standard')
    } catch (err) {
      setScanError(err.response?.data?.message || 'Không thể kết nối tới server. Vui lòng thử lại.')
    } finally {
      setScanning(false)
    }
  }

  const handleAddLog = async () => {
    if (!result?.recognized || !selectedPrediction || !selectedNutrition || selectedUnavailable) return
    if (!mealType) {
      setSaveMsg({ type: 'error', text: 'Vui lòng chọn bữa ăn trước khi thêm vào nhật ký.' })
      return
    }
    if (date > todayString()) {
      setSaveMsg({ type: 'error', text: 'Không thể thêm món ăn vào ngày trong tương lai.' })
      return
    }
    if (isFutureMeal(date, mealType)) {
      setSaveMsg({ type: 'error', text: 'Bữa ăn này chưa đến khung giờ ghi nhận.' })
      return
    }
    const pred = result.predictions[selectedPred]
    setSaving(true); setSaveMsg(null)
    try {
      const payload = new FormData()
      payload.append('foodSlug', pred.slug)
      payload.append('foodName', pred.name)
      payload.append('confidence', pred.confidence ?? '')
      payload.append('servings', String(Math.max(0.1, Math.min(99, Math.round(effectiveServings * 100) / 100))))
      payload.append('date', date)
      payload.append('mealType', mealType)
      payload.append('timezoneOffsetMinutes', String(new Date().getTimezoneOffset()))
      if (fileObj) payload.append('image', fileObj)
      else if (selectedNutrition.imageUrl) payload.append('imageUrl', selectedNutrition.imageUrl)

      await axiosInstance.post('/food/meal-logs', payload, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      setSaveMsg({ type: 'success', text: `Đã thêm "${pred.name}" vào nhật ký ${MEAL_LABELS[mealType]} ngày ${date.split('-').reverse().join('/')}!` })
      await loadMealLogs()
    } catch (err) {
      setSaveMsg({ type: 'error', text: err.response?.data?.message || 'Lưu thất bại, vui lòng thử lại.' })
    } finally {
      setSaving(false)
    }
  }

  const reset = () => {
    setPreview(null); setFileObj(null); setResult(null)
    setScanError(null); setSaveMsg(null); setSelectedPred(0); setMealType('')
    setPortionAmount(1); setUnitType('standard')
    setCameraOpen(false)
    if (fileInputRef.current) fileInputRef.current.value = ''
    if (cameraInputRef.current) cameraInputRef.current.value = ''
  }

  const openFoodRequest = () => {
    setRequestForm({ ...EMPTY_FOOD_REQUEST_FORM })
    setRequestImagePreview(null)
    setRequestImageFile(null)
    setEditingRequestId(null)
    if (requestImageInputRef.current) requestImageInputRef.current.value = ''
    setRequestListMode(false)
    setRequestFeedback(null)
    setSelectedRequest(null)
    setRequestsExpanded(false)
    setRequestMode(true)
    window.setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 0)
  }

  const handleRequestChange = (field, value) => {
    setRequestForm((current) => ({ ...current, [field]: value }))
    if (requestFeedback?.type === 'error') setRequestFeedback(null)
  }

  const loadRequestImagePreview = (file) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setRequestFeedback({ type: 'error', text: 'Vui lòng chọn đúng định dạng ảnh.' })
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setRequestFeedback({ type: 'error', text: 'Ảnh minh họa không được vượt quá 5MB.' })
      return
    }
    const reader = new FileReader()
    reader.onload = (event) => {
      setRequestImagePreview(event.target.result)
      setRequestImageFile(file)
      setRequestFeedback(null)
    }
    reader.readAsDataURL(file)
  }

  const handleRequestImageChange = (event) => {
    loadRequestImagePreview(event.target.files?.[0])
  }

  const clearRequestImage = () => {
    setRequestImagePreview(null)
    setRequestImageFile(null)
    setRequestForm((current) => ({ ...current, imageUrl: '' }))
    if (requestImageInputRef.current) requestImageInputRef.current.value = ''
  }

  const handleRequestImageDrop = (event) => {
    event.preventDefault()
    loadRequestImagePreview(event.dataTransfer.files?.[0])
  }

  const openRequestsPage = (request = null) => {
    setRequestMode(true)
    setRequestListMode(true)
    setRequestsExpanded(true)
    setSelectedRequest(request)
    loadFoodRequests(true)
    window.setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 0)
  }

  const openReopenRequest = (food, requestPreview = null) => {
    setReopenFood({ ...food, requestPreview })
    setReopenError('')
    setReopenFeedback(null)
  }

  const handleSendReopenRequest = async ({ food, note }) => {
    setReopenSubmitting(true)
    setReopenError('')
    try {
      await axiosInstance.post('/food/requests', {
        requestType: 'reopen',
        targetFoodSlug: food.slug,
        feedbackReason: 'reopen',
        note: note.trim(),
      })
      setReopenFood(null)
      setReopenFeedback({ foodName: food.name })
      await loadFoodRequests(true)
    } catch (err) {
      setReopenError(err.response?.data?.message || 'Không thể gửi đề nghị. Vui lòng thử lại.')
    } finally {
      setReopenSubmitting(false)
    }
  }

  const handleEditFoodRequest = (request) => {
    if (request.status !== 'Chờ duyệt') return
    setRequestForm({
      name: request.name || '',
      imageUrl: request.imageUrl || '',
      caloriesPer100g: request.caloriesPer100g ?? '',
      proteinPer100g: request.proteinPer100g ?? '',
      carbPer100g: request.carbPer100g ?? '',
      fatPer100g: request.fatPer100g ?? '',
      note: request.note || '',
    })
    setRequestImagePreview(resolveMediaUrl(request.imageUrl))
    setRequestImageFile(null)
    setEditingRequestId(request._id)
    setRequestListMode(false)
    setRequestMode(true)
    setRequestsExpanded(false)
    setRequestFeedback(null)
    setSelectedRequest(null)
    window.setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 0)
  }

  const handleDeleteFoodRequest = (request) => {
    if (request.status !== 'Chờ duyệt' || deletingRequestId) return
    setDeleteError('')
    setDeleteNotice('')
    setDeleteTarget(request)
  }

  const cancelDeleteFoodRequest = () => {
    if (deletingRequestId) return
    setDeleteTarget(null)
    setDeleteError('')
  }

  const confirmDeleteFoodRequest = async () => {
    if (!deleteTarget || deletingRequestId) return
    const request = deleteTarget
    setDeletingRequestId(request._id)
    setDeleteError('')
    try {
      await axiosInstance.delete(`/food/requests/${request._id}`)
      if (selectedRequest?._id === request._id) setSelectedRequest(null)
      setDeleteTarget(null)
      setDeleteNotice(`Đã xóa yêu cầu “${request.name}”.`)
      setSentRequests((current) => current.filter((item) => item._id !== request._id))
      await loadFoodRequests(true)
    } catch (err) {
      setDeleteError(err.response?.data?.message || 'Không thể xóa yêu cầu. Vui lòng thử lại.')
    } finally {
      setDeletingRequestId(null)
    }
  }

  const handleFoodRequestSubmit = async (event) => {
    event.preventDefault()
    const name = requestForm.name.trim()
    if (!name) {
      setRequestFeedback({ type: 'error', text: 'Vui lòng nhập tên món ăn cần bổ sung.' })
      return
    }

    const isUpdatingRequest = Boolean(editingRequestId)
    setRequestSubmitting(true)
    setRequestFeedback(null)
    try {
      const payload = new FormData()
      payload.append('name', name)
      payload.append('imageUrl', requestForm.imageUrl.trim())
      payload.append('caloriesPer100g', requestForm.caloriesPer100g)
      payload.append('proteinPer100g', requestForm.proteinPer100g)
      payload.append('carbPer100g', requestForm.carbPer100g)
      payload.append('fatPer100g', requestForm.fatPer100g)
      payload.append('note', requestForm.note.trim())
      if (requestImageFile) payload.append('image', requestImageFile)

      const requestConfig = {
        headers: { 'Content-Type': 'multipart/form-data' },
      }
      const { data } = isUpdatingRequest
        ? await axiosInstance.patch(`/food/requests/${editingRequestId}`, payload, requestConfig)
        : await axiosInstance.post('/food/requests', payload, requestConfig)
      if (!isUpdatingRequest) {
        setRequestFeedback({ type: 'success', text: 'Đã gửi yêu cầu bổ sung món ăn. Trạng thái hiện tại: Chờ duyệt.' })
      }
      setRequestImageFile(null)
      if (data.request?.imageUrl) {
        setRequestForm((current) => ({ ...current, imageUrl: data.request.imageUrl }))
        setRequestImagePreview(resolveMediaUrl(data.request.imageUrl))
      }
      if (isUpdatingRequest) {
        setSentRequests((current) => current.map((request) => (
          request._id === editingRequestId ? data.request : request
        )))
        setEditingRequestId(null)
        setRequestsExpanded(true)
        setRequestFeedback(null)
        setSelectedRequest(null)
        setRequestListMode(true)
        setRequestMode(true)
      }
      await loadFoodRequests(isUpdatingRequest ? true : requestsExpanded)
    } catch (err) {
      setRequestFeedback({
        type: 'error',
        text: err.response?.data?.message || (isUpdatingRequest ? 'Không thể cập nhật yêu cầu, vui lòng thử lại.' : 'Không thể gửi yêu cầu, vui lòng thử lại.'),
      })
    } finally {
      setRequestSubmitting(false)
    }
  }

  // ── Render ──
  const dailyCalories = Number(dailyTotals?.calories || 0)
  const calorieProgress = Math.min(100, Math.round((dailyCalories / targetCalories) * 100))
  const recentMeals = [...mealLogs].reverse().slice(0, 3)
  const hasMoreRequests = requestsTotal > 3 || requestsExpanded

  return (
    <div className="dashboard-shell foodscan-shell">
      <UserHeader />

      <main className="dashboard-main foodscan-main">
        {requestMode ? requestListMode ? (
          <FoodRequestListPage
            requests={sentRequests}
            requestsTotal={requestsTotal}
            loading={requestsLoading}
            error={requestsError}
            onBack={() => { setRequestListMode(false); setSelectedRequest(null); setDeleteTarget(null); setDeleteError(''); setDeleteNotice('') }}
            onRefresh={() => loadFoodRequests(true)}
            selectedRequest={selectedRequest}
            onSelectRequest={setSelectedRequest}
            onEditRequest={handleEditFoodRequest}
            onDeleteRequest={handleDeleteFoodRequest}
            deletingRequestId={deletingRequestId}
            deleteTarget={deleteTarget}
            deleteError={deleteError}
            deleteNotice={deleteNotice}
            onCancelDelete={cancelDeleteFoodRequest}
            onConfirmDelete={confirmDeleteFoodRequest}
            onCloseDetail={() => setSelectedRequest(null)}
          />
        ) : (
          <FoodRequestPanel
            form={requestForm}
            feedback={requestFeedback}
            imageInputRef={requestImageInputRef}
            imagePreview={requestImagePreview}
            sentRequests={sentRequests}
            requestsLoading={requestsLoading}
            requestsError={requestsError}
            hasMoreRequests={hasMoreRequests}
            isEditing={Boolean(editingRequestId)}
            submitting={requestSubmitting}
            onBack={() => {
              if (editingRequestId) {
                setRequestListMode(true)
                setRequestFeedback(null)
              } else {
                setRequestMode(false)
              }
            }}
            onChange={handleRequestChange}
            onImageChange={handleRequestImageChange}
            onImageClear={clearRequestImage}
            onImageDrop={handleRequestImageDrop}
            onOpenRequestsPage={openRequestsPage}
            onSubmit={handleFoodRequestSubmit}
          />
        ) : (
          <>
        <section className="fs-page-heading">
          <span className="fs-page-icon"><i className="bi bi-camera-fill" /></span>
          <div>
            <h1>Nhận Diện &amp; Phân Tích Món Ăn</h1>
            <p>Tải lên hoặc chụp ảnh món ăn, hệ thống AI sẽ tự động nhận diện tên món và cung cấp thông tin dinh dưỡng chi tiết.</p>
          </div>
        </section>

        {scanError && <div className="fs-alert error" role="alert"><i className="bi bi-exclamation-triangle-fill" />{scanError}</div>}

        <section className="fs-workspace">
          <article className="fs-panel fs-upload-panel">
            <div className="fs-upload-tabs">
              <button type="button" className={!cameraOpen ? 'active' : ''} onClick={() => fileInputRef.current?.click()}><i className="bi bi-upload" />Tải ảnh lên</button>
              <button type="button" className={cameraOpen ? 'active' : ''} onClick={openCamera}><i className="bi bi-camera-video" />Mở camera</button>
              {preview && <button type="button" className="fs-reset-button" onClick={reset} aria-label="Xóa ảnh"><i className="bi bi-trash3" /></button>}
            </div>
            <p className="fs-image-notice" role="note"><i className="bi bi-info-circle-fill" aria-hidden="true" />Lưu ý: Chỉ tải ảnh có món ăn rõ nét. Ảnh người, phong cảnh hoặc vật thể khác sẽ không được nhận diện chính xác.</p>
            <div className="fs-upload-grid">
              <div
                className={`fs-dropzone fs-upload-frame ${preview ? 'has-file' : ''}`}
                onDrop={handleDrop}
                onDragOver={(event) => event.preventDefault()}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                aria-label={preview ? 'Chọn ảnh khác' : 'Chọn hoặc kéo ảnh món ăn vào đây'}
                onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); fileInputRef.current?.click() } }}
              >
                {preview ? <>
                  <img className="fs-upload-frame-image" src={preview} alt="Ảnh món ăn đã chọn" />
                  {scanning && <div className="fs-scanning-overlay"><span className="fs-scan-ring" /><strong>AI đang phân tích ảnh...</strong></div>}
                </> : <>
                  <span className="fs-upload-cloud"><i className="bi bi-cloud-arrow-up" /></span>
                  <strong>Kéo và thả ảnh vào đây</strong><span>hoặc</span>
                  <span className="fs-choose-file">Chọn ảnh từ máy</span>
                  <small>Ảnh JPG, PNG, WEBP · ảnh lớn được tự tối ưu</small>
                </>}
              </div>
            </div>
            <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileChange} hidden />
            <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" onChange={(event) => { handleFileChange(event); setCameraOpen(false) }} hidden />
            <div className="fs-upload-actions">
              {preview && <button type="button" className="fs-button secondary" onClick={() => fileInputRef.current?.click()}><i className="bi bi-arrow-repeat" />Đổi ảnh</button>}
              <button type="button" className="fs-button primary" onClick={handleScan} disabled={!fileObj || scanning || preparingImage}>
                <i className={`bi ${scanning || preparingImage ? 'bi-hourglass-split' : 'bi-search'}`} />{preparingImage ? 'Đang xử lý ảnh...' : scanning ? 'Đang nhận diện...' : 'Nhận diện món ăn'}
              </button>
            </div>
          </article>

          <article className="fs-panel fs-top-results">
            <div className="fs-panel-heading"><h2><i className="bi bi-patch-check-fill" />Top 3 kết quả đáng tin cậy nhất</h2><span>AI đề xuất</span></div>
            {result?.manual ? <div className="fs-empty-ranking"><span><i className="bi bi-search" /></span><strong>Đã chọn từ thư viện món ăn</strong><p>Kết quả tra cứu thủ công đang hiển thị bên dưới.</p></div> : result?.predictions?.length ? <div className="fs-prediction-list">
              {result.predictions.slice(0, 3).map((prediction, index) => <button type="button" className={`fs-prediction ${selectedPred === index && result.recognized ? 'selected' : ''}`} key={prediction.slug || prediction.name} onClick={() => { if (result.recognized) { setSelectedPred(index); setSaveMsg(null); setPortionAmount(1); setUnitType('standard') } }} disabled={!result.recognized || prediction.unavailable || (result.unavailable && index === 0 && prediction.unavailable == null)}>
                <span className="fs-prediction-rank">{index + 1}</span>
                <span className="fs-prediction-info"><strong>{prediction.name}</strong><ConfidenceBar value={prediction.confidence} /></span>
                {selectedPred === index && result.recognized && <i className="bi bi-check-circle-fill fs-prediction-check" />}
              </button>)}
            </div> : <div className="fs-empty-ranking"><span><i className="bi bi-stars" /></span><strong>Chưa có kết quả nhận diện</strong><p>Tải ảnh món ăn để AI phân tích và xếp hạng các gợi ý phù hợp.</p></div>}
            <div className="fs-top-results-foot"><i className="bi bi-info-circle" />Độ tin cậy được tính theo mức độ phù hợp của hình ảnh.</div>
          </article>
        </section>

        <section className="fs-content-grid">
          <div className="fs-main-column">
            <article className="fs-panel fs-manual-search">
              <div className="fs-panel-heading"><div><h2><i className="bi bi-question-circle-fill" />Món ăn nhận diện chưa chính xác?</h2><p>Tra cứu và chọn món ăn từ thư viện NutriLens.</p></div></div>
              <form className="fs-manual-search-form" onSubmit={(event) => { event.preventDefault(); searchFoodLibrary(foodQuery) }}>
                <label className="fs-manual-search-input"><i className="bi bi-search" /><input type="search" value={foodQuery} onChange={(event) => { setFoodQuery(event.target.value); setHiddenFoodMatch(null); setReopenFeedback(null) }} placeholder="Nhập tên món cần tìm (ví dụ: Bún chả, Cơm tấm...)" aria-label="Tìm món ăn trong thư viện" /></label>
                <button className="fs-button primary" type="submit" disabled={foodSearchLoading}><i className={`bi ${foodSearchLoading ? 'bi-hourglass-split' : 'bi-search'}`} />{foodSearchLoading ? 'Đang tìm...' : 'Tìm kiếm'}</button>
              </form>
              {foodSearchError && <p className="fs-manual-search-error" role="alert">{foodSearchError}</p>}
              <div className="fs-quick-searches"><strong>{foodQuery ? 'Kết quả tìm kiếm:' : 'Gợi ý nhanh:'}</strong>{foodMatches.length ? foodMatches.map((food) => <button type="button" key={food.slug} onClick={() => selectManualFood(food)}>{food.name}{food.calories != null && <small>{roundN(food.calories, 0)} kcal</small>}</button>) : <span>{foodSearchLoading ? 'Đang tải món ăn...' : 'Không tìm thấy món ăn.'}</span>}</div>
              {foodQuery.trim() && !foodSearchLoading && hiddenFoodMatch && <div className="fs-hidden-food-match"><i className="bi bi-eye-slash-fill" /><span><strong>{hiddenFoodMatch.name}</strong> hiện đang bị ẩn trong hệ thống.</span>{!selectedUnavailable && <button type="button" className="fs-request-food-button" onClick={() => openReopenRequest(hiddenFoodMatch)}><i className="bi bi-chat-square-text-fill" />Đề nghị mở lại</button>}</div>}
              {foodQuery.trim() && !foodSearchLoading && foodMatches.length === 0 && !hiddenFoodMatch && <button type="button" className="fs-request-food-button fs-no-match-request" onClick={openFoodRequest}><i className="bi bi-patch-plus" />Yêu cầu bổ sung món ăn</button>}
            </article>

            {reopenFeedback && <div className="fs-alert success fs-reopen-success" role="status"><i className="bi bi-check-circle-fill" /><span>Đã gửi đề nghị mở lại món “{reopenFeedback.foodName}” đến Admin xem xét. Món ăn vẫn giữ trạng thái ẩn cho đến khi Admin chủ động kích hoạt lại.</span></div>}

            <article className="fs-panel fs-recognition-panel">
              <div className="fs-panel-heading"><h2><i className={`bi ${result?.recognized ? 'bi-check-circle-fill' : 'bi-camera-fill'}`} />Kết quả nhận diện</h2>{result?.recognized && <span className="fs-recognized-tag">{result.manual ? 'Tra cứu thủ công' : 'Đã xác nhận AI'}</span>}</div>
              {result?.recognized && selectedPrediction ? result.manual ? (
                <div className="fs-result-empty fs-manual-result">
                  <span className="fs-result-empty-icon"><i className="bi bi-stars" /></span>
                  <div>
                    <strong>{selectedPrediction.name}</strong>
                    <p>{selectedNutrition?.description || [
                      'Đã chọn từ thư viện NutriLens',
                      selectedNutrition?.servingSize ? `${selectedNutrition.servingSize}g` : null,
                      selectedNutrition?.calories != null ? `${roundN(selectedNutrition.calories)} kcal` : null,
                    ].filter(Boolean).join(' · ')}</p>
                  </div>
                </div>
              ) : (
                <div className="fs-recognition-result">
                  {recognitionImage && <img className="fs-result-image" src={recognitionImage} alt={selectedPrediction.name} onError={(event) => { event.currentTarget.style.display = 'none' }} />}
                  <div className="fs-result-copy">
                    <div className="fs-result-title"><h3>{selectedPrediction.name}</h3><span className="fs-vietnam-food">{selectedUnavailable ? 'Không khả dụng trong danh mục' : 'Món ăn Việt Nam'}</span></div>
                    {(selectedUnavailable || selectedNutrition?.description) && <p>{selectedUnavailable ? 'Món ăn không khả dụng trong danh mục. Bạn có thể chọn món khác hoặc gửi đề nghị để Admin xem xét lại món ăn này.' : selectedNutrition.description}</p>}
                    <ConfidenceBar value={selectedPrediction.confidence} />
                  </div>
                </div>
              ) : result ? <div className="fs-result-empty"><span className="fs-result-empty-icon"><i className="bi bi-exclamation-circle" /></span><div><strong>{result.message || 'Chưa nhận diện được món ăn'}</strong><p>{result.predictions?.length ? 'Hãy chọn lại ảnh rõ hơn hoặc kiểm tra các gợi ý bên cạnh.' : 'Hãy thử ảnh có ánh sáng tốt, nhìn rõ toàn bộ món ăn.'}</p></div></div> : <div className="fs-result-empty"><span className="fs-result-empty-icon"><i className="bi bi-stars" /></span><div><strong>Kết quả phân tích sẽ xuất hiện ở đây</strong><p>Chọn ảnh món ăn và bắt đầu nhận diện để xem tên món cùng độ tin cậy của AI.</p></div></div>}
            </article>

            <article className="fs-panel fs-nutrition-panel" id="fs-nutrition">
              <div className="fs-panel-heading"><div><h2><i className="bi bi-journal-medical" />Thông tin dinh dưỡng (ước tính)</h2><p>Giá trị dinh dưỡng thay đổi theo khẩu phần thực tế.</p></div></div>
              {result?.recognized && selectedNutrition ? <>
                <div className="fs-nutrition-controls">
                  <fieldset className="fs-meal-selector"><legend>Bữa ăn áp dụng</legend><div>{Object.entries(MEAL_LABELS).map(([value, label]) => <button type="button" key={value} className={mealType === value ? 'active' : ''} title={MEAL_START_HOURS[value] != null ? `${label} có thể chọn từ ${String(MEAL_START_HOURS[value]).padStart(2, '0')}:00` : undefined} disabled={isFutureMeal(date, value)} onClick={() => { setMealType(value); setSaveMsg(null) }}>{label}</button>)}</div></fieldset>
                  <label className="fs-nutrition-field"><span>Thời gian ghi nhận</span><input type="date" value={date} max={todayString()} onChange={(event) => {
                    const nextDate = event.target.value
                    setDate(nextDate)
                    if (mealType && isFutureMeal(nextDate, mealType)) {
                      setMealType('')
                      setSaveMsg({ type: 'error', text: 'Bữa ăn này chưa đến khung giờ ghi nhận.' })
                    } else setSaveMsg(null)
                  }} /></label>
                  <div className="fs-nutrition-field fs-portion-field">
                    <div className="fs-portion-top">
                      <span>Khẩu phần ăn</span>
                      <span className="fs-portion-equivalent">
                        {unitType === 'gram'
                          ? `≈ ${roundN(equivalentNaturalUnits, 1)} ${naturalUnit}`
                          : `≈ ${calculatedGrams}g`}
                      </span>
                    </div>
                    <div className="fs-portion-input-row">
                      <input
                        type="number"
                        className="fs-portion-number"
                        min={unitType === 'gram' ? 1 : 0.1}
                        max={unitType === 'gram' ? 5000 : 20}
                        step={unitType === 'gram' ? 10 : 0.25}
                        value={portionAmount}
                        onChange={(event) => setPortionAmount(event.target.value)}
                        placeholder={unitType === 'gram' ? 'Số g' : 'Số lượng'}
                      />
                      <select
                        className="fs-portion-unit-select"
                        value={unitType}
                        onChange={(event) => {
                          const nextUnit = event.target.value
                          setUnitType(nextUnit)
                          if (nextUnit === 'gram') {
                            setPortionAmount(calculatedGrams || standardPortionGrams)
                          } else {
                            const convertedAmount = Math.max(0.1, roundN(equivalentNaturalUnits, 1))
                            setPortionAmount(convertedAmount)
                          }
                        }}
                      >
                        <option value="standard">{naturalUnit.charAt(0).toUpperCase() + naturalUnit.slice(1)} (~{standardPortionGrams}g)</option>
                        <option value="gram">Gam (g)</option>
                      </select>
                    </div>
                    <div className="fs-portion-chips">
                      {unitType === 'standard' ? (
                        [0.5, 1, 1.5, 2].map((val) => (
                          <button
                            type="button"
                            key={val}
                            className={`fs-portion-chip ${Number(portionAmount) === val ? 'active' : ''}`}
                            onClick={() => setPortionAmount(val)}
                          >
                            {val} {naturalUnit}
                          </button>
                        ))
                      ) : (
                        [100, Math.round(standardPortionGrams * 0.5), standardPortionGrams, Math.round(standardPortionGrams * 1.5)]
                          .filter((val, idx, arr) => arr.indexOf(val) === idx)
                          .sort((a, b) => a - b)
                          .map((val) => (
                            <button
                              type="button"
                              key={val}
                              className={`fs-portion-chip ${Number(portionAmount) === val ? 'active' : ''}`}
                              onClick={() => setPortionAmount(val)}
                            >
                              {val}g
                            </button>
                          ))
                      )}
                    </div>
                  </div>
                </div>
                <p className="fs-meal-time-hint">Bữa sáng chọn từ 05:00, bữa trưa từ 11:00, bữa tối từ 17:00. Bữa ăn vặt không có khung giờ cố định.</p>
                <NutritionTable nutrition={selectedNutrition} servings={effectiveServings} />
                {selectedNutrition.fiber != null && <div className="fs-nutrition-note"><i className="bi bi-lightbulb-fill" /><span><strong>Đánh giá dinh dưỡng</strong>Món ăn cung cấp năng lượng và các nhóm chất theo khẩu phần đã chọn.</span></div>}
              </> : <div className="fs-nutrition-empty"><i className="bi bi-bar-chart-line" /><span>{selectedUnavailable || hiddenFoodMatch ? 'Thông tin dinh dưỡng chưa khả dụng. Bạn có thể chọn món khác hoặc gửi đề nghị để Admin xem xét lại món ăn này.' : result?.recognized ? 'Chưa có dữ liệu dinh dưỡng cho món này trong hệ thống.' : 'Nhận diện món ăn để xem calories, protein, carbohydrate và chất béo.'}</span></div>}
            </article>
            {saveMsg && <div className={`fs-alert ${saveMsg.type} fs-save-feedback`} role={saveMsg.type === 'error' ? 'alert' : 'status'}><i className={`bi ${saveMsg.type === 'error' ? 'bi-exclamation-triangle-fill' : 'bi-check-circle-fill'}`} />{saveMsg.text}</div>}
            {result?.recognized && (selectedNutrition || selectedUnavailable) && <div className="fs-nutrition-actions">
              {selectedUnavailable ? (
                <button type="button" className="fs-request-food-button" onClick={() => openReopenRequest(selectedHiddenFood, preview)}><i className="bi bi-chat-square-text-fill" />Đề nghị mở lại món ăn</button>
              ) : !result.manual && !hiddenFoodMatch && (
                <button type="button" className="fs-request-food-button" onClick={openFoodRequest}><i className="bi bi-patch-plus" />Yêu cầu bổ sung món ăn</button>
              )}
              {selectedNutrition && <button type="button" className="fs-button primary" onClick={handleAddLog} disabled={saving}><i className={`bi ${saving ? 'bi-hourglass-split' : 'bi-journal-plus'}`} />{saving ? 'Đang lưu...' : 'Thêm vào nhật ký bữa ăn'}</button>}
            </div>}

            <article className="fs-panel fs-recent-meals">
              <div className="fs-panel-heading"><div><h2><i className="bi bi-clock-history" />Nhật ký bữa ăn gần đây</h2><p>Các món bạn đã ghi nhận trong ngày {date.split('-').reverse().join('/')}</p></div><Link to={`/meal-diary?date=${date}`}>Xem chi tiết <i className="bi bi-arrow-right" /></Link></div>
              {logsLoading ? <div className="fs-log-empty"><span className="fs-mini-spinner" />Đang tải nhật ký...</div> : recentMeals.length ? <div className="fs-recent-list">
                {recentMeals.map((log) => <div className="fs-recent-item" key={log._id}>
                  <span className="fs-recent-thumb">{log.imageUrl ? <img src={resolveMediaUrl(log.imageUrl)} alt={log.foodName} onError={(event) => { event.currentTarget.style.display = 'none' }} /> : <i className="bi bi-egg-fried" />}</span>
                  <div><strong>{log.foodName}</strong><small>{MEAL_LABELS[log.mealType] || 'Bữa ăn'} · {log.servings || 1} khẩu phần</small></div>
                  <span className="fs-recent-kcal">{roundN((log.nutrition?.calories || 0) * (log.servings || 1))} kcal</span>
                </div>)}
              </div> : <div className="fs-log-empty"><i className="bi bi-journal-check" />Chưa có món ăn nào được ghi nhận trong ngày này.</div>}
            </article>
          </div>

          <aside className="fs-side-column">
            <article className="fs-panel fs-detail-panel">
              <div className="fs-panel-heading"><h2><i className="bi bi-info-square-fill" />Thông tin chi tiết</h2></div>
              <dl>
                <div><dt>Tên món ăn</dt><dd>{selectedPrediction?.name || selectedNutrition?.foodName || 'Chưa nhận diện'}</dd></div>
                {result?.manual ? <div><dt>Nguồn dữ liệu</dt><dd>Thư viện NutriLens</dd></div> : <div><dt>Độ tin cậy AI</dt><dd>{selectedPrediction ? `${roundN(selectedPrediction.confidence, 0)}%` : '—'}</dd></div>}
                <div><dt>Khẩu phần</dt><dd>{selectedNutrition ? `${standardPortionGrams}g / 1 ${naturalUnit}` : '—'}</dd></div>
                <div><dt>Loại bữa ăn</dt><dd>{result?.recognized ? MEAL_LABELS[mealType] || '—' : '—'}</dd></div>
              </dl>
              <div className="fs-data-source"><i className="bi bi-shield-check" />{selectedUnavailable ? 'Món ăn hiện đang bị ẩn trong danh mục.' : 'Thông tin được đối chiếu với cơ sở dữ liệu dinh dưỡng NutriLens.'}</div>
            </article>

            <article className="fs-panel fs-calorie-panel">
              <div className="fs-panel-heading"><h2><i className="bi bi-speedometer2" />Giá trị dinh dưỡng theo ngày</h2><span>ước tính</span></div>
              <div className="fs-calorie-summary">
                <div className="fs-calorie-ring" style={{ '--food-progress': `${calorieProgress}%` }}><span><strong>{roundN(dailyCalories, 0)}</strong><small>kcal</small><em>{calorieProgress}%</em></span></div>
                <p>Đã nạp trong ngày<strong>{roundN(dailyCalories, 0)} / {targetCalories.toLocaleString('vi-VN')} kcal</strong><small>{profile?.nutritionGoal?.calorieTarget ? 'Theo mục tiêu dinh dưỡng cá nhân' : 'Mục tiêu tham chiếu 2.000 kcal'}</small></p>
              </div>
              <div className="fs-calorie-progress"><i style={{ width: `${calorieProgress}%` }} /></div>
            </article>

            <div className="fs-encouragement"><span><i className="bi bi-heart-fill" /></span><p><strong>Bạn đang lựa chọn rất tốt!</strong>Hãy duy trì thói quen ghi nhận để theo dõi dinh dưỡng chính xác hơn.</p></div>
          </aside>
        </section>
          </>
        )}
      </main>
      <UserFooter />
      {reopenFood && <FoodReopenRequestModal food={reopenFood} submitting={reopenSubmitting} error={reopenError} onClose={() => setReopenFood(null)} onSubmit={handleSendReopenRequest} />}
      {cameraOpen && <div className="fs-camera-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeCamera() }}>
        <section className="fs-camera-modal" role="dialog" aria-modal="true" aria-labelledby="fs-camera-title">
          <header className="fs-camera-header">
            <span><i className="bi bi-camera-video-fill" /></span>
            <div><h2 id="fs-camera-title">Chụp ảnh món ăn</h2><p>Đặt món ăn trong khung hình rồi chụp để nhận diện.</p></div>
            <button type="button" onClick={closeCamera} aria-label="Đóng camera"><i className="bi bi-x-lg" /></button>
          </header>
          <div className="fs-camera-stage">
            <video ref={cameraVideoRef} autoPlay playsInline muted aria-label="Hình ảnh trực tiếp từ camera" />
            {!cameraError && <span className="fs-camera-frame" aria-hidden="true" />}
            {cameraLoading && <div className="fs-camera-state"><span className="fs-scan-ring" /><strong>Đang mở camera...</strong></div>}
            {cameraError && <div className="fs-camera-state fs-camera-error" role="alert"><i className="bi bi-camera-video-off-fill" /><strong>Không mở được camera trực tiếp</strong><p>{cameraError}</p></div>}
          </div>
          <div className="fs-camera-actions">
            <button type="button" className="fs-button secondary" onClick={() => { closeCamera(); window.setTimeout(() => fileInputRef.current?.click(), 0) }}><i className="bi bi-images" />Chọn ảnh có sẵn</button>
            <button type="button" className="fs-button primary" onClick={captureCameraImage} disabled={cameraLoading || Boolean(cameraError)}><i className="bi bi-camera-fill" />Chụp ảnh</button>
          </div>
          {cameraError && <button type="button" className="fs-camera-fallback" onClick={() => { closeCamera(); window.setTimeout(() => cameraInputRef.current?.click(), 0) }}><i className="bi bi-phone" />Thử camera của thiết bị</button>}
        </section>
      </div>}
    </div>
  )
}

