import { useDraggable } from '@dnd-kit/core'
import { FieldDefinition } from '../../types'
import { FIELD_COLORS } from '../../constants'

interface SidebarFieldProps {
  field: FieldDefinition
}

const fieldIcons: Record<string, string> = {
  text: 'Aa',
  number: '#',
  date: '📅',
  amount: '€',
  table: '⊞',
  barcode: '▌▌',
  qr: '▣',
}

export default function SidebarField({ field }: SidebarFieldProps) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `field-${field.name}`,
    data: { field },
  })

  const colorClasses =
    FIELD_COLORS[field.fieldType] || 'bg-gray-100 border-gray-300 text-gray-700'

  const style = transform
    ? {
        transform: `translate(${transform.x}px, ${transform.y}px)`,
      }
    : undefined

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      style={style}
      className={`flex items-center gap-2.5 p-2.5 rounded-lg border cursor-grab active:cursor-grabbing text-xs font-medium transition-all duration-150 select-none hover:shadow-md hover:scale-[1.02] active:scale-[0.98] ${colorClasses} ${
        isDragging ? 'opacity-50 shadow-lg' : ''
      }`}
    >
      <span className="w-6 h-6 flex items-center justify-center rounded-md bg-white/50 text-[10px] font-bold">
        {fieldIcons[field.fieldType] || '?'}
      </span>
      <span>{field.label}</span>
    </div>
  )
}
