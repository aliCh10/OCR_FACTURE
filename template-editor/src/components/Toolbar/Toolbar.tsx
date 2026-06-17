import { useRef, useState } from 'react'
import { Zone } from '../../types'
import { exportTemplateJSON, downloadJSON } from '../../utils/export'
import { API_BASE_URL } from '../../constants'
import { ToastMessage } from '../Toast'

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
  onSendSuccess: () => void
  onToast: (type: ToastMessage['type'], message: string) => void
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
  onSendSuccess,
  onToast,
}: ToolbarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showWebhook, setShowWebhook] = useState(false)
  const [webhookUrl, setWebhookUrl] = useState(() => localStorage.getItem('n8nWebhookUrl') || '')
  const [sending, setSending] = useState(false)

  const updateWebhookUrl = (url: string) => {
    setWebhookUrl(url)
    localStorage.setItem('n8nWebhookUrl', url)
  }

  const handleSendToN8n = async () => {
    if (!webhookUrl) {
      onToast('error', 'Configurez l\'URL du webhook')
      return
    }
    if (!backgroundImage) {
      onToast('error', 'Importez une facture d\'abord')
      return
    }
    setSending(true)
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
      onSendSuccess()
    } catch (err: any) {
      onToast('error', err.message)
    } finally {
      setSending(false)
    }
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setLoading(true)
    setError(null)
    try {
      const formData = new FormData()
      formData.append('image', file)
      const res = await fetch(`${API_BASE_URL}/crop-invoice`, {
        method: 'POST',
        body: formData,
      })
      if (!res.ok) throw new Error(`Erreur ${res.status}: ${res.statusText}`)
      const data = await res.json()
      if (!data.dataUri) throw new Error("Réponse API invalide")
      onBackgroundUpload(data.dataUri, data.imageWidth, data.imageHeight)
      onToast('success', 'Facture importée avec succès')
    } catch (err: any) {
      if (err.message === 'Failed to fetch' || err.message?.includes('NetworkError')) {
        setError('Backend indisponible — lancer "cd backend && npm start"')
        onToast('error', 'Backend indisponible')
      } else {
        setError(err.message)
        onToast('error', err.message)
      }
    } finally {
      setLoading(false)
    }
  }

  const handleExport = () => {
    const json = exportTemplateJSON(zones, imageWidth, imageHeight, backgroundOpacity)
    downloadJSON(json)
    onToast('success', 'Template exporté')
  }

  const handleResetWithConfirm = () => {
    if (zones.length === 0) {
      onReset()
      return
    }
    if (window.confirm('Réinitialiser le template ? Toutes les zones seront supprimées.')) {
      onReset()
    }
  }

  return (
    <div className="bg-white border-b border-gray-200 px-4 py-2.5 flex items-center gap-2.5 flex-wrap shadow-sm relative">
      <span className="text-gray-800 font-bold text-sm tracking-tight mr-1">
        <span className="text-blue-600">✦</span> Studio Facture
      </span>

      <div className="h-5 w-px bg-gray-200" />

      <span className="inline-flex items-center gap-1 text-xs font-medium text-gray-500 bg-gray-100 rounded-full px-2.5 py-0.5">
        {zones.length} zone{zones.length !== 1 ? 's' : ''}
      </span>

      <div className="h-5 w-px bg-gray-200" />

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
        className={`inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg transition-all duration-150 font-medium ${
          loading
            ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
            : 'bg-gray-100 hover:bg-gray-200 text-gray-700 hover:shadow-sm active:scale-[0.97]'
        }`}
        disabled={loading}
      >
        {loading ? (
          <>
            <span className="animate-spin inline-block w-3 h-3 border-2 border-gray-400 border-t-transparent rounded-full" />
            Traitement...
          </>
        ) : backgroundImage ? (
          <>
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
            Changer
          </>
        ) : (
          <>
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
            Importer
          </>
        )}
      </button>

      {error && (
        <span className="text-xs text-red-700 bg-red-50 border border-red-200 px-2.5 py-1 rounded-lg">
          {error}
        </span>
      )}

      {backgroundImage && (
        <>
          <button
            onClick={onClearBackground}
            className="inline-flex items-center gap-1 text-xs px-2.5 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg transition-all duration-150 hover:shadow-sm active:scale-[0.97] font-medium"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
            Fond
          </button>
          <div className="flex items-center gap-1.5 text-xs text-gray-500">
            <span className="font-medium">Opacité</span>
            <input
              type="range"
              min={5}
              max={100}
              value={backgroundOpacity}
              onChange={(e) =>
                onBackgroundOpacityChange(parseInt(e.target.value))
              }
              className="w-16 h-1 accent-blue-500 cursor-pointer"
            />
            <span className="w-7 text-right tabular-nums">{backgroundOpacity}%</span>
          </div>
        </>
      )}

      <div className="ml-auto flex items-center gap-2">
        <button
          onClick={() => setShowWebhook(!showWebhook)}
          className={`inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg transition-all duration-150 font-medium ${
            webhookUrl
              ? 'text-green-700 bg-green-50 hover:bg-green-100 border border-green-200'
              : 'text-gray-500 bg-gray-100 hover:bg-gray-200 border border-transparent'
          }`}
          title="Configurer le webhook n8n"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" /></svg>
          n8n
        </button>

        <button
          onClick={handleSendToN8n}
          disabled={sending || !backgroundImage}
          className={`inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg transition-all duration-150 font-medium ${
            sending
              ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
              : 'bg-green-600 hover:bg-green-700 text-white hover:shadow-md active:scale-[0.97]'
          }`}
        >
          {sending ? (
            <>
              <span className="animate-spin inline-block w-3 h-3 border-2 border-white border-t-transparent rounded-full" />
              Envoi...
            </>
          ) : (
            <>
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" /></svg>
              Envoyer
            </>
          )}
        </button>

        {showWebhook && (
          <div className="absolute top-full left-0 right-0 mt-1 mx-4 z-50 animate-fade-in">
            <div className="bg-white border border-gray-200 rounded-xl shadow-xl p-3 flex items-center gap-2">
              <span className="text-xs text-gray-500 font-medium whitespace-nowrap">Webhook n8n :</span>
              <input
                type="url"
                value={webhookUrl}
                onChange={(e) => updateWebhookUrl(e.target.value)}
                placeholder="https://votre-app.n8n.cloud/webhook/..."
                className="flex-1 border border-gray-300 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-shadow"
              />
            </div>
          </div>
        )}

        <button
          onClick={handleExport}
          className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium transition-all duration-150 hover:shadow-md active:scale-[0.97]"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
          Exporter
        </button>

        {zones.length > 0 && (
          <button
            onClick={handleResetWithConfirm}
            className="inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg bg-orange-50 hover:bg-orange-100 text-orange-600 font-medium transition-all duration-150 hover:shadow-sm active:scale-[0.97]"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
            Reset
          </button>
        )}
      </div>
    </div>
  )
}
