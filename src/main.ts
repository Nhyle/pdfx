import './style.css'
import { jsPDF } from 'jspdf'
import { Capacitor } from '@capacitor/core'
import { Filesystem, Directory } from '@capacitor/filesystem'
import type { WriteFileResult, Encoding } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { Toast } from '@capacitor/toast'

type ImageItem = {
  file: File
  dataUrl: string
  width: number
  height: number
}

const images: ImageItem[] = []

const fileInput = document.getElementById('file-input') as HTMLInputElement
const dropArea = document.getElementById('drop-area') as HTMLDivElement
const listEl = document.getElementById('image-list') as HTMLDivElement
const formatSelect = document.getElementById('format-select') as HTMLSelectElement
const orientationSelect = document.getElementById('orientation-select') as HTMLSelectElement
const marginInput = document.getElementById('margin-input') as HTMLInputElement
const fitSelect = document.getElementById('fit-select') as HTMLSelectElement
const generateBtn = document.getElementById('generate-btn') as HTMLButtonElement
const clearBtn = document.getElementById('clear-btn') as HTMLButtonElement
const fileNameInput = document.getElementById('filename-input') as HTMLInputElement
const statsEl = document.getElementById('stats') as HTMLDivElement
const qualityInput = document.getElementById('quality-input') as HTMLInputElement
const qualityLabel = document.getElementById('quality-label') as HTMLSpanElement
const maxResSelect = document.getElementById('maxres-select') as HTMLSelectElement
const progressEl = document.getElementById('progress') as HTMLSpanElement
const perPageSelect = document.getElementById('perpage-select') as HTMLSelectElement
const feedbackBtn = document.getElementById('feedback-send') as HTMLButtonElement
const feedbackText = document.getElementById('feedback-text') as HTMLTextAreaElement

function renderList() {
  if (!images.length) {
    listEl.classList.add('empty')
    listEl.textContent = 'Henüz görsel yok'
    updateStats()
    return
  }
  listEl.classList.remove('empty')
  listEl.innerHTML = ''
  images.forEach((item, idx) => {
    const div = document.createElement('div')
    div.className = 'item'
    div.draggable = true

    div.addEventListener('dragstart', (e) => {
      e.dataTransfer?.setData('text/plain', String(idx))
      e.dataTransfer!.effectAllowed = 'move'
    })
    div.addEventListener('dragover', (e) => {
      e.preventDefault()
      e.dataTransfer!.dropEffect = 'move'
    })
    div.addEventListener('drop', (e) => {
      e.preventDefault()
      const fromStr = e.dataTransfer?.getData('text/plain') || ''
      const from = parseInt(fromStr, 10)
      const to = idx
      if (!Number.isNaN(from) && from !== to) {
        const [moved] = images.splice(from, 1)
        images.splice(to, 0, moved)
        renderList()
      }
    })

    const img = document.createElement('img')
    img.className = 'thumb'
    img.src = item.dataUrl
    img.alt = item.file.name

    const meta = document.createElement('div')
    meta.className = 'meta'
    meta.textContent = `${item.file.name} • ${item.width}×${item.height}`

    const row = document.createElement('div')
    row.className = 'row'

    const upBtn = document.createElement('button')
    upBtn.textContent = '↑ Üst'
    upBtn.onclick = () => {
      if (idx > 0) {
        const tmp = images[idx - 1]
        images[idx - 1] = images[idx]
        images[idx] = tmp
        renderList()
      }
    }

    const downBtn = document.createElement('button')
    downBtn.textContent = '↓ Alt'
    downBtn.onclick = () => {
      if (idx < images.length - 1) {
        const tmp = images[idx + 1]
        images[idx + 1] = images[idx]
        images[idx] = tmp
        renderList()
      }
    }

    const removeBtn = document.createElement('button')
    removeBtn.textContent = 'Sil'
    removeBtn.onclick = () => {
      images.splice(idx, 1)
      renderList()
    }

    row.append(upBtn, downBtn, removeBtn)
    div.append(img, meta, row)
    listEl.appendChild(div)
  })
  updateStats()
}

function isImageFile(file: File) {
  return file.type.startsWith('image/')
}

function loadFile(file: File): Promise<ImageItem> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = String(reader.result)
      const img = new Image()
      img.onload = () => resolve({ file, dataUrl, width: img.naturalWidth, height: img.naturalHeight })
      img.onerror = reject
      img.src = dataUrl
    }
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

async function handleFiles(fileList: FileList | File[]) {
  const files = Array.from(fileList).filter(isImageFile)
  for (const f of files) {
    const item = await loadFile(f)
    images.push(item)
  }
  renderList()
}

fileInput.addEventListener('change', (e) => {
  const target = e.target as HTMLInputElement
  if (target.files && target.files.length) handleFiles(target.files)
})

// Drag & Drop
;['dragenter', 'dragover'].forEach(evt => {
  dropArea.addEventListener(evt, (e) => {
    e.preventDefault()
    e.stopPropagation()
    dropArea.classList.add('dragover')
  })
})
;['dragleave', 'drop'].forEach(evt => {
  dropArea.addEventListener(evt, (e) => {
    e.preventDefault()
    e.stopPropagation()
    dropArea.classList.remove('dragover')
  })
})
dropArea.addEventListener('drop', (e) => {
  const dt = e.dataTransfer
  if (dt?.files?.length) handleFiles(dt.files)
})


function clamp(val: number, min: number, max: number) {
  return Math.max(min, Math.min(max, val))
}

function humanSize(bytes: number): string {
  const mb = bytes / (1024 * 1024)
  if (mb < 1) return `${(bytes / 1024).toFixed(1)} KB`
  return `${mb.toFixed(1)} MB`
}

function updateStats() {
  const count = images.length
  const totalBytes = images.reduce((sum, it) => sum + it.file.size, 0)
  const txt = count ? `${count} görsel • Toplam ~${humanSize(totalBytes)}` : ''
  statsEl.textContent = txt
}

// Persist settings to localStorage
const settingsKeys = ['format', 'orientation', 'margin', 'fit', 'filename', 'quality', 'maxres', 'perpage'] as const
type Key = typeof settingsKeys[number]
function saveSetting(key: Key, value: string) {
  try { localStorage.setItem(`pdfx:${key}`, value) } catch {}
}
function loadSetting(key: Key): string | null {
  try { return localStorage.getItem(`pdfx:${key}`) } catch { return null }
}

function initSettings() {
  const fmt = loadSetting('format'); if (fmt) formatSelect.value = fmt
  const ori = loadSetting('orientation'); if (ori) orientationSelect.value = ori
  const mar = loadSetting('margin'); if (mar) marginInput.value = mar
  const fit = loadSetting('fit'); if (fit) fitSelect.value = fit
  const fn = loadSetting('filename'); if (fn) fileNameInput.value = fn
  const q = loadSetting('quality'); if (q) qualityInput.value = q
  const mr = loadSetting('maxres'); if (mr) maxResSelect.value = mr
  const pp = loadSetting('perpage'); if (pp) perPageSelect.value = pp
  qualityLabel.textContent = `${Math.round(parseFloat(qualityInput.value) * 100)}%`
}

initSettings()

// Listen and save
formatSelect.addEventListener('change', () => saveSetting('format', formatSelect.value))
orientationSelect.addEventListener('change', () => saveSetting('orientation', orientationSelect.value))
marginInput.addEventListener('change', () => saveSetting('margin', marginInput.value))
fitSelect.addEventListener('change', () => saveSetting('fit', fitSelect.value))
fileNameInput.addEventListener('input', () => saveSetting('filename', fileNameInput.value))
qualityInput.addEventListener('input', () => {
  qualityLabel.textContent = `${Math.round(parseFloat(qualityInput.value) * 100)}%`
  saveSetting('quality', qualityInput.value)
})
maxResSelect.addEventListener('change', () => saveSetting('maxres', maxResSelect.value))
perPageSelect.addEventListener('change', () => saveSetting('perpage', perPageSelect.value))

// Basit geri bildirim: mailto ile varsayılan e-posta uygulamasını aç
feedbackBtn?.addEventListener('click', () => {
  const body = encodeURIComponent((feedbackText?.value || '').trim())
  const subject = encodeURIComponent('Görselden PDF - Geri Bildirim')
  const href = `mailto:casper@example.com?subject=${subject}&body=${body}`
  window.location.href = href
})

async function processImageForPdf(item: ImageItem, maxLongEdge: number, quality: number): Promise<{ dataUrl: string; width: number; height: number }> {
  // If no resize needed and quality ~1, use original
  const img = new Image()
  img.src = item.dataUrl
  await new Promise(resolve => { img.onload = resolve })
  const ow = img.naturalWidth, oh = img.naturalHeight
  let tw = ow, th = oh
  if (maxLongEdge > 0) {
    const long = Math.max(ow, oh)
    if (long > maxLongEdge) {
      const scale = maxLongEdge / long
      tw = Math.round(ow * scale)
      th = Math.round(oh * scale)
    }
  }
  // Draw to canvas and re-encode to JPEG
  const canvas = document.createElement('canvas')
  canvas.width = tw
  canvas.height = th
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(img, 0, 0, tw, th)
  const jpegDataUrl = canvas.toDataURL('image/jpeg', clamp(quality, 0.3, 1))
  return { dataUrl: jpegDataUrl, width: tw, height: th }
}

generateBtn.addEventListener('click', () => {
  if (!images.length) {
    alert('Önce görsel ekleyin.')
    return
  }

  const format = (formatSelect.value as 'a4' | 'letter')
  const orientation = (orientationSelect.value as 'portrait' | 'landscape')
  const margin = clamp(parseFloat(marginInput.value || '10'), 0, 50)
  const fit = fitSelect.value as 'contain' | 'cover'
  const quality = parseFloat(qualityInput.value || '0.85')
  const maxRes = parseInt(maxResSelect.value || '0', 10)
  const perPage = clamp(parseInt(perPageSelect.value || '1', 10), 1, 4)

  const doc = new jsPDF({ orientation, unit: 'mm', format })

  const pageW = (doc as any).internal.pageSize.getWidth()
  const pageH = (doc as any).internal.pageSize.getHeight()
  const contentW = pageW - margin * 2
  const contentH = pageH - margin * 2

  generateBtn.disabled = true
  progressEl.textContent = 'Başlıyor...'

  ;(async () => {
    // Önce tüm görselleri yeniden kodla/yeniden boyutlandır
    const processed: { dataUrl: string; width: number; height: number }[] = []
    for (let idx = 0; idx < images.length; idx++) {
      const item = images[idx]
      const proc = await processImageForPdf(item, maxRes, quality)
      processed.push(proc)
      progressEl.textContent = `İşleniyor: ${idx + 1}/${images.length}`
    }

    // Sayfa başına yerleşim
    const columns = perPage === 4 ? 2 : (perPage === 2 ? 2 : 1)
    const rows = perPage === 4 ? 2 : (perPage === 2 ? 1 : 1)
    const cellW = contentW / columns
    const cellH = contentH / rows

    for (let i = 0; i < processed.length; i += perPage) {
      if (i > 0) doc.addPage(format, orientation)
      const group = processed.slice(i, i + perPage)
      for (let k = 0; k < group.length; k++) {
        const proc = group[k]
        const imgAspect = proc.width / proc.height
        const cellAspect = cellW / cellH

        let drawW: number, drawH: number
        if (fit === 'contain') {
          if (imgAspect > cellAspect) {
            drawW = cellW
            drawH = cellW / imgAspect
          } else {
            drawH = cellH
            drawW = cellH * imgAspect
          }
        } else {
          // cover
          if (imgAspect > cellAspect) {
            drawH = cellH
            drawW = cellH * imgAspect
          } else {
            drawW = cellW
            drawH = cellW / imgAspect
          }
        }

        const col = columns === 2 ? (k % 2) : 0
        const row = rows === 2 ? Math.floor(k / 2) : 0
        const x = margin + col * cellW + (cellW - drawW) / 2
        const y = margin + row * cellH + (cellH - drawH) / 2
        doc.addImage(proc.dataUrl, 'JPEG', x, y, drawW, drawH)
      }
    }

    let name = (fileNameInput?.value || 'belgeler.pdf').trim()
    if (!name.toLowerCase().endsWith('.pdf')) name += '.pdf'
    // Native platform (Android/iOS) ise dosyayı cihaz depolamasına yaz
    if (Capacitor.isNativePlatform()) {
      try {
        const pdfArrayBuffer = doc.output('arraybuffer') as ArrayBuffer
        const base64Data = toBase64(new Uint8Array(pdfArrayBuffer))
        const res: WriteFileResult = await Filesystem.writeFile({
          path: name,
          data: base64Data,
          directory: Directory.Documents,
          encoding: 'base64' as Encoding,
        })
        await Toast.show({ text: `PDF kaydedildi: ${name}` })
        try { await Share.share({ title: 'PDF hazır', url: res.uri, text: 'Belgenizi açın veya paylaşın.' }) } catch {}
      } catch (err) {
        await Toast.show({ text: 'Kaydetmede hata. Tarayıcıya indiriliyor…' })
        doc.save(name)
      }
    } else {
      // Tarayıcıda normal indirme
      doc.save(name)
    }
    progressEl.textContent = 'Hazır ✓'
    generateBtn.disabled = false
  })()
})

function toBase64(bytes: Uint8Array): string {
  let binary = ''
  const len = bytes.byteLength
  const chunk = 0x8000
  for (let i = 0; i < len; i += chunk) {
    const subset = bytes.subarray(i, Math.min(i + chunk, len))
    binary += String.fromCharCode.apply(null, Array.from(subset) as number[])
  }
  return btoa(binary)
}

clearBtn.addEventListener('click', () => {
  images.splice(0, images.length)
  renderList()
  fileInput.value = ''
})

// İlk render
renderList()

// Register service worker (works on localhost or HTTPS)
if ('serviceWorker' in navigator) {
  const isLocalhost = ['localhost', '127.0.0.1', '::1'].includes(location.hostname)
  if (isLocalhost || window.isSecureContext) {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  }
}
