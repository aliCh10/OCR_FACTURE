import { useState, useCallback } from 'react'
import { v4 as uuidv4 } from 'uuid'
import { Zone, FieldDefinition, FieldType } from '../types'
import { clamp } from '../utils/a4'

export function useTemplate() {
  const [zones, setZones] = useState<Zone[]>([])
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null)
  const [backgroundImage, setBackgroundImage] = useState<string | null>(null)
  const [backgroundOpacity, setBackgroundOpacity] = useState<number>(50)
  const [imageWidth, setImageWidth] = useState<number>(1240)
  const [imageHeight, setImageHeight] = useState<number>(1754)

  const addZone = useCallback((fieldDef: FieldDefinition, x: number, y: number) => {
    const zone: Zone = {
      id: uuidv4(),
      fieldName: fieldDef.name,
      fieldType: fieldDef.fieldType,
      x: clamp(x - fieldDef.defaultWidth / 2, 0, 100 - fieldDef.defaultWidth),
      y: clamp(y - fieldDef.defaultHeight / 2, 0, 100 - fieldDef.defaultHeight),
      width: fieldDef.defaultWidth,
      height: fieldDef.defaultHeight,
      required: false,
    }
    setZones(prev => [...prev, zone])
    setSelectedZoneId(zone.id)
  }, [])

  const updateZone = useCallback((id: string, updates: Partial<Zone>) => {
    setZones(prev => prev.map(z => (z.id === id ? { ...z, ...updates } : z)))
  }, [])

  const removeZone = useCallback((id: string) => {
    setZones(prev => prev.filter(z => z.id !== id))
    setSelectedZoneId(prev => (prev === id ? null : prev))
  }, [])

  const selectZone = useCallback((id: string | null) => {
    setSelectedZoneId(id)
  }, [])

  const handleBackgroundUpload = useCallback((dataUrl: string, w?: number, h?: number) => {
    setBackgroundImage(dataUrl)
    if (w && h) {
      setImageWidth(w)
      setImageHeight(h)
    }
  }, [])

  const clearBackground = useCallback(() => {
    setBackgroundImage(null)
  }, [])

  const importTemplate = useCallback((json: string) => {
    try {
      const data = JSON.parse(json)
      if (data.zones && Array.isArray(data.zones)) {
        setZones(
          data.zones.map((z: any) => ({
            id: z.id || uuidv4(),
            fieldName: z.fieldName || '',
            fieldType: (z.fieldType as FieldType) || 'text',
            x: z.x ?? 0,
            y: z.y ?? 0,
            width: z.width ?? 20,
            height: z.height ?? 4,
            required: z.required ?? false,
            prompt: z.prompt,
            fields: z.fields,
          }))
        )
        if (typeof data.backgroundOpacity === 'number') {
          setBackgroundOpacity(data.backgroundOpacity)
        }
        setSelectedZoneId(null)
      }
    } catch {
      console.error('Invalid template JSON')
    }
  }, [])

  const resetTemplate = useCallback(() => {
    setZones([])
    setSelectedZoneId(null)
    setBackgroundImage(null)
    setBackgroundOpacity(50)
  }, [])

  const selectedZone = zones.find(z => z.id === selectedZoneId) || null

  return {
    zones,
    selectedZoneId,
    selectedZone,
    backgroundImage,
    backgroundOpacity,
    setBackgroundOpacity,
    imageWidth,
    imageHeight,
    addZone,
    updateZone,
    removeZone,
    selectZone,
    handleBackgroundUpload,
    clearBackground,
    importTemplate,
    resetTemplate,
  }
}
