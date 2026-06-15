import { Zone, FieldType } from '../../types'
import { clamp } from '../../utils/a4'
import InspectorField from './InspectorField'

interface InspectorProps {
  zone: Zone | null
  onUpdate: (updates: Partial<Zone>) => void
  onRemove: () => void
}

const typeOptions: { value: FieldType; label: string }[] = [
  { value: 'text', label: 'Texte' },
  { value: 'number', label: 'Nombre' },
  { value: 'date', label: 'Date' },
  { value: 'amount', label: 'Montant' },
  { value: 'table', label: 'Tableau' },
  { value: 'barcode', label: 'Code-barres' },
  { value: 'qr', label: 'QR Code' },
]

export default function Inspector({ zone, onUpdate, onRemove }: InspectorProps) {
  if (!zone) {
    return (
      <div className="w-72 bg-white border-l border-gray-200 p-6 flex-shrink-0">
        <div className="text-gray-300 text-center mt-12 space-y-2">
          <svg className="w-10 h-10 mx-auto opacity-40" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9.53 16.122a3 3 0 00-5.78 1.128 2.25 2.25 0 01-2.4 2.245 4.5 4.5 0 008.4-2.245c0-.399-.078-.78-.22-1.128zm0 0a15.998 15.998 0 003.388-1.62m-5.043-.025a15.994 15.994 0 011.622-3.395m3.42 3.42a15.995 15.995 0 004.764-4.648l3.876-5.814a1.151 1.151 0 00-1.597-1.597L14.146 6.32a15.996 15.996 0 00-4.649 4.763m3.42 3.42a6.776 6.776 0 00-3.42-3.42" />
          </svg>
          <p className="text-sm text-gray-400">
            Sélectionnez une zone<br />
            pour éditer ses propriétés
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="w-72 bg-white border-l border-gray-200 flex-shrink-0 overflow-y-auto">
      <div className="p-4 border-b border-gray-100">
        <h2 className="text-sm font-bold text-gray-800">Propriétés</h2>
      </div>

      <div className="p-4 space-y-4">
        <section>
          <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Type</h3>
          <select
            value={zone.fieldType}
            onChange={(e) => onUpdate({ fieldType: e.target.value as FieldType })}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-shadow bg-white"
          >
            {typeOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </section>

        <section>
          <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Position</h3>
          <div className="grid grid-cols-2 gap-2">
            <InspectorField label="X (%)">
              <input
                type="number"
                value={Math.round(zone.x * 10) / 10}
                onChange={(e) =>
                  onUpdate({ x: clamp(parseFloat(e.target.value) || 0, 0, 100) })
                }
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-shadow"
                min={0}
                max={100}
                step={0.5}
              />
            </InspectorField>
            <InspectorField label="Y (%)">
              <input
                type="number"
                value={Math.round(zone.y * 10) / 10}
                onChange={(e) =>
                  onUpdate({ y: clamp(parseFloat(e.target.value) || 0, 0, 100) })
                }
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-shadow"
                min={0}
                max={100}
                step={0.5}
              />
            </InspectorField>
          </div>
        </section>

        <section>
          <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Taille</h3>
          <div className="grid grid-cols-2 gap-2">
            <InspectorField label="Largeur (%)">
              <input
                type="number"
                value={Math.round(zone.width * 10) / 10}
                onChange={(e) =>
                  onUpdate({ width: clamp(parseFloat(e.target.value) || 1, 1, 100) })
                }
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-shadow"
                min={1}
                max={100}
                step={0.5}
              />
            </InspectorField>
            <InspectorField label="Hauteur (%)">
              <input
                type="number"
                value={Math.round(zone.height * 10) / 10}
                onChange={(e) =>
                  onUpdate({ height: clamp(parseFloat(e.target.value) || 1, 1, 100) })
                }
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-shadow"
                min={1}
                max={100}
                step={0.5}
              />
            </InspectorField>
          </div>
        </section>

        <section>
          <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Prompt</h3>
          <textarea
            value={zone.prompt || ''}
            onChange={(e) => onUpdate({ prompt: e.target.value })}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm h-20 resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-shadow"
            placeholder="Instructions pour l'extraction..."
          />
        </section>

        <button
          onClick={onRemove}
          className="w-full inline-flex items-center justify-center gap-2 bg-red-500 hover:bg-red-600 text-white rounded-lg px-4 py-2.5 text-sm font-medium transition-all duration-150 hover:shadow-md active:scale-[0.97]"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
          Supprimer la zone
        </button>
      </div>
    </div>
  )
}
