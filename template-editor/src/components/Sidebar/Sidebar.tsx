import { defaultFields } from '../../data/defaultFields'
import SidebarField from './SidebarField'

export default function Sidebar() {
  return (
    <div className="w-60 bg-white border-r border-gray-200 p-4 overflow-y-auto flex-shrink-0">
      <div className="flex items-center gap-2 mb-1">
        <div className="w-1.5 h-1.5 rounded-full bg-blue-500" />
        <h3 className="text-sm font-bold text-gray-800">
          Sections
        </h3>
        <span className="text-xs text-gray-400 font-medium ml-auto">{defaultFields.length}</span>
      </div>
      <p className="text-xs text-gray-400 mb-4 ml-3.5">
        Glissez sur la page A4
      </p>
      <div className="space-y-2">
        {defaultFields.map((field) => (
          <SidebarField key={field.name} field={field} />
        ))}
      </div>
    </div>
  )
}
