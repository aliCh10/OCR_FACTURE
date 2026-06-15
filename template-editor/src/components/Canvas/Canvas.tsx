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
    <div className="flex-1 flex items-start justify-center overflow-auto p-4 bg-gray-200">
      <div
        ref={setCombinedRef}
        className={`relative bg-white shadow-xl transition-shadow ${
          isOver ? 'shadow-2xl ring-2 ring-blue-400' : ''
        }`}
        style={{ width: CANVAS_WIDTH_PX, height: CANVAS_HEIGHT_PX }}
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
