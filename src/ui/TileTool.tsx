import { useState } from 'react'
import { maxTileIcon, maxTileLabel, tileDefaults, tileKinds } from '../game/board'
import type { Position, TileStyle } from '../game/board'
import { coordinateLabel } from './BoardGrid'
import { tileLabels } from './tileLabels'

export function TileTool({ position, tile, onApply }: {
  position: Position; tile: TileStyle | undefined; onApply: (tile: TileStyle | null) => void
}) {
  const [draft, setDraft] = useState<TileStyle | null>(tile ?? null)

  return (
    <form className="tile-form" onSubmit={(event) => {
      event.preventDefault()
      onApply(draft && { ...draft, icon: draft.icon.trim(), label: draft.label.trim() })
    }}>
      <label htmlFor="tile-kind">{coordinateLabel(position)} の種類</label>
      <select id="tile-kind" value={draft?.kind ?? 'normal'} onChange={(event) => {
        const kind = tileKinds.find((kind) => kind === event.target.value)
        setDraft(kind ? tileDefaults[kind] : null)
      }}>
        <option value="normal">通常マス</option>
        {tileKinds.map((kind) => <option key={kind} value={kind}>{tileLabels[kind]}</option>)}
      </select>
      {draft && (
        <>
          <div className="field-pair">
            <label>マスの色<input type="color" value={draft.color} onChange={(event) => setDraft({ ...draft, color: event.target.value })} /></label>
            <label>アイコン<input value={draft.icon} maxLength={maxTileIcon} onChange={(event) => setDraft({ ...draft, icon: event.target.value })} /></label>
          </div>
          <label>ラベル<input value={draft.label} maxLength={maxTileLabel} onChange={(event) => setDraft({ ...draft, label: event.target.value })} /></label>
        </>
      )}
      <button type="submit" className="button primary">マスに適用</button>
    </form>
  )
}
