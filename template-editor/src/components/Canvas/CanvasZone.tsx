import { Rnd } from 'react-rnd'
import { Zone } from '../../types'
import { CANVAS_WIDTH_PX, CANVAS_HEIGHT_PX, FIELD_COLORS_BORDER } from '../../constants'
import { clamp } from '../../utils/a4'

interface CanvasZoneProps {
  zone: Zone
  isSelected: boolean
  onSelect: () => void
  onUpdate: (updates: Partial<Zone>) => void
  onRemove: () => void
}

export default function CanvasZone({
  zone,
  isSelected,
  onSelect,
  onUpdate,
  onRemove,
}: CanvasZoneProps) {
  const xPx = (zone.x / 100) * CANVAS_WIDTH_PX
  const yPx = (zone.y / 100) * CANVAS_HEIGHT_PX
  const wPx = (zone.width / 100) * CANVAS_WIDTH_PX
  const hPx = (zone.height / 100) * CANVAS_HEIGHT_PX

  const borderColor = FIELD_COLORS_BORDER[zone.fieldType] || 'border-blue-400'

  return (
    <Rnd
      position={{ x: xPx, y: yPx }}
      size={{ width: wPx, height: hPx }}
      onDragStop={(_e, d) => {
        onUpdate({
          x: clamp((d.x / CANVAS_WIDTH_PX) * 100, 0, 100),
          y: clamp((d.y / CANVAS_HEIGHT_PX) * 100, 0, 100),
        })
      }}
      onResizeStop={(_e, _dir, ref, _delta, pos) => {
        const newW = parseInt(ref.style.width)
        const newH = parseInt(ref.style.height)
        onUpdate({
          x: clamp((pos.x / CANVAS_WIDTH_PX) * 100, 0, 100),
          y: clamp((pos.y / CANVAS_HEIGHT_PX) * 100, 0, 100),
          width: clamp((newW / CANVAS_WIDTH_PX) * 100, 1, 100),
          height: clamp((newH / CANVAS_HEIGHT_PX) * 100, 1, 100),
        })
      }}
      bounds="parent"
      minWidth={30}
      minHeight={20}
      className={`absolute border-2 rounded ${borderColor} ${
        isSelected ? 'z-10 ring-2 ring-blue-500 ring-offset-1' : 'z-0'
      }`}
      enableResizing={isSelected}
    >
      <div
        onClick={(e) => {
          e.stopPropagation()
          onSelect()
        }}
        className="w-full h-full flex items-center justify-between px-2 bg-white/90 text-xs cursor-pointer overflow-hidden"
      >
        <span className="truncate font-medium text-gray-700 min-w-0">
          {zone.fieldType}
        </span>
        {isSelected && (
          <button
            onClick={(e) => {
              e.stopPropagation()
              onRemove()
            }}
            className="ml-1 flex-shrink-0 w-5 h-5 flex items-center justify-center rounded-full bg-red-500 text-white hover:bg-red-600 text-xs leading-none"
            title="Supprimer la zone"
          >
            ×
          </button>
        )}
      </div>
    </Rnd>
  )
}
