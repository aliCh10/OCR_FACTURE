import { Template, Zone } from '../types'

export function exportTemplateJSON(zones: Zone[], imageWidth: number, imageHeight: number, backgroundOpacity: number): string {
  const template: Template = {
    version: '1.0',
    imageWidth,
    imageHeight,
    zones: zones.map(({ id, fieldName, fieldType, x, y, width, height, required, prompt, fields }) => ({
      id,
      fieldName,
      fieldType,
      x,
      y,
      width,
      height,
      required,
      prompt,
      fields,
      xPx: Math.round((x / 100) * imageWidth),
      yPx: Math.round((y / 100) * imageHeight),
      widthPx: Math.round((width / 100) * imageWidth),
      heightPx: Math.round((height / 100) * imageHeight),
    })),
    backgroundOpacity,
  }
  return JSON.stringify(template, null, 2)
}

export function downloadJSON(json: string, filename: string = 'template.json'): void {
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
