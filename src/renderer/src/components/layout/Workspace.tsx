import { useState, type CSSProperties, type ReactNode } from 'react'
import { cx } from '@renderer/lib/cx'
import { extensionOf, formatBytes, formatPercent, formatZoom } from '@renderer/lib/format'
import { editorStore, useEditorSelector } from '@renderer/state/editorStore'
import { Icon } from '../Icon'
import { BackgroundPanel } from '../editor/BackgroundPanel'
import { CanvasStage } from '../canvas/CanvasStage'
import { SourceThumb } from '../editor/SourceThumb'
import { IconButton } from '../ui/Button'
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

function InfoRow({
  label,
  children,
  mono = false
}: {
  label: string
  children: ReactNode
  mono?: boolean
}) {
  return (
    <div className="info-row">
      <dt>{label}</dt>
      <dd className={cx(mono && 'is-mono')}>{children}</dd>
    </div>
  )
}

export function Workspace({ onOpen }: { onOpen: () => void }) {
  const sheet = useEditorSelector((state) => state.sheet)
  const view = useEditorSelector((state) => state.view)
  const cursor = useEditorSelector((state) => state.cursor)
  const tool = useEditorSelector((state) => state.tool)
  const status = useEditorSelector((state) => state.status)
  const loadingLabel = useEditorSelector((state) => state.loadingLabel)
  const sprites = useEditorSelector((state) => state.sprites)
  const background = useEditorSelector((state) => state.background)
  const backgroundStats = useEditorSelector((state) => state.backgroundStats)
  const mattePending = useEditorSelector((state) => state.mattePending)

  const [leftWidth, setLeftWidth] = useState(DEFAULT_LEFT)
  const [rightWidth, setRightWidth] = useState(DEFAULT_RIGHT)

  if (!sheet) return null

  const layoutStyle = {
    '--panel-left-width': `${leftWidth}px`,
    '--panel-right-width': `${rightWidth}px`
  } as CSSProperties

  const loading = status === 'loading'
  const format = extensionOf(sheet.name)
  const colors = sheet.analysis.uniqueColors

  return (
    <div className="workspace">
      <div className="workspace-body" style={layoutStyle}>
        <aside className="side-panel side-panel--left">
          <div className="panel-scroll">
            <div className="panel-heading">
              <span className="panel-eyebrow">Source</span>
              <span className="panel-meta">{format || 'Image'}</span>
            </div>

            <div className="source-card" title={sheet.path ?? sheet.name}>
              <span className="source-thumb">
                <SourceThumb sheet={sheet} />
              </span>
              <span className="source-copy">
                <strong>{sheet.name}</strong>
                <span>
                  {sheet.width} × {sheet.height} · {formatBytes(sheet.sizeBytes)}
                </span>
              </span>
              <IconButton icon="open" label="Replace sprite sheet" size="sm" onClick={onOpen} />
            </div>

            <PanelSection title="Sheet info" icon="image" badge={format || undefined}>
              <dl className="info-list">
                <InfoRow label="Dimensions" mono>
                  {sheet.width} × {sheet.height} px
                </InfoRow>
                <InfoRow label="File size" mono>
                  {formatBytes(sheet.sizeBytes)}
                </InfoRow>
                <InfoRow label="Colors" mono>
                  {colors >= 4096 ? '4096+' : `~${colors}`}
                </InfoRow>
                <InfoRow label="Transparency" mono>
                  {formatPercent(backgroundStats?.removedRatio ?? sheet.analysis.transparentRatio)}
                </InfoRow>
                <InfoRow label="Background">
                  {background.mode === 'alpha' ? (
                    <span className="info-text">Transparent</span>
                  ) : (
                    <span className="info-color">
                      <span className="color-swatch" style={{ background: background.color }} />
                      <span className="is-mono">{background.color.toUpperCase()}</span>
                    </span>
                  )}
                </InfoRow>
                <InfoRow label="Edge style">
                  {(backgroundStats?.edge ?? sheet.analysis.suggestedEdge) === 'hard'
                    ? 'Hard / pixel'
                    : 'Soft / HD'}
                </InfoRow>
              </dl>
            </PanelSection>

            <BackgroundPanel />

            <PanelSection title="Slicing" icon="scan">
              <div className="panel-callout">
                <span className="panel-callout-icon">
                  <Icon name="scan" size={15} />
                </span>
                <div className="panel-callout-copy">
                  <strong>Detection not configured</strong>
                  <p>Auto-detect sprites or slice by grid to build the sprite list.</p>
                </div>
              </div>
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
              <IconButton
                icon="cursor"
                label="Select tool"
                size="sm"
                active={tool === 'select'}
                onClick={() => editorStore.setTool('select')}
              />
              <IconButton
                icon="hand"
                label="Pan tool"
                size="sm"
                active={tool === 'pan'}
                onClick={() => editorStore.setTool('pan')}
              />
              <IconButton
                icon="pipette"
                label={background.mode === 'alpha' ? 'Pick key color (Alpha mode)' : 'Pick key color'}
                size="sm"
                active={tool === 'eyedropper'}
                disabled={background.mode === 'alpha'}
                onClick={() =>
                  editorStore.setTool(tool === 'eyedropper' ? 'select' : 'eyedropper')
                }
              />
            </div>
            <span className="toolbar-divider" />
            <div className="tool-group">
              <IconButton
                icon="zoom-out"
                label="Zoom out"
                size="sm"
                onClick={() => editorStore.zoomBy(1 / 1.4)}
              />
              <IconButton
                icon="zoom-in"
                label="Zoom in"
                size="sm"
                onClick={() => editorStore.zoomBy(1.4)}
              />
              <IconButton
                icon="fit"
                label="Fit to view"
                shortcut="0"
                size="sm"
                onClick={() => editorStore.fitView()}
              />
              <button
                type="button"
                className="toolbar-zoom"
                title="Zoom to 100%"
                onClick={() => editorStore.actualSize()}
              >
                {formatZoom(view.zoom)}
              </button>
            </div>
            <span className="toolbar-spacer" />
            <div className="canvas-toolbar-note">
              {mattePending ? (
                <>
                  <span className="spinner spinner--tiny" />
                  Updating preview…
                </>
              ) : tool === 'eyedropper' ? (
                <>
                  <Icon name="pipette" size={13} />
                  Click a pixel to pick the key color
                </>
              ) : background.mode === 'alpha' ? (
                <>
                  <Icon name="circle-check" size={13} />
                  Alpha preserved
                </>
              ) : (
                <>
                  <Icon name="wand" size={13} />
                  Background removed ·{' '}
                  {formatPercent(backgroundStats?.removedRatio ?? 0)}
                </>
              )}
            </div>
          </div>

          <CanvasStage />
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
              <span className="panel-meta">{sprites.length} detected</span>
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
            <p>Detected sprites will appear here in row-major order, ready to review and export.</p>
          </div>
        </aside>
      </div>

      <StatusBar
        spriteCount={sprites.length}
        sourceWidth={sheet.width}
        sourceHeight={sheet.height}
        zoom={view.zoom}
        cursor={cursor}
        busy={loading}
        busyLabel={loadingLabel ?? undefined}
        message="Sheet loaded"
      />
    </div>
  )
}
