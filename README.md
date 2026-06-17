# OCR Invoice Preprocessing API

API Express de prétraitement d'images de factures avant envoi à **Groq Vision** dans un workflow **n8n**.

## Stack

- **Node.js** + **Express**
- **Sharp** (conversion, redimensionnement, compression)
- **OpenCV WASM** (Canny edge detection + contour detection)
- **Multer** (upload de fichiers)
- **CORS**

## Fonctionnalités

- **Détection et recadrage automatique** de la zone facture (OpenCV Canny + contours)
- Conversion des factures au format **A4 150 DPI** (1240 × 1754 px)
- Passage en **grayscale** ou **binaire** (noir & blanc)
- Suppression automatique des **espaces blancs** (trim)
- Compression **JPEG** optimisée (MozJPEG)
- **withoutEnlargement** : jamais d'agrandissement des petites images
- Rotation automatique selon les métadonnées EXIF
- Retour en **base64** / **data URI** ou **binaire**

## Installation

```bash
npm install
```

## Configuration

Copier le fichier `.env.example` en `.env` :

```bash
cp .env.example .env
```

Variables disponibles :

| Variable | Défaut | Description |
|----------|--------|-------------|
| `PORT`   | `3000` | Port du serveur |

## Démarrage

```bash
node index.js
```

Ou via le script npm :

```bash
npm start
```

## Endpoints

### GET /health

Vérifier que l'API est en ligne.

```bash
curl http://localhost:3000/health
```

**Réponse :**
```json
{
  "status": "ok",
  "timestamp": "2026-06-08T10:00:00.000Z"
}
```

### POST /process-invoice

Prétraiter une image de facture.

```bash
curl -X POST http://localhost:3000/process-invoice \
  -F "image=@facture.jpg" \
  -F "mode=grayscale" \
  -F "quality=80"
```

**Paramètres (multipart/form-data) :**

| Champ     | Requis | Défaut      | Description |
|-----------|--------|-------------|-------------|
| `image`   | Oui    | —           | Fichier image (JPEG, PNG, WebP, TIFF) |
| `mode`    | Non    | `grayscale` | `grayscale` ou `binary` |
| `quality` | Non    | `80`        | Qualité JPEG (1-100) |
| `format`  | Non    | `json`      | `json` (base64) ou `binary` (fichier JPEG brut) |

### POST /crop-invoice

Détection et recadrage automatique de la zone facture via **OpenCV**, puis prétraitement **Sharp**.

```bash
curl -X POST http://localhost:3000/crop-invoice \
  -F "image=@facture.jpg"
```

**Paramètres :** identiques à `/process-invoice` (sauf `mode` — non utilisé, toujours auto)

**Réponse (facture détectée) :**
```json
{
  "success": true,
  "dataUri": "data:image/jpeg;base64,...",
  "base64": "...",
  "cropDetected": true,
  "message": "Facture détectée (contour: 1939649px², position: 436,216 taille: 1228x1628)",
  "size": { "original": 5120000, "processed": 124500, "compression": "97.6%" },
  "dimensions": { "width": 1200, "height": 1600 },
  "mode": "crop+grayscale"
}
```

**Réponse (aucune facture détectée — fallback) :**
```json
{
  "success": true,
  "dataUri": "...",
  "base64": "...",
  "cropDetected": false,
  "message": "Aucune facture détectée, traitement complet appliqué",
  "size": { ... },
  "dimensions": { ... },
  "mode": "crop+fallback"
}
```

> **Note :** le paramètre `mode=detect` a été supprimé. Utilisez `/crop-invoice` pour la détection automatique.

### Champ OCR : `low_confidence_words`

Quand l'OCR est activé (`ocr=true` sur `/crop-invoice` ou via `/ocr-base64`), la réponse JSON inclut un tableau `low_confidence_words` listant les mots dont la confiance Tesseract est inférieure au seuil (`OCR_DOUBTFUL_THRESHOLD`, défaut 75 %) :

```json
"low_confidence_words": [
  {
    "word": "5O,OO",
    "confidence": 62,
    "alternatives": ["50,00", "5Q,OO"],
    "bbox": { "x": 400, "y": 850, "w": 120, "h": 20 }
  }
]
```

| Champ | Description |
|-------|-------------|
| `word` | Texte du mot (après corrections éventuelles) |
| `confidence` | Score de confiance Tesseract (0-100) |
| `alternatives` | Liste des choix alternatifs proposés par Tesseract (max 2) |
| `bbox` | Position du mot dans l'image : `x`, `y`, `w`, `h` (pixels) |

Ce champ est **additif** — il n'affecte pas les champs existants.

## Utilisation depuis n8n

### POST /process-invoice

  - **Method** : `POST`
  - **URL** : `http://localhost:3000/process-invoice`
  - **Body** : `Form-Data`
  - **Body Parameters** :
    - `image` : (fichier binaire, champ `data`)
    - `mode` : `grayscale` (ou `binary`)
    - `quality` : `80`
  - **Response Format** : `JSON`

### POST /crop-invoice (recommandé)

  - **Method** : `POST`
  - **URL** : `http://localhost:3000/crop-invoice`
  - **Body** : `Form-Data`
  - **Body Parameters** :
    - `image` : (fichier binaire, champ `data`)
    - `quality` : `80`
  - **Response Format** : `JSON`
  - Le champ `cropDetected` indique si une facture a été trouvée

### Retour binaire pour les deux endpoints

Ajouter le champ `format=binary` :

| Paramètre | Valeur |
|---|---|
| `image` | (fichier binaire, champ `data`) |
| `format` | `binary` |
| `quality` | `80` |

- **Response Format** : `File`
- Les métadonnées sont passées dans les **headers** : `X-Original-Size`, `X-Processed-Size`, `X-Compression`, `X-Width`, `X-Height`, `X-DPI`, `X-Mode`, `X-Crop-Detected` (uniquement pour `/crop-invoice`)

### Base64 vers Groq Vision

Expression pour récupérer le base64 dans le nœud suivant :

```
{{ $node["HTTP Request"].json["base64"] }}
```

## Licence

MIT
# OCR_FACTURE
