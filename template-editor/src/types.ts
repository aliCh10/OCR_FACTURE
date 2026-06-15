export type FieldType = 'text' | 'number' | 'date' | 'amount' | 'table' | 'barcode' | 'qr'

export interface Zone {
  id: string
  fieldName: string
  fieldType: FieldType
  x: number
  y: number
  width: number
  height: number
  required: boolean
  prompt?: string
  fields?: string
}

export interface FieldDefinition {
  name: string
  label: string
  fieldType: FieldType
  defaultWidth: number
  defaultHeight: number
}

export interface Template {
  version: string
  imageWidth: number
  imageHeight: number
  zones: Zone[]
  backgroundOpacity: number
}


