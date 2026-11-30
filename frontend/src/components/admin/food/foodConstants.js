import axiosInstance from '../../../api/axiosInstance'

export const DEFAULT_FOOD_GROUPS = [
  'Cơm & Xôi',
  'Bún, Mì & Phở',
  'Bánh mì & Sandwich',
  'Bánh truyền thống & Dimsum',
  'Món thịt, cá & Hải sản',
  'Canh, Cháo & Súp',
  'Rau, Gỏi & Salad',
  'Ăn vặt & Đường phố',
  'Tráng miệng & Chè',
  'Đồ uống & Giải khát',
  'Khác',
]

export const SERVING_PRESETS = [
  { label: '1 Tô tiêu chuẩn - Phở/Bún nước (650g)', value: '650' },
  { label: '1 Dĩa tiêu chuẩn - Cơm tấm/Cơm sườn (450g)', value: '450' },
  { label: '1 Mẹt - Bún đậu mắm tôm (450g)', value: '450' },
  { label: '1 Ổ - Bánh mì (180g)', value: '180' },
  { label: '1 Gói - Xôi (250g)', value: '250' },
  { label: '1 Phần - Món mặn/Thịt kho/Gà nướng (250g)', value: '250' },
  { label: '1 Tô vừa - Canh/Cháo/Súp (500g)', value: '500' },
  { label: '1 Cái lớn - Bánh xèo/Bánh chưng (300g)', value: '300' },
  { label: '1 Cái vừa - Bánh giò/Bánh bao (200g)', value: '200' },
  { label: '1 Cuốn - Gỏi cuốn/Chả giò (60g)', value: '60' },
  { label: '1 Chén - Cơm trắng/Chè (150g)', value: '150' },
  { label: '100g (Chuẩn tra cứu Viện Dinh Dưỡng)', value: '100' },
]

export const GROUP_DEFAULT_SERVING = {
  'Bún, Mì & Phở': '650',
  'Cơm & Xôi': '450',
  'Bánh mì & Sandwich': '180',
  'Món thịt, cá & Hải sản': '250',
  'Canh, Cháo & Súp': '500',
  'Rau, Gỏi & Salad': '250',
  'Ăn vặt & Đường phố': '200',
  'Bánh truyền thống & Dimsum': '250',
  'Tráng miệng & Chè': '250',
  'Đồ uống & Giải khát': '350',
}

export const PAGE_SIZE = 10

export const EMPTY_FORM = {
  name: '',
  foodGroup: '',
  servingLabel: '',
  calories: '',
  protein: '',
  fat: '',
  carbs: '',
  servingSize: '100',
  imageUrl: '',
  description: '',
}

export function getImageUrl(url) {
  if (!url) return ''
  if (/^(https?:|data:|blob:)/i.test(url)) return url
  const base = axiosInstance.defaults?.baseURL || ''
  return `${base.replace(/\/api\/?$/, '')}${url}`
}

export function validate(form) {
  const errors = {}
  if (!form.name.trim()) errors.name = 'Tên món ăn không được để trống'
  for (const f of ['calories', 'protein', 'fat', 'carbs']) {
    const v = Number(form[f])
    if (form[f] === '' || !Number.isFinite(v) || v < 0) errors[f] = 'Phải là số ≥ 0'
  }
  const sv = Number(form.servingSize)
  if (!Number.isFinite(sv) || sv <= 0) errors.servingSize = 'Phải là số dương'
  return errors
}

export function calcServingKcal(form) {
  const sv = parseFloat(form.servingSize)
  const cal = parseFloat(form.calories)
  if (!sv || sv <= 0 || !cal || cal < 0) return null
  return Math.round((cal * sv) / 100)
}

export function calcServingNutrients(form) {
  const sv = parseFloat(form.servingSize)
  if (!sv || sv <= 0) return null
  const cal = parseFloat(form.calories)
  const pro = parseFloat(form.protein)
  const carb = parseFloat(form.carbs)
  const fat = parseFloat(form.fat)
  const factor = sv / 100
  return {
    calories: cal ? Math.round(cal * factor) : 0,
    protein: pro ? Math.round(pro * factor * 10) / 10 : 0,
    carbs: carb ? Math.round(carb * factor * 10) / 10 : 0,
    fat: fat ? Math.round(fat * factor * 10) / 10 : 0,
  }
}

export function nutrientPercent(form) {
  const p = parseFloat(form.protein) || 0
  const c = parseFloat(form.carbs) || 0
  const f = parseFloat(form.fat) || 0
  const total = p * 4 + c * 4 + f * 9
  if (!total) return { p: 0, c: 0, f: 0 }
  return {
    p: Math.round(((p * 4) / total) * 100),
    c: Math.round(((c * 4) / total) * 100),
    f: Math.round(((f * 9) / total) * 100),
  }
}
