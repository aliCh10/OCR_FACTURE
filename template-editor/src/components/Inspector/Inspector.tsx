import { Zone, FieldType } from '../../types'
import { clamp } from '../../utils/a4'
import InspectorField from './InspectorField'

interface InspectorProps {
  zone: Zone | null
  onUpdate: (updates: Partial<Zone>) => void
  onRemove: () => void
}

export default function Inspector({ zone, onUpdate, onRemove }: InspectorProps) {
  if (!zone) {
    return (
      <div className="w-72 bg-white border-l border-gray-200 p-4 flex-shrink-0">
        <p className="text-gray-400 text-sm text-center mt-8">
          Sélectionnez une zone<br />
          pour éditer ses propriétés
        </p>
      </div>
    )
  }

  return (
    <div className="w-72 bg-white border-l border-gray-200 p-4 overflow-y-auto flex-shrink-0">
      <h2 className="text-lg font-semibold text-gray-800 mb-4">Propriétés</h2>

      <InspectorField label="Type">
        <select
          value={zone.fieldType}
          onChange={(e) => onUpdate({ fieldType: e.target.value as FieldType })}
          className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
        >
          <option value="text">Texte</option>
          <option value="number">Nombre</option>
          <option value="date">Date</option>
          <option value="amount">Montant</option>
          <option value="table">Tableau</option>
          <option value="barcode">Code-barres</option>
          <option value="qr">QR Code</option>
        </select>
      </InspectorField>

      <div className="grid grid-cols-2 gap-2">
        <InspectorField label="X (%)">
          <input
            type="number"
            value={Math.round(zone.x * 10) / 10}
            onChange={(e) =>
              onUpdate({ x: clamp(parseFloat(e.target.value) || 0, 0, 100) })
            }
            className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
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
            className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
            min={0}
            max={100}
            step={0.5}
          />
        </InspectorField>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <InspectorField label="Largeur (%)">
          <input
            type="number"
            value={Math.round(zone.width * 10) / 10}
            onChange={(e) =>
              onUpdate({
                width: clamp(parseFloat(e.target.value) || 1, 1, 100),
              })
            }
            className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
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
              onUpdate({
                height: clamp(parseFloat(e.target.value) || 1, 1, 100),
              })
            }
            className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
            min={1}
            max={100}
            step={0.5}
          />
        </InspectorField>
      </div>

      <InspectorField label="Prompt">
        <textarea
          value={zone.prompt || ''}
          onChange={(e) => onUpdate({ prompt: e.target.value })}
          className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm h-20 resize-none focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
          placeholder="Instructions pour l'extraction..."
        />
      </InspectorField>

      <InspectorField label="Champs à extraire">
        <input
          type="text"
          value={zone.fields || ''}
          onChange={(e) => onUpdate({ fields: e.target.value })}
          className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
          placeholder="client_nom, client_adresse, ..."
        />
      </InspectorField>

      <button
        onClick={onRemove}
        className="w-full mt-4 bg-red-500 hover:bg-red-600 text-white rounded px-3 py-2 text-sm font-medium transition-colors"
      >
        Supprimer la zone
      </button>
    </div>
  )
}
