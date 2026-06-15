interface CanvasDropOverlayProps {
  isOver: boolean
}

export default function CanvasDropOverlay({ isOver }: CanvasDropOverlayProps) {
  if (!isOver) return null
  return (
    <div className="absolute inset-0 bg-blue-50/30 border-2 border-dashed border-blue-400 pointer-events-none z-50" />
  )
}
