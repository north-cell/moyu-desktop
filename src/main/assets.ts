import { randomUUID } from 'node:crypto'
import { constants } from 'node:fs'
import { lstat, mkdir, open, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { basename, extname, isAbsolute, join, resolve } from 'node:path'
import { protocol } from 'electron'
import { BUILTIN_AVATARS, FILE_NAME_PATTERN, IMAGE_EXTENSIONS, MAX_IMAGE_BYTES } from '../shared/defaults'
import type { AvatarItem, AvatarUpload } from '../shared/types'
import { ConfigStore, customAssetUrl, shortName } from './store'

type Folder = 'avatars' | 'backgrounds'

const mime: Record<string, string> = {
  gif: 'image/gif', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp',
}
export const imageFilter = { name: '图片与 GIF', extensions: IMAGE_EXTENSIONS }

export function registerAssetScheme(): void {
  protocol.registerSchemesAsPrivileged([
    { scheme: 'moyu-asset', privileges: { standard: true, secure: true, supportFetchAPI: true } },
  ])
}

function validate(name: string, bytes: Buffer): string {
  const ext = extname(name).toLowerCase().slice(1)
  if (!IMAGE_EXTENSIONS.includes(ext)) throw new Error('请选择 GIF、PNG、JPG 或 WebP 图片。')
  if (bytes.length > MAX_IMAGE_BYTES) throw new Error('图片大小不能超过 10 MB。')
  const gif = /^GIF8[79]a$/.test(bytes.toString('ascii', 0, 6)) &&
    bytes.length > 14 && bytes.readUInt16LE(6) > 0 && bytes.readUInt16LE(8) > 0
  const png = bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) &&
    bytes.length >= 33 && bytes.toString('ascii', 12, 16) === 'IHDR' &&
    bytes.readUInt32BE(16) > 0 && bytes.readUInt32BE(20) > 0
  const jpeg = bytes.length > 12 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  const webp = bytes.length > 20 && bytes.toString('ascii', 0, 4) === 'RIFF' &&
    bytes.toString('ascii', 8, 12) === 'WEBP' && bytes.readUInt32LE(4) + 8 <= bytes.length
  const valid: Record<string, boolean> = { gif, png, jpg: jpeg, jpeg, webp }
  if (!valid[ext]) throw new Error('图片格式不匹配或文件已损坏。')
  return ext
}

async function bytesFromPath(path: string): Promise<Buffer> {
  if (typeof path !== 'string' || !isAbsolute(path) || /^[/\\]{2}/.test(path)) {
    throw new Error('请选择本机磁盘上的图片。')
  }
  if (!(await lstat(path)).isFile()) throw new Error('请选择普通图片文件。')
  const file = await open(path, constants.O_RDONLY)
  try {
    const stat = await file.stat()
    if (!stat.isFile()) throw new Error('请选择普通图片文件。')
    if (stat.size > MAX_IMAGE_BYTES) throw new Error('图片大小不能超过 10 MB。')
    const bytes = Buffer.alloc(stat.size + 1)
    let offset = 0
    while (offset < bytes.length) {
      const { bytesRead } = await file.read(bytes, offset, bytes.length - offset, offset)
      if (!bytesRead) break
      offset += bytesRead
    }
    return bytes.subarray(0, offset)
  } finally {
    await file.close()
  }
}

export class Assets {
  constructor(private readonly directory: string, private readonly store: ConfigStore) {}

  installProtocol(): void {
    protocol.handle('moyu-asset', async request => {
      if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405 })
      const url = new URL(request.url)
      const folder = url.hostname
      const name = url.pathname.slice(1)
      if ((folder !== 'avatars' && folder !== 'backgrounds') || !FILE_NAME_PATTERN.test(name) ||
        url.username || url.password || url.port || url.search) return new Response(null, { status: 404 })
      try {
        const path = join(await this.assetDirectory(folder), name)
        const stat = await lstat(path)
        if (!stat.isFile() || stat.size > MAX_IMAGE_BYTES) return new Response(null, { status: 404 })
        const bytes = request.method === 'HEAD' ? null : new Uint8Array(await readFile(path))
        return new Response(bytes, {
          headers: {
            'Content-Type': mime[extname(name).slice(1).toLowerCase()],
            'Content-Length': String(stat.size),
            'X-Content-Type-Options': 'nosniff',
            'Cache-Control': 'no-store',
          },
        })
      } catch {
        return new Response(null, { status: 404 })
      }
    })
  }

  async importAvatarPath(path: string): Promise<AvatarItem> {
    return this.importAvatar(basename(path), await bytesFromPath(path))
  }

  async importAvatarBuffer(payload: AvatarUpload): Promise<AvatarItem> {
    if (typeof payload?.name !== 'string' || !(payload.bytes instanceof Uint8Array)) {
      throw new Error('无法读取图片，请重新选择。')
    }
    if (payload.bytes.byteLength > MAX_IMAGE_BYTES) throw new Error('图片大小不能超过 10 MB。')
    return this.importAvatar(basename(payload.name), Buffer.from(payload.bytes))
  }

  async importBackground(path: string): Promise<string> {
    const bytes = await bytesFromPath(path)
    const saved = await this.save('backgrounds', path, bytes)
    const previous = this.store.current.appearance.backgroundImageFileName
    try {
      this.store.update({ appearance: { backgroundType: 'image', backgroundImageFileName: saved.name } })
    } catch (error) {
      await rm(saved.path, { force: true })
      throw error
    }
    if (previous) await this.remove('backgrounds', previous)
    return customAssetUrl('backgrounds', saved.name)
  }

  async clearBackground(): Promise<ReturnType<ConfigStore['update']>> {
    const previous = this.store.current.appearance.backgroundImageFileName
    const config = this.store.update({ appearance: { backgroundImageFileName: null } })
    if (previous) await this.remove('backgrounds', previous)
    return config
  }

  renameAvatar(id: string, newName: string) {
    const name = shortName(newName, 8)
    if (!name) throw new Error('请输入形象名称。')
    const avatars = this.store.current.appearance.avatars
    const avatar = avatars.find(item => item.id === id && item.source === 'custom')
    if (!avatar) throw new Error('只可重命名自定义形象。')
    return this.store.update({ appearance: { avatars: avatars.map(item => item.id === id ? { ...item, name } : item) } })
  }

  async deleteAvatar(id: string) {
    const { avatars, selectedAvatarId } = this.store.current.appearance
    const avatar = avatars.find(item => item.id === id && item.source === 'custom')
    if (!avatar?.fileName) throw new Error('只可删除自定义形象。')
    const config = this.store.update({
      appearance: {
        avatars: avatars.filter(item => item.id !== id),
        selectedAvatarId: selectedAvatarId === id ? BUILTIN_AVATARS[0].id : selectedAvatarId,
      },
    })
    await this.remove('avatars', avatar.fileName)
    return config
  }

  private async assetDirectory(folder: Folder): Promise<string> {
    const root = await realpath(this.directory)
    const directory = join(root, folder)
    await mkdir(directory, { recursive: true })
    if (resolve(await realpath(directory)) !== resolve(directory)) throw new Error('无法访问本地素材目录。')
    return directory
  }

  private async save(folder: Folder, sourceName: string, bytes: Buffer) {
    const ext = validate(sourceName, bytes)
    const id = randomUUID()
    const name = `${id}.${ext}`
    const path = join(await this.assetDirectory(folder), name)
    try {
      await writeFile(path, bytes, { flag: 'wx' })
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') await rm(path, { force: true })
      throw error
    }
    return { id, name, path }
  }

  private async remove(folder: Folder, name: string) {
    if (FILE_NAME_PATTERN.test(name)) await rm(join(await this.assetDirectory(folder), name), { force: true })
  }

  private async importAvatar(sourceName: string, bytes: Buffer): Promise<AvatarItem> {
    const saved = await this.save('avatars', sourceName, bytes)
    const avatar: AvatarItem = {
      id: saved.id, name: shortName(basename(sourceName, extname(sourceName)), 8) || '自定义形象',
      source: 'custom', fileName: saved.name, url: customAssetUrl('avatars', saved.name), createdAt: Date.now(),
    }
    try {
      this.store.addAvatar(avatar)
      return avatar
    } catch (error) {
      await rm(saved.path, { force: true })
      throw error
    }
  }
}
