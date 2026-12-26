import { useEffect, useRef, useState } from 'react'
import type { Board } from '../game/board'
import { exportBoard, importBoard, maxImportBytes, maxSaveName, readLibrary, saveNamedBoard } from '../game/storage'
import type { SavedBoard } from '../game/storage'
import { Dialog } from './Dialogs'

function message(error: unknown): string {
  if (error instanceof Error && !(error instanceof DOMException)) return error.message
  return 'ブラウザの保存領域またはファイルを利用できませんでした。'
}

function download(board: Board) {
  const url = URL.createObjectURL(new Blob([exportBoard(board)], { type: 'application/json' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'dice-lab-board.json'
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function FilesDialog({ mode, board, onClose, onLoad, onSaved }: {
  mode: 'save' | 'load'; board: Board; onClose: () => void;
  onLoad: (board: Board, name: string) => void; onSaved: (name: string) => void;
}) {
  const [name, setName] = useState('')
  const [selectedName, setSelectedName] = useState('')
  const [overwrite, setOverwrite] = useState('')
  const [error, setError] = useState('')
  const [reading, setReading] = useState(false)
  const active = useRef(true)
  const [library] = useState<{ entries: readonly SavedBoard[]; error: string }>(() => {
    try { return { entries: readLibrary(localStorage), error: '' } } catch (error) { return { entries: [], error: message(error) } }
  })

  useEffect(() => {
    active.current = true
    return () => { active.current = false }
  }, [])

  function save(allowOverwrite: boolean) {
    setError('')
    try {
      if (!saveNamedBoard(localStorage, name, board, allowOverwrite)) {
        setOverwrite(name.trim())
        return
      }
      onSaved(name.trim())
    } catch (error) { setError(message(error)) }
  }

  async function readFile(file: File) {
    setError('')
    setReading(true)
    try {
      if (file.size > maxImportBytes) throw new Error('1 MB 以下の JSON ファイルを選んでください。')
      const loaded = importBoard(await file.text())
      if (active.current) onLoad(loaded, file.name)
    } catch (error) {
      if (active.current) setError(message(error))
    } finally {
      if (active.current) setReading(false)
    }
  }

  const selected = library.entries.find(({ name }) => name === selectedName)

  return (
    <Dialog title={mode === 'save' ? '盤面を保存' : '盤面を読み込む'} onClose={onClose}>
      <div className="file-controls">
        {mode === 'save' ? (
          <form onSubmit={(event) => { event.preventDefault(); save(false) }}>
            <label>保存名<input value={name} maxLength={maxSaveName} onChange={(event) => { setName(event.target.value); setOverwrite('') }} required /></label>
            <button type="submit" className="button primary" disabled={!name.trim() || !!overwrite}>名前を付けて保存</button>
            {overwrite && (
              <div className="overwrite-box">
                <p>「{overwrite}」を上書きしますか？</p>
                <div className="dialog-actions">
                  <button type="button" className="button" onClick={() => setOverwrite('')}>キャンセル</button>
                  <button type="button" className="button danger" onClick={() => save(true)}>上書き</button>
                </div>
              </div>
            )}
          </form>
        ) : (
          <>
            <div>
              <label htmlFor="saved-board">保存済み盤面</label>
              <select id="saved-board" value={selectedName} onChange={(event) => setSelectedName(event.target.value)}>
                <option value="">{library.entries.length ? '盤面を選択' : '保存済みの盤面はありません'}</option>
                {library.entries.map(({ name }) => <option key={name}>{name}</option>)}
              </select>
            </div>
            <button type="button" className="button primary" disabled={!selected || reading} onClick={() => { if (selected) onLoad(selected.board, selected.name) }}>選択した盤面を読み込む</button>
            <label>JSON インポート<input type="file" accept=".json,application/json" disabled={reading} onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (file) void readFile(file)
            }} /></label>
          </>
        )}
        {(error || library.error) && <p className="error-message" role="alert">{error || library.error}</p>}
        <div className="dialog-actions">
          <button type="button" className="button" onClick={onClose}>閉じる</button>
          {mode === 'save' && <button type="button" className="button" onClick={() => download(board)}>JSON エクスポート</button>}
        </div>
      </div>
    </Dialog>
  )
}
