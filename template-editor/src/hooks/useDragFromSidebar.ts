import { useRef, useCallback } from 'react'
import { DragStartEvent, DragMoveEvent, DragEndEvent } from '@dnd-kit/core'
import { FieldDefinition } from '../types'

interface DragFromSidebarOptions {
  canvasRef: React.RefObject<HTMLDivElement>
  onDrop: (field: FieldDefinition, x: number, y: number) => void
}

export function useDragFromSidebar({ canvasRef, onDrop }: DragFromSidebarOptions) {
  const lastPointerPos = useRef({ x: 0, y: 0 })

  const handleDragStart = useCallback((_event: DragStartEvent) => {}, [])

  const handleDragMove = useCallback((event: DragMoveEvent) => {
    const e = event.activatorEvent
    if ('clientX' in e) {
      lastPointerPos.current = {
        x: (e as PointerEvent).clientX,
        y: (e as PointerEvent).clientY,
      }
    }
  }, [])

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event
      if (over?.id === 'canvas-drop-target' && canvasRef.current) {
        const fieldDef = active.data.current?.field as FieldDefinition
        if (!fieldDef) return

        const rect = canvasRef.current.getBoundingClientRect()
        const x = ((lastPointerPos.current.x - rect.left) / rect.width) * 100
        const y = ((lastPointerPos.current.y - rect.top) / rect.height) * 100

        onDrop(
          fieldDef,
          Math.min(Math.max(x, 0), 100),
          Math.min(Math.max(y, 0), 100)
        )
      }
    },
    [canvasRef, onDrop]
  )

  return { handleDragStart, handleDragMove, handleDragEnd }
}
