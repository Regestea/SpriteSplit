import { useEffect, useRef } from 'react'
import { cx } from '@renderer/lib/cx'
import { useEditorSelector, editorStore } from '@renderer/state/editorStore'
import { Icon } from '../Icon'

function spriteName(index: number): string {
  return String(index + 1).padStart(3, '0')
}

export function SpriteList() {
  const sprites = useEditorSelector((state) => state.sprites)
  const selectedIndex = useEditorSelector((state) => state.selectedIndex)
  const detecting = useEditorSelector((state) => state.detecting)
  const error = useEditorSelector((state) => state.detectionError)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (selectedIndex === null) return
    const row = listRef.current?.querySelector<HTMLElement>(
      `[data-sprite-index="${selectedIndex}"]`
    )
    row?.scrollIntoView({ block: 'nearest' })
  }, [selectedIndex])

  if (sprites.length === 0) {
    return (
      <div className="sprite-list-empty">
        {detecting ? (
          <>
            <span className="spinner" />
            <h3>Detecting sprites…</h3>
            <p>Looking for separate groups of visible pixels on the sheet.</p>
          </>
        ) : error ? (
          <>
            <span className="sprite-list-empty-icon is-error">
              <Icon name="alert" size={22} />
            </span>
            <h3>Detection failed</h3>
            <p>{error}</p>
          </>
        ) : (
          <>
            <span className="sprite-list-empty-icon">
              <Icon name="layers" size={22} />
            </span>
            <h3>No sprites yet</h3>
            <p>
              Detect sprites automatically, or lower the minimum size if small parts are being
              ignored.
            </p>
          </>
        )}
      </div>
    )
  }

  return (
    <div
      ref={listRef}
      className="sprite-list"
      role="listbox"
      aria-label="Detected sprites"
    >
      {sprites.map((sprite, index) => {
        const selected = index === selectedIndex
        return (
          <div
            key={`${sprite.x}:${sprite.y}:${sprite.w}:${sprite.h}:${index}`}
            className={cx('sprite-row', selected && 'is-active', sprite.excluded && 'is-excluded')}
            data-sprite-index={index}
          >
            <button
              type="button"
              role="option"
              aria-selected={selected}
              className="sprite-row-button"
              onClick={() => editorStore.selectSprite(selected ? null : index)}
            >
              <span className="sprite-row-index">{spriteName(index)}</span>
              <span className="sprite-row-copy">
                <span className="sprite-row-name">Sprite {spriteName(index)}</span>
                <span className="sprite-row-meta">
                  {sprite.w} × {sprite.h} px
                  <span className="sprite-row-sep">·</span>
                  {sprite.x}, {sprite.y}
                </span>
              </span>
            </button>
            <button
              type="button"
              className={cx('sprite-row-action', sprite.excluded && 'is-off')}
              aria-label={
                sprite.excluded ? `Include sprite ${spriteName(index)}` : `Exclude sprite ${spriteName(index)}`
              }
              aria-pressed={sprite.excluded}
              title={sprite.excluded ? 'Excluded from export' : 'Exclude from export'}
              onClick={() => editorStore.toggleSpriteExcluded(index)}
            >
              <Icon name={sprite.excluded ? 'ban' : 'eye'} size={13} />
            </button>
          </div>
        )
      })}
    </div>
  )
}
