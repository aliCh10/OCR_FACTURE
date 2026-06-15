import { useDraggable } from '@dnd-kit/core'
import { FieldDefinition } from '../../types'
import { FIELD_COLORS } from '../../constants'

interface SidebarFieldProps {
  field: FieldDefinition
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
      className={`p-2 rounded border cursor-grab active:cursor-grabbing text-xs font-medium transition-shadow select-none ${colorClasses} ${
        isDragging ? 'opacity-50' : 'hover:shadow-sm'
      }`}
    >
      {field.label}
    </div>
  )
}
