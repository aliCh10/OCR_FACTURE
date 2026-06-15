import { defaultFields } from '../../data/defaultFields'
import SidebarField from './SidebarField'

export default function Sidebar() {
  return (
    <div className="w-60 bg-white border-r border-gray-200 p-3 overflow-y-auto flex-shrink-0">
      <h3 className="text-sm font-semibold text-gray-800 mb-3">
        Sections disponibles
      </h3>
      <p className="text-xs text-gray-400 mb-3">
        Glissez une section sur la page A4
      </p>
      <div className="space-y-2">
        {defaultFields.map((field) => (
          <SidebarField key={field.name} field={field} />
        ))}
      </div>
    </div>
  )
}
