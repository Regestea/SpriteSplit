import { useState, type CSSProperties } from 'react'
import { Icon } from '../Icon'
import { LogoMark } from '../Logo'
import { Button, IconButton } from '../ui/Button'
import { PanelSection } from '../ui/PanelSection'
import { Splitter } from '../ui/Splitter'
import { StatusBar } from './StatusBar'

const MIN_LEFT = 248
const MAX_LEFT = 380
const MIN_RIGHT = 240
const MAX_RIGHT = 380
const DEFAULT_LEFT = 292
const DEFAULT_RIGHT = 286

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function Workspace({ onOpen }: { onOpen: () => void }) {
  const [leftWidth, setLeftWidth] = useState(DEFAULT_LEFT)
  const [rightWidth, setRightWidth] = useState(DEFAULT_RIGHT)

  const layoutStyle = {
    '--panel-left-width': `${leftWidth}px`,
    '--panel-right-width': `${rightWidth}px`
  } as CSSProperties

  return (
    <div className="workspace">
      <div className="workspace-body" style={layoutStyle}>
        <aside className="side-panel side-panel--left">
          <div className="panel-scroll">
            <div className="panel-heading">
              <span className="panel-eyebrow">Source</span>
              <span className="panel-meta">No image</span>
            </div>

            <div className="source-card is-empty">
              <span className="source-thumb">
                <Icon name="image" size={18} />
              </span>
              <span className="source-copy">
                <strong>No sprite sheet</strong>
                <span>Open a PNG, JPG, WebP or BMP</span>
              </span>
              <IconButton icon="open" label="Open sprite sheet" size="sm" onClick={onOpen} />
            </div>

            <PanelSection title="Background" icon="wand">
              <p className="panel-placeholder">
                Remove a flat background and clean up the edges. Controls unlock when a sheet is
                open.
              </p>
            </PanelSection>

            <PanelSection title="Slicing" icon="scan">
              <p className="panel-placeholder">
                Auto-detect sprites, slice by grid or draw rectangles yourself.
              </p>
            </PanelSection>
          </div>
        </aside>

        <Splitter
          side="left"
          onResize={(delta) => setLeftWidth((width) => clamp(width + delta, MIN_LEFT, MAX_LEFT))}
          onReset={() => setLeftWidth(DEFAULT_LEFT)}
        />

        <main className="canvas-region">
          <div className="canvas-toolbar">
            <div className="tool-group">
              <IconButton icon="cursor" label="Select" size="sm" active />
              <IconButton icon="hand" label="Pan" size="sm" />
              <IconButton icon="plus" label="Add sprite" size="sm" />
            </div>
            <span className="toolbar-divider" />
            <div className="tool-group">
              <IconButton icon="zoom-out" label="Zoom out" size="sm" />
              <IconButton icon="zoom-in" label="Zoom in" size="sm" />
              <IconButton icon="fit" label="Fit to view" size="sm" />
            </div>
            <span className="toolbar-spacer" />
            <div className="canvas-toolbar-note">
              <Icon name="sparkles" size={13} />
              Auto-detect sprites from the alpha mask
            </div>
          </div>

          <div className="canvas-stage checkerboard">
            <div className="canvas-empty">
              <div className="canvas-empty-mark">
                <LogoMark size={46} />
              </div>
              <h2>Your canvas is waiting</h2>
              <p>Open a sprite sheet to remove its background and split it into sprites.</p>
              <Button variant="primary" icon="open" onClick={onOpen}>
                Open sprite sheet
              </Button>
            </div>

            <div className="canvas-zoom-controls" aria-label="Zoom controls">
              <IconButton icon="zoom-out" label="Zoom out" size="sm" />
              <span className="canvas-zoom-value">100%</span>
              <IconButton icon="zoom-in" label="Zoom in" size="sm" />
              <span className="toolbar-divider" />
              <IconButton icon="fit" label="Fit to view" size="sm" />
            </div>
          </div>
        </main>

        <Splitter
          side="right"
          onResize={(delta) => setRightWidth((width) => clamp(width - delta, MIN_RIGHT, MAX_RIGHT))}
          onReset={() => setRightWidth(DEFAULT_RIGHT)}
        />

        <aside className="side-panel side-panel--right">
          <header className="sprite-panel-head">
            <div>
              <span className="panel-eyebrow">Sprites</span>
              <span className="panel-meta">0 detected</span>
            </div>
            <div className="sprite-panel-actions">
              <IconButton icon="select-all" label="Select all" size="sm" disabled />
              <IconButton icon="sort" label="Sort row-major" size="sm" disabled />
            </div>
          </header>

          <div className="sprite-list-empty">
            <span className="sprite-list-empty-icon">
              <Icon name="layers" size={22} />
            </span>
            <h3>No sprites yet</h3>
            <p>Detected sprites will appear here with their sizes and order.</p>
          </div>
        </aside>
      </div>

      <StatusBar spriteCount={0} sourceWidth={undefined} />
    </div>
  )
}
