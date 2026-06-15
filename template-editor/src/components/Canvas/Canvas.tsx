import { useCallback } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { Zone } from '../../types'
import { CANVAS_WIDTH_PX, CANVAS_HEIGHT_PX } from '../../constants'
import CanvasZone from './CanvasZone'
import CanvasDropOverlay from './CanvasDropOverlay'

interface CanvasProps {
  canvasRef: React.MutableRefObject<HTMLDivElement | null>
  zones: Zone[]
  selectedZoneId: string | null
  backgroundImage: string | null
  backgroundOpacity: number
  onSelectZone: (id: string | null) => void
  onUpdateZone: (id: string, updates: Partial<Zone>) => void
  onRemoveZone: (id: string) => void
}

export default function Canvas({
  canvasRef,
  zones,
  selectedZoneId,
  backgroundImage,
  backgroundOpacity,
  onSelectZone,
  onUpdateZone,
  onRemoveZone,
}: CanvasProps) {
  const { setNodeRef, isOver } = useDroppable({ id: 'canvas-drop-target' })

  const setCombinedRef = useCallback(
    (node: HTMLDivElement | null) => {
      setNodeRef(node)
      canvasRef.current = node
    },
    [setNodeRef, canvasRef]
  )

  return (
    <div className="flex-1 flex items-start justify-center overflow-auto p-6 bg-gradient-to-br from-gray-200 to-gray-300">
      {!backgroundImage && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="text-center text-gray-300">
            <svg className="w-16 h-16 mx-auto mb-3 opacity-50" fill="none" stroke="currentColor" strokeWidth={1} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <p className="text-sm font-medium">Importer une facture</p>
            <p className="text-xs mt-1">pour commencer</p>
          </div>
        </div>
      )}

      <div
        ref={setCombinedRef}
        className={`relative bg-white rounded-sm overflow-hidden transition-all duration-200 ${
          isOver ? 'ring-2 ring-blue-400 shadow-2xl' : 'shadow-xl'
        }`}
        style={{
          width: CANVAS_WIDTH_PX,
          height: CANVAS_HEIGHT_PX,
          backgroundImage: !backgroundImage
            ? 'radial-gradient(circle, #e5e7eb 1px, transparent 1px)'
            : undefined,
          backgroundSize: '20px 20px',
        }}
        onClick={() => onSelectZone(null)}
      >
        {backgroundImage && (
          <div
            className="absolute inset-0 pointer-events-none select-none"
            style={{
              backgroundImage: `url(${backgroundImage})`,
              backgroundSize: 'contain',
              backgroundPosition: 'center',
              backgroundRepeat: 'no-repeat',
              opacity: backgroundOpacity / 100,
            }}
          />
        )}
        <CanvasDropOverlay isOver={isOver} />
        {zones.map((zone) => (
          <CanvasZone
            key={zone.id}
            zone={zone}
            isSelected={zone.id === selectedZoneId}
            onSelect={() => onSelectZone(zone.id)}
            onUpdate={(updates) => onUpdateZone(zone.id, updates)}
            onRemove={() => onRemoveZone(zone.id)}
          />
        ))}
      </div>
    </div>
  )
}
