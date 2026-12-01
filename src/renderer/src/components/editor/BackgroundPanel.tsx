import type { BackgroundMode, EdgeStyle } from '@shared/types'
import { cx } from '@renderer/lib/cx'
import { formatPercent } from '@renderer/lib/format'
import { editorStore, useEditorSelector } from '@renderer/state/editorStore'
import { resetBackground, updateBackground } from '@renderer/state/background'
import { Icon } from '../Icon'
import { IconButton } from '../ui/Button'
import { PanelSection } from '../ui/PanelSection'
import { Segmented } from '../ui/Segmented'
import { Slider } from '../ui/Slider'
import { Toggle } from '../ui/Toggle'

const MODE_OPTIONS: { value: BackgroundMode; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'color', label: 'Color' },
  { value: 'alpha', label: 'Alpha' }
]

const EDGE_OPTIONS: { value: EdgeStyle; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'hard', label: 'Hard' },
  { value: 'soft', label: 'Soft' }
]

const MODE_HINTS: Record<BackgroundMode, string> = {
  auto: 'Detected background color. Raise tolerance for noisy or compressed sheets.',
  color: 'Removes the chosen key color and colors close to it.',
  alpha: 'Existing transparency is kept as-is. Edge cleanup still applies.'
}

function HexColorField({
  value,
  disabled,
  onCommit
}: {
  value: string
  disabled: boolean
  onCommit: (color: string) => void
}) {
  const resetInput = (input: HTMLInputElement): void => {
    input.value = value.replace('#', '').toUpperCase()
  }

  const commit = (input: HTMLInputElement): void => {
    const normalized = input.value.trim().replace(/^#/, '')

    if (/^[0-9a-f]{6}$/i.test(normalized)) {
      const next = `#${normalized.toLowerCase()}`
      if (next === value) resetInput(input)
      else onCommit(next)
      return
    }

    resetInput(input)
  }

  return (
    <label className="hex-field">
      <span aria-hidden="true">#</span>
      <input
        key={value}
        type="text"
        defaultValue={value.replace('#', '').toUpperCase()}
        maxLength={6}
        spellCheck={false}
        disabled={disabled}
        aria-label="Background color hex value"
        onBlur={(event) => commit(event.currentTarget)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            event.currentTarget.blur()
          } else if (event.key === 'Escape') {
            event.currentTarget.value = value.replace('#', '').toUpperCase()
            event.currentTarget.blur()
          }
        }}
      />
    </label>
  )
}

export function BackgroundPanel() {
  const background = useEditorSelector((state) => state.background)
  const stats = useEditorSelector((state) => state.backgroundStats)
  const pending = useEditorSelector((state) => state.mattePending)
  const error = useEditorSelector((state) => state.matteError)
  const tool = useEditorSelector((state) => state.tool)
  const sheet = useEditorSelector((state) => state.sheet)

  const alphaMode = background.mode === 'alpha'
  const picking = tool === 'eyedropper'
  const resolvedEdge =
    background.edgeStyle === 'auto'
      ? stats?.edge ?? sheet?.analysis.suggestedEdge ?? 'soft'
      : background.edgeStyle
  const softnessLocked = resolvedEdge === 'hard'

  return (
    <PanelSection
      title="Background"
      icon="wand"
      actions={
        <IconButton
          icon="refresh"
          label="Reset background settings"
          size="sm"
          onClick={resetBackground}
        />
      }
    >
      <div className="bg-controls">
        <Segmented
          full
          label="Background removal mode"
          value={background.mode}
          options={MODE_OPTIONS}
          onChange={(mode) => updateBackground({ mode })}
        />

        <p className="bg-hint">{MODE_HINTS[background.mode]}</p>

        {!alphaMode && (
          <>
            <div className="field-row">
              <span className="field-label">Key color</span>
              <div className="color-control">
                <label
                  className="color-well"
                  style={{ background: background.color }}
                  title={background.color.toUpperCase()}
                >
                  <input
                    type="color"
                    value={background.color}
                    aria-label="Background color"
                    onChange={(event) =>
                      updateBackground({ mode: 'color', color: event.currentTarget.value })
                    }
                  />
                </label>
                <HexColorField
                  value={background.color}
                  disabled={false}
                  onCommit={(color) => updateBackground({ mode: 'color', color })}
                />
                <IconButton
                  icon="pipette"
                  label={picking ? 'Cancel color picker' : 'Pick color from canvas'}
                  size="sm"
                  active={picking}
                  onClick={() => editorStore.setTool(picking ? 'select' : 'eyedropper')}
                />
              </div>
            </div>

            <Slider
              label="Tolerance"
              value={background.tolerance}
              min={0}
              max={100}
              onChange={(tolerance) => updateBackground({ tolerance })}
              formatValue={(value) => String(value)}
            />
            <Slider
              label="Softness"
              value={background.softness}
              min={0}
              max={100}
              disabled={softnessLocked}
              hint={softnessLocked ? 'soft edges' : undefined}
              onChange={(softness) => updateBackground({ softness })}
              formatValue={(value) => String(value)}
            />

            <div className="toggle-stack">
              <Toggle
                label="Contiguous"
                description="Only clear color connected to the border"
                checked={background.contiguous}
                onChange={(contiguous) => updateBackground({ contiguous })}
              />
              <Toggle
                label="Remove enclosed"
                description="Clear matching color inside sprites"
                checked={background.removeEnclosed}
                disabled={!background.contiguous}
                onChange={(removeEnclosed) => updateBackground({ removeEnclosed })}
              />
              <Toggle
                label="Spill removal"
                description="Neutralize background fringe on edges"
                checked={background.spill}
                onChange={(spill) => updateBackground({ spill })}
              />
            </div>
          </>
        )}

        <div className="control-divider" />
        <span className="control-group-label">Edge cleanup</span>

        <Segmented
          full
          label="Edge style"
          value={background.edgeStyle}
          options={EDGE_OPTIONS}
          onChange={(edgeStyle) => updateBackground({ edgeStyle })}
        />

        <div className="edge-sliders">
          <Slider
            label="Shrink"
            value={background.edgeShrink}
            min={0}
            max={4}
            onChange={(edgeShrink) => updateBackground({ edgeShrink })}
            formatValue={(value) => `${value} px`}
          />
          <Slider
            label="Feather"
            value={background.feather}
            min={0}
            max={4}
            onChange={(feather) => updateBackground({ feather })}
            formatValue={(value) => `${value} px`}
          />
          <Slider
            label="Despeckle"
            value={background.despeckle}
            min={0}
            max={3}
            onChange={(despeckle) => updateBackground({ despeckle })}
            formatValue={(value) => String(value)}
          />
        </div>

        <div
          className={cx('matte-status', error && 'is-error', pending && 'is-pending')}
          role="status"
          aria-live="polite"
        >
          {error ? (
            <>
              <Icon name="alert" size={13} />
              <span className="matte-status-text">{error}</span>
            </>
          ) : pending ? (
            <>
              <span className="spinner spinner--tiny" />
              <span className="matte-status-text">Updating preview…</span>
            </>
          ) : stats ? (
            <>
              <span className={cx('matte-dot', alphaMode && 'is-alpha')} />
              <span className="matte-status-text">
                {alphaMode
                  ? `${formatPercent(stats.removedRatio)} transparent`
                  : `${formatPercent(stats.removedRatio)} removed`}
              </span>
              <span className="matte-time">
                {stats.durationMs < 1 ? '<1 ms' : `${Math.round(stats.durationMs)} ms`}
              </span>
            </>
          ) : null}
        </div>
      </div>
    </PanelSection>
  )
}
