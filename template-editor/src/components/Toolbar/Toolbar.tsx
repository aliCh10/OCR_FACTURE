import { useRef, useState } from 'react'
import { Zone } from '../../types'
import { exportTemplateJSON, downloadJSON } from '../../utils/export'
import { API_BASE_URL } from '../../constants'

interface ToolbarProps {
  zones: Zone[]
  backgroundImage: string | null
  backgroundOpacity: number
  imageWidth: number
  imageHeight: number
  onBackgroundUpload: (dataUrl: string, imageWidth?: number, imageHeight?: number) => void
  onClearBackground: () => void
  onBackgroundOpacityChange: (opacity: number) => void
  onReset: () => void
}

export default function Toolbar({
  zones,
  backgroundImage,
  backgroundOpacity,
  imageWidth,
  imageHeight,
  onBackgroundUpload,
  onClearBackground,
  onBackgroundOpacityChange,
  onReset,
}: ToolbarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showWebhook, setShowWebhook] = useState(false)
  const [webhookUrl, setWebhookUrl] = useState(() => localStorage.getItem('n8nWebhookUrl') || '')
  const [sending, setSending] = useState(false)
  const [sendResult, setSendResult] = useState<string | null>(null)

  const updateWebhookUrl = (url: string) => {
    setWebhookUrl(url)
    localStorage.setItem('n8nWebhookUrl', url)
  }

  const handleSendToN8n = async () => {
    if (!webhookUrl) {
      setSendResult('❌ Configurez l\'URL du webhook')
      return
    }
    if (!backgroundImage) {
      setSendResult('❌ Importez une facture d\'abord')
      return
    }
    setSending(true)
    setSendResult(null)
    try {
      const base64 = backgroundImage.replace(/^data:image\/\w+;base64,/, '')
      const payload = {
        image_base64: base64,
        imageWidth,
        imageHeight,
        zones: zones.map(({ id, fieldName, fieldType, x, y, width, height, required, prompt, fields }) => ({
          id, fieldName, fieldType,
          x, y, width, height, required, prompt, fields,
          xPx: Math.round((x / 100) * imageWidth),
          yPx: Math.round((y / 100) * imageHeight),
          widthPx: Math.round((width / 100) * imageWidth),
          heightPx: Math.round((height / 100) * imageHeight),
        })),
        backgroundOpacity,
      }
      const res = await fetch(`${API_BASE_URL}/send-to-n8n`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ webhookUrl, payload }),
      })
      if (!res.ok) throw new Error(`Erreur ${res.status}: ${res.statusText}`)
      setSendResult('✅ Envoyé à n8n')
    } catch (err: any) {
      setSendResult(`❌ ${err.message}`)
    } finally {
      setSending(false)
    }
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setLoading(true)
    setError(null)
    console.log('[Upload] Fichier:', file.name, (file.size / 1024).toFixed(1) + 'KB')
    try {
      const formData = new FormData()
      formData.append('image', file)
      const res = await fetch(`${API_BASE_URL}/crop-invoice`, {
        method: 'POST',
        body: formData,
      })
      console.log('[Upload] Réponse status:', res.status)
      if (!res.ok) throw new Error(`Erreur ${res.status}: ${res.statusText}`)
      const data = await res.json()
      console.log('[Upload] cropDetected:', data.cropDetected, '| pipeline:', data.pipeline)
      console.log('[Upload] processed:', ((data.size?.processed || 0) / 1024).toFixed(1) + 'KB')
      if (!data.dataUri) throw new Error("Réponse API invalide")
      onBackgroundUpload(data.dataUri, data.imageWidth, data.imageHeight)
      console.log('[Upload] Image appliquée au canvas |', data.imageWidth + 'x' + data.imageHeight)
    } catch (err: any) {
      console.error('[Upload] Erreur:', err.message)
      if (err.message === 'Failed to fetch' || err.message?.includes('NetworkError')) {
        setError('Backend indisponible — lancer "cd backend && npm start"')
      } else {
        setError(err.message)
      }
    } finally {
      setLoading(false)
    }
  }

  const handleExport = () => {
    const json = exportTemplateJSON(zones, imageWidth, imageHeight, backgroundOpacity)
    downloadJSON(json)
  }

  return (
    <div className="bg-white border-b border-gray-200 px-4 py-2 flex items-center gap-3 flex-wrap">
      <span className="text-gray-700 font-semibold text-sm mr-1">
        ✦ Template Editor
      </span>

      <div className="h-5 w-px bg-gray-300" />

      <span className="text-xs text-gray-500">
        {zones.length} zone{zones.length !== 1 ? 's' : ''}
      </span>

      <div className="h-5 w-px bg-gray-300" />

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
        disabled={loading}
      />
      <button
        onClick={() => !loading && fileInputRef.current?.click()}
        className={`text-xs px-2.5 py-1 rounded transition-colors ${
          loading
            ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
            : 'bg-gray-100 hover:bg-gray-200'
        }`}
        disabled={loading}
      >
        {loading
          ? <><span className="animate-spin inline-block w-3 h-3 border-2 border-gray-500 border-t-transparent rounded-full mr-1.5 align-middle" /> Traitement...</>
          : backgroundImage
            ? 'Changer de facture'
            : 'Importer une facture'}
      </button>

      {error && (
        <span className="text-xs text-red-600 bg-red-50 px-2 py-1 rounded">
          {error}
        </span>
      )}

      {backgroundImage && (
        <>
          <button
            onClick={onClearBackground}
            className="text-xs px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-600 rounded transition-colors"
          >
            Suppr. fond
          </button>
          <div className="flex items-center gap-1.5 text-xs text-gray-500">
            <span>Opacité</span>
            <input
              type="range"
              min={5}
              max={100}
              value={backgroundOpacity}
              onChange={(e) =>
                onBackgroundOpacityChange(parseInt(e.target.value))
              }
              className="w-16 h-1 accent-blue-500"
            />
            <span className="w-7 text-right">{backgroundOpacity}%</span>
          </div>
        </>
      )}

      <button
        onClick={() => setShowWebhook(!showWebhook)}
        className={`text-xs px-2 py-1 rounded transition-colors ${
          webhookUrl ? 'text-green-700 bg-green-50 hover:bg-green-100' : 'text-gray-500 bg-gray-100 hover:bg-gray-200'
        }`}
        title="Configurer le webhook n8n"
      >
        ⚙
      </button>

      {showWebhook && (
        <div className="w-full flex items-center gap-2 px-1 py-1.5">
          <span className="text-xs text-gray-500 whitespace-nowrap">Webhook n8n :</span>
          <input
            type="url"
            value={webhookUrl}
            onChange={(e) => updateWebhookUrl(e.target.value)}
            placeholder="https://votre-app.n8n.cloud/webhook/..."
            className="flex-1 border border-gray-300 rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>
      )}

      <button
        onClick={handleSendToN8n}
        disabled={sending || !backgroundImage}
        className={`text-xs px-2.5 py-1 rounded transition-colors font-medium ${
          sending
            ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
            : 'bg-green-600 hover:bg-green-700 text-white'
        }`}
      >
        {sending ? 'Envoi...' : 'Envoyer à n8n'}
      </button>

      {sendResult && (
        <span className={`text-xs px-2 py-1 rounded ${sendResult.startsWith('✅') ? 'text-green-700 bg-green-50' : 'text-red-600 bg-red-50'}`}>
          {sendResult}
        </span>
      )}

      <button
        onClick={handleExport}
        className="text-xs px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded transition-colors font-medium"
      >
        Exporter
      </button>

      {zones.length > 0 && (
        <button
          onClick={onReset}
          className="text-xs px-2.5 py-1 bg-orange-50 hover:bg-orange-100 text-orange-600 rounded transition-colors"
        >
          Réinitialiser
        </button>
      )}
    </div>
  )
}
