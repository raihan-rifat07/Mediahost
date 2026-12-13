import { uid } from '../dom.js'
import { icon } from '../icons.js'
import { cloudHtml, setCloud } from './cloud.js'
import { renderQueue, updateQueueProgress } from './queue.js'
import { pillHtml, updatePill } from './status-pill.js'

/**
 * The FileUploadWeb dropzone, ported to vanilla JS for Mediahost.
 *
 * One component: the cloud well (dashed ring, glossy cloud whose accent
 * liquid rises with the real overall upload progress, drag & drop +
 * browse), the file queue below it, and the status pill footer.
 *
 * Uploads stay on Mediahost's real engine: files handed to onFiles() go
 * through js/api.js uploadFile — a real XHR POST with upload.onprogress.
 * Nothing here fakes progress; update() is fed from the live task list.
 *
 * Usage:
 *   const dz = mountDropzone(slot, { onFiles, labels: () => ({...}) })
 *   dz.update({ tasks, overall, phase })   // call from the page's schedule()
 *   dz.destroy()
 */

export function mountDropzone(slot, { onFiles, labels }) {
  const cloudId = `fuw-${uid()}`
  let pill = null
  let lastQueueSig = null
  let lastPhase = null
  // Signature of the batch hidden by tapping Done; a new batch (new ids)
  // clears it. Kept so the queue stays hidden until fresh files arrive.
  let dismissedSig = null

  slot.innerHTML = `<div class="fuw" data-phase="idle">
    <div class="fuw-well" data-part="well" role="button" tabindex="0" aria-label="Drop files here, or press Enter to browse">
      <span class="fuw-well__corner fuw-well__corner--host">${icon('folder', 14, '', 2.3)} <span data-part="host-label">Uploading</span></span>
      <span class="fuw-well__corner fuw-well__corner--bl" data-part="accepts-label"></span>
      <span class="fuw-well__corner fuw-well__corner--br" data-part="limit-label"></span>
      <div class="fuw-well__inner" data-part="well-inner">
        <div class="fuw-cloud-shadow" data-part="cloud-shadow" aria-hidden="true"></div>
        <div class="fuw-well__hint" data-part="hint">
          <div class="fuw-well__hint-title" data-part="hint-title">Drag &amp; drop files here</div>
          <div class="fuw-well__hint-sub">or <button type="button" class="fuw-well__browse" data-part="browse">browse</button> from your device</div>
        </div>
        <div class="fuw-cloud" data-part="cloud" data-cloud-root>
          <div class="fuw-cloud__lift" data-part="cloud-lift">${cloudHtml(cloudId)}</div>
        </div>
      </div>
      <input id="file-input" type="file" multiple class="hidden" data-part="input" />
    </div>

    <div class="fuw-rows" data-part="rows"></div>

    <div class="fuw-pill-slot" data-part="pill-slot"></div>

    <div class="fuw-sr" aria-live="polite" data-part="announce"></div>
  </div>`

  const root = slot.querySelector('.fuw')
  const well = slot.querySelector('[data-part="well"]')
  const input = slot.querySelector('[data-part="input"]')
  const rows = slot.querySelector('[data-part="rows"]')
  const pillSlot = slot.querySelector('[data-part="pill-slot"]')
  const cloudRoot = slot.querySelector('[data-cloud-root]')
  const hintTitle = slot.querySelector('[data-part="hint-title"]')
  const announce = slot.querySelector('[data-part="announce"]')

  pillSlot.innerHTML = pillHtml('idle', 'Browse files')
  pill = pillSlot.querySelector('[data-part="pill"]')

  const browse = () => input.click()
  const applyLabels = () => {
    const l = labels()
    slot.querySelector('[data-part="host-label"]').textContent = `Uploading to ${l.hostName}`
    slot.querySelector('[data-part="accepts-label"]').textContent = l.acceptsLabel
    slot.querySelector('[data-part="limit-label"]').textContent = `Up to ${l.limitLabel} each`
  }
  applyLabels()

  // ---- drag & drop ---------------------------------------------------------------
  let depth = 0
  const setDrag = on => {
    root.classList.toggle('fuw--drag', on)
    hintTitle.textContent = on ? 'Release to upload' : 'Drag & drop files here'
    if (!on) cloudRoot.style.setProperty('--lean', '0deg')
  }
  const leanTo = clientX => {
    const r = well.getBoundingClientRect()
    const d = Math.max(-1, Math.min(1, (clientX - (r.left + r.width / 2)) / (r.width / 2)))
    cloudRoot.style.setProperty('--lean', `${(d * 6).toFixed(2)}deg`)
  }

  const onClick = event => {
    if (event.target.closest('input,button')) return
    browse()
  }
  const onKeyDown = event => {
    if ((event.key === 'Enter' || event.key === ' ') && event.target === well) {
      event.preventDefault()
      browse()
    }
  }
  const onBrowseClick = event => {
    event.stopPropagation()
    browse()
  }
  const onDragEnter = event => {
    if (!event.dataTransfer?.types.includes('Files')) return
    event.preventDefault()
    depth += 1
    setDrag(true)
  }
  const onDragOver = event => {
    if (!event.dataTransfer?.types.includes('Files')) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
    leanTo(event.clientX)
  }
  const onDragLeave = () => {
    depth = Math.max(0, depth - 1)
    if (!depth) setDrag(false)
  }
  const onDrop = event => {
    event.preventDefault()
    event.stopPropagation()
    depth = 0
    setDrag(false)
    const files = event.dataTransfer?.files
    if (files?.length) onFiles(files)
  }
  const onInputChange = () => {
    const files = [...(input.files || [])]
    input.value = ''
    if (files.length) onFiles(files)
  }
  const onPillClick = event => {
    const mode = event.currentTarget.dataset.mode
    if (mode === 'idle') browse()
    else if (mode === 'attention') slot.dispatchEvent(new CustomEvent('fuw:retry-all', { bubbles: true }))
    else if (mode === 'done') {
      dismissedSig = sigOf(currentTasks)
      update({ tasks: [], overall: 0, phase: 'idle' })
    }
  }

  well.addEventListener('click', onClick)
  well.addEventListener('keydown', onKeyDown)
  well.addEventListener('dragenter', onDragEnter)
  well.addEventListener('dragover', onDragOver)
  well.addEventListener('dragleave', onDragLeave)
  well.addEventListener('drop', onDrop)
  input.addEventListener('change', onInputChange)
  slot.querySelector('[data-part="browse"]').addEventListener('click', onBrowseClick)
  pill.addEventListener('click', onPillClick)

  // ---- live state ------------------------------------------------------------------
  let currentTasks = []
  const sigOf = list => list.map(t => `${t.id}:${t.status}`).join('|')

  function update({ tasks, overall, phase }) {
    currentTasks = tasks
    const sig = sigOf(tasks)
    // Tapping Done hides this batch until a new batch (new ids) arrives.
    const dismissed = dismissedSig !== null && sig === dismissedSig
    const shown = dismissed ? [] : tasks
    const effPhase = dismissed ? 'idle' : phase
    const effOverall = dismissed ? 0 : overall
    const shownSig = sigOf(shown)
    if (shownSig !== lastQueueSig) {
      renderQueue(rows, shown, labels())
      lastQueueSig = shownSig
    }
    updateQueueProgress(rows, shown)
    root.classList.toggle('fuw--has-files', shown.length > 0)

    // Cloud liquid follows the real overall fraction; green + check when done.
    setCloud(cloudRoot, effOverall, effPhase === 'done')
    root.dataset.phase = effPhase
    root.classList.toggle('fuw--done', effPhase === 'done')

    // Pill: idle / uploading / attention / processing / done.
    let mode = 'idle'
    let label = 'Browse files'
    if (effPhase === 'done') {
      mode = 'done'
      label = 'Done'
    } else if (effPhase === 'processing') {
      mode = 'processing'
      label = 'Finishing up…'
    } else if (effPhase === 'attention') {
      const failed = shown.filter(t => t.status === 'error').length
      mode = 'attention'
      label = `${failed} upload${failed === 1 ? '' : 's'} failed`
    } else if (effPhase === 'uploading') {
      const valid = shown.filter(t => t.status !== 'error')
      const doneCount = shown.filter(t => t.status === 'done').length
      mode = 'uploading'
      label = `Uploading ${Math.min(valid.length, doneCount + 1)} of ${valid.length}`
    }
    const next = updatePill(pill, mode, label, effOverall)
    if (next !== pill) {
      pill = next
      pill.addEventListener('click', onPillClick)
    }

    if (effPhase !== lastPhase) {
      if (effPhase === 'done') announce.textContent = 'All files uploaded'
      else if (effPhase === 'attention') announce.textContent = 'Some uploads failed. Retry to upload them again.'
      lastPhase = effPhase
    }
  }

  return {
    update,
    refreshLabels: applyLabels,
    destroy() {
      well.removeEventListener('click', onClick)
      well.removeEventListener('keydown', onKeyDown)
      well.removeEventListener('dragenter', onDragEnter)
      well.removeEventListener('dragover', onDragOver)
      well.removeEventListener('dragleave', onDragLeave)
      well.removeEventListener('drop', onDrop)
      input.removeEventListener('change', onInputChange)
      pill.removeEventListener('click', onPillClick)
    },
  }
}
