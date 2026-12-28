import { FlipHorizontal2, PawPrint, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { useRef, useState, type DragEvent, type FormEvent } from 'react'
import { MAX_IMAGE_BYTES } from '../../../../shared/defaults'
import type { AppConfig, AvatarItem } from '../../../../shared/types'
import { Label, Range } from './controls'

type Edit = { mode: 'rename' | 'delete'; avatar: AvatarItem }

export function AvatarManager({ appearance, update }: {
  appearance: AppConfig['appearance']
  update: (patch: Partial<AppConfig['appearance']>) => void
}) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [edit, setEdit] = useState<Edit>()
  const [name, setName] = useState('')
  const [editError, setEditError] = useState('')
  const depth = useRef(0)
  const dialog = useRef<HTMLDialogElement>(null)

  async function upload(file?: File) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      if (file && file.size > MAX_IMAGE_BYTES) {
        setError('图片大小不能超过 10 MB。')
        return
      }
      const result = file
        ? await window.api.uploadAvatarFromBuffer({ name: file.name, mimeType: file.type, bytes: new Uint8Array(await file.arrayBuffer()) })
        : await window.api.pickAndUploadAvatar()
      if (!result.ok && result.error) setError(result.error)
    } catch {
      setError('无法上传图片，请重试。')
    } finally {
      setBusy(false)
    }
  }

  function drop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    event.stopPropagation()
    depth.current = 0
    setDragging(false)
    if (event.dataTransfer.files.length > 1) {
      setError('请一次拖入一张图片。')
      return
    }
    const file = event.dataTransfer.files.item(0)
    if (file) void upload(file)
  }

  function startEdit(mode: Edit['mode'], avatar: AvatarItem) {
    setEdit({ mode, avatar })
    setName(avatar.name)
    setEditError('')
    dialog.current?.showModal()
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!edit) return
    setEditError('')
    try {
      if (edit.mode === 'rename') {
        if (!name.trim()) { setEditError('请输入形象名称。'); return }
        await window.api.renameAvatar(edit.avatar.id, name)
      } else {
        await window.api.deleteAvatar(edit.avatar.id)
      }
      dialog.current?.close()
    } catch {
      setEditError('无法保存形象修改，请重试。')
    }
  }

  return <div className={`avatar-manager ${dragging ? 'is-dragging' : ''}`}
    onDragEnter={event => {
      if (!event.dataTransfer.types.includes('Files')) return
      event.preventDefault()
      depth.current += 1
      setDragging(true)
    }}
    onDragOver={event => {
      if (!event.dataTransfer.types.includes('Files')) return
      event.preventDefault()
      event.dataTransfer.dropEffect = 'copy'
    }}
    onDragLeave={() => {
      depth.current = Math.max(0, depth.current - 1)
      if (depth.current === 0) setDragging(false)
    }}
    onDrop={drop}>
    <div className="setting-row divided"><Label icon={PawPrint}>形象</Label></div>
    <div className="avatar-grid" role="group" aria-label="选择形象">
      {appearance.avatars.map(avatar => <div className="avatar-item" key={avatar.id}>
        <button className="avatar-choice pill" aria-pressed={appearance.selectedAvatarId === avatar.id}
          title={avatar.name} onClick={() => update({ selectedAvatarId: avatar.id })}>
          <img src={avatar.url} alt="" draggable={false} />
          <span>{avatar.name}</span>
        </button>
        {avatar.source === 'custom' && <div className="avatar-actions">
          <button aria-label={`重命名 ${avatar.name}`} title="重命名" onClick={() => startEdit('rename', avatar)}><Pencil size={11} /></button>
          <button aria-label={`删除 ${avatar.name}`} title="删除" onClick={() => startEdit('delete', avatar)}><Trash2 size={11} /></button>
        </div>}
      </div>)}
      <button className="avatar-upload" onClick={() => void upload()} disabled={busy}><Plus size={14} />{busy ? '正在上传' : '上传形象'}</button>
    </div>
    {dragging && <div className="avatar-drop-hint">松开以上传图片或 GIF</div>}
    {error && <p className="inline-error" role="alert">{error}</p>}
    <Range label="大小" value={Math.round(appearance.avatarScale * 100)} min={70} max={130} step={5}
      onChange={value => update({ avatarScale: value / 100 })}>
      <button className="tiny-button" aria-label="重置形象大小" title="重置形象大小" onClick={() => update({ avatarScale: 1 })}><RotateCcw size={13} /></button>
      <button className="pill mirror-button" aria-pressed={appearance.avatarFlipX}
        onClick={() => update({ avatarFlipX: !appearance.avatarFlipX })}><FlipHorizontal2 size={14} />镜像</button>
    </Range>
    <dialog className="dialog avatar-dialog" ref={dialog} aria-labelledby="avatar-dialog-title">
      <form onSubmit={submit}>
        <h2 id="avatar-dialog-title">{edit?.mode === 'rename' ? '重命名形象' : '删除形象'}</h2>
        {edit?.mode === 'rename'
          ? <label className="dialog-field">新名称<input autoFocus maxLength={16} aria-label="新名称" value={name}
            onChange={event => setName(Array.from(event.currentTarget.value).slice(0, 8).join(''))} required /></label>
          : <p>确定删除「{edit?.avatar.name}」？</p>}
        {editError && <p className="inline-error" role="alert">{editError}</p>}
        <div className="dialog-actions">
          <button type="button" className="plain-button" onClick={() => dialog.current?.close()}>取消</button>
          <button type="submit" className={edit?.mode === 'delete' ? 'danger-button' : 'blue-button'}>
            {edit?.mode === 'delete' ? '删除' : '保存'}
          </button>
        </div>
      </form>
    </dialog>
  </div>
}
