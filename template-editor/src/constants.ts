export const API_BASE_URL = 'http://localhost:3000'
export const N8N_WEBHOOK_URL = ''

export const CANVAS_WIDTH_PX = 794
export const CANVAS_HEIGHT_PX = 1123

export const FIELD_COLORS: Record<string, string> = {
  text: 'bg-blue-100 border-blue-400 text-blue-800',
  number: 'bg-green-100 border-green-400 text-green-800',
  date: 'bg-purple-100 border-purple-400 text-purple-800',
  amount: 'bg-yellow-100 border-yellow-400 text-yellow-800',
  table: 'bg-orange-100 border-orange-400 text-orange-800',
  barcode: 'bg-pink-100 border-pink-400 text-pink-800',
  qr: 'bg-indigo-100 border-indigo-400 text-indigo-800',
}

export const FIELD_COLORS_BORDER: Record<string, string> = {
  text: 'border-blue-400',
  number: 'border-green-400',
  date: 'border-purple-400',
  amount: 'border-yellow-400',
  table: 'border-orange-400',
  barcode: 'border-pink-400',
  qr: 'border-indigo-400',
}
