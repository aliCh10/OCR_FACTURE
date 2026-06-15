interface InspectorFieldProps {
  label: string
  children: React.ReactNode
}

export default function InspectorField({ label, children }: InspectorFieldProps) {
  return (
    <div className="mb-3">
      <label className="block text-xs font-medium text-gray-600 mb-1">
        {label}
      </label>
      {children}
    </div>
  )
}
