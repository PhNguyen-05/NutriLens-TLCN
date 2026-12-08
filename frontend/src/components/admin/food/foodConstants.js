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
  { id: 'pho-bowl', label: '1 Tô - Phở bò (450g)', value: '450' },
  { id: 'com-tam-plate', label: '1 Đĩa - Cơm tấm (450g)', value: '450' },
  { id: 'bun-dau-tray', label: '1 Mẹt - Bún đậu mắm tôm (650g)', value: '650' },
  { id: 'bun-bo-bowl', label: '1 Tô - Bún bò Huế (650g)', value: '650' },
  { id: 'banh-mi-loaf', label: '1 Ổ - Bánh mì thập cẩm (180g)', value: '180' },
  { id: 'banh-mi-chao-portion', label: '1 Phần - Bánh mì chảo (335g)', value: '335' },
  { id: 'banh-trang-tron-portion', label: '1 Phần - Bánh tráng trộn (158,5g)', value: '158.5' },
  { id: 'xoi-250', label: '1 Gói - Xôi (250g)', value: '250' },
  { id: 'savory-250', label: '1 Phần - Món mặn/Thịt kho/Gà nướng (250g)', value: '250' },
  { id: 'soup-500', label: '1 Tô vừa - Canh/Cháo/Súp (500g)', value: '500' },
  { id: 'cake-300', label: '1 Cái lớn - Bánh xèo/Bánh chưng (300g)', value: '300' },
  { id: 'cake-200', label: '1 Cái vừa - Bánh giò/Bánh bao (200g)', value: '200' },
  { id: 'roll-60', label: '1 Cuốn - Gỏi cuốn/Chả giò (60g)', value: '60' },
  { id: 'sweet-150', label: '1 Chén - Cơm trắng/Chè (150g)', value: '150' },
  { id: 'reference-100', label: '100g (Chuẩn tra cứu Viện Dinh Dưỡng)', value: '100' },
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

const FOOD_SERVING_SIZE_OVERRIDES = {
  pho: { servingSize: 450, presetId: 'pho-bowl', legacySizes: [100, 500, 650] },
  'com-tam': { servingSize: 450, presetId: 'com-tam-plate', legacySizes: [100, 400] },
  'bun-dau-mam-tom': { servingSize: 650, presetId: 'bun-dau-tray', legacySizes: [100, 350, 450] },
  'bun-bo-hue': { servingSize: 650, presetId: 'bun-bo-bowl', legacySizes: [100, 450] },
  'banh-trang-tron': { servingSize: 158.5, presetId: 'banh-trang-tron-portion', legacySizes: [100, 200] },
  'banh-mi-chao': { servingSize: 335, presetId: 'banh-mi-chao-portion', legacySizes: [100, 350] },
  'banh-mi': { servingSize: 180, presetId: 'banh-mi-loaf', legacySizes: [100, 200] },
  'banh-mi-thap-cam': { servingSize: 180, presetId: 'banh-mi-loaf', legacySizes: [100, 200] },
}

export function getFoodServingSizeOverride(food) {
  const override = FOOD_SERVING_SIZE_OVERRIDES[food?.slug]
  if (!override) return null

  const currentSize = Number(food?.servingSize)
  if (currentSize === override.servingSize || override.legacySizes.includes(currentSize)) {
    return override.servingSize
  }
  return null
}

export function getFoodServingPresetId(food) {
  return getFoodServingSizeOverride(food) == null
    ? null
    : FOOD_SERVING_SIZE_OVERRIDES[food?.slug].presetId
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
