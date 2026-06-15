import { useRef, useState, useCallback } from 'react'
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { useTemplate } from '../hooks/useTemplate'
import { useDragFromSidebar } from '../hooks/useDragFromSidebar'
import { FieldDefinition } from '../types'
import Sidebar from './Sidebar/Sidebar'
import Canvas from './Canvas/Canvas'
import Inspector from './Inspector/Inspector'
import Toolbar from './Toolbar/Toolbar'
import Toast, { ToastMessage } from './Toast'

let toastId = 0

export default function EditorLayout() {
  const {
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
  } = useTemplate()

  const canvasRef = useRef<HTMLDivElement>(null)
  const [activeField, setActiveField] = useState<FieldDefinition | null>(null)
  const [toasts, setToasts] = useState<ToastMessage[]>([])

  const addToast = useCallback((type: ToastMessage['type'], message: string) => {
    const id = String(++toastId)
    setToasts((prev) => [...prev, { id, type, message }])
  }, [])

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const { handleDragStart, handleDragMove, handleDragEnd } = useDragFromSidebar({
    canvasRef,
    onDrop: useCallback(
      (field: FieldDefinition, x: number, y: number) => {
        addZone(field, x, y)
        addToast('success', `Zone « ${field.label} » ajoutée`)
      },
      [addZone, addToast]
    ),
  })

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    })
  )

  const onDndStart = useCallback(
    (event: any) => {
      setActiveField(event.active.data.current?.field as FieldDefinition | null)
      handleDragStart(event)
    },
    [handleDragStart]
  )

  const onDndEnd = useCallback(
    (event: any) => {
      handleDragEnd(event)
      setActiveField(null)
    },
    [handleDragEnd]
  )

  const handleReset = useCallback(() => {
    resetTemplate()
    addToast('info', 'Template réinitialisé')
  }, [resetTemplate, addToast])

  const handleSendSuccess = useCallback(() => {
    addToast('success', 'Template envoyé à n8n avec succès ! Réinitialisation...')
    setTimeout(() => resetTemplate(), 1500)
  }, [addToast, resetTemplate])

  return (
    <div className="flex flex-col h-screen bg-gradient-to-br from-gray-50 to-gray-100 selection:bg-blue-200">
      <Toolbar
        zones={zones}
        backgroundImage={backgroundImage}
        backgroundOpacity={backgroundOpacity}
        imageWidth={imageWidth}
        imageHeight={imageHeight}
        onBackgroundUpload={handleBackgroundUpload}
        onClearBackground={clearBackground}
        onBackgroundOpacityChange={setBackgroundOpacity}
        onReset={handleReset}
        onSendSuccess={handleSendSuccess}
        onToast={addToast}
      />
      <DndContext
        sensors={sensors}
        onDragStart={onDndStart}
        onDragMove={handleDragMove}
        onDragEnd={onDndEnd}
      >
        <div className="flex flex-1 overflow-hidden">
          <Sidebar />
          <Canvas
            canvasRef={canvasRef}
            zones={zones}
            selectedZoneId={selectedZoneId}
            backgroundImage={backgroundImage}
            backgroundOpacity={backgroundOpacity}
            onSelectZone={selectZone}
            onUpdateZone={updateZone}
            onRemoveZone={removeZone}
          />
          <Inspector
            zone={selectedZone}
            onUpdate={(updates) =>
              selectedZone && updateZone(selectedZone.id, updates)
            }
            onRemove={() => {
              if (selectedZone) {
                removeZone(selectedZone.id)
                addToast('info', 'Zone supprimée')
              }
            }}
          />
        </div>
        <DragOverlay>
          {activeField && (
            <div className="bg-blue-600 text-white px-3 py-1.5 rounded text-sm shadow-lg whitespace-nowrap opacity-90">
              {activeField.label}
            </div>
          )}
        </DragOverlay>
      </DndContext>
      <Toast toasts={toasts} onRemove={removeToast} />
    </div>
  )
}
