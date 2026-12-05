import { activeCard, PATH_PRESETS, useStore, type Tool } from '../store';
import type { Card } from '../model/types';
import { THEMES } from '../render/themes';
import { I, PresetGlyph } from './Icons';

const TOOLS: { key: Tool; label: string; kbd: string; icon: () => React.ReactNode }[] = [
  { key: 'select', label: 'Select & move', kbd: 'V', icon: I.select },
  { key: 'path', label: 'Draw path', kbd: 'P', icon: I.path },
  { key: 'offense', label: 'Add offensive player', kbd: 'O', icon: I.offense },
  { key: 'defense', label: 'Add defender', kbd: 'D', icon: I.defense },
  { key: 'note', label: 'Add note', kbd: 'T', icon: I.note },
];

// What the inspector is showing, in a word (used to label the toggle on narrow screens).
function inspectorSubject(selection: string[], card: Card): string {
  if (!selection.length) return 'Card';
  if (selection.length > 1) return `${selection.length} selected`;
  const id = selection[0];
  if (card.players.some((p) => p.id === id)) return 'Player';
  if (card.paths.some((p) => p.id === id)) return 'Path';
  if (card.notes.some((n) => n.id === id)) return 'Note';
  return 'Card';
}

export function Toolbar() {
  const { tool, setTool, preset, setPreset, layers, toggleLayer, zoom, setZoom, selection, inspectorOpen, setInspectorOpen } = useStore();
  const card = useStore(activeCard);
  const subject = inspectorSubject(selection, card);
  return (
    <div className="toolbar">
      <div className="tool-group">
        {TOOLS.map((t) => (
          <button
            key={t.key}
            className={`tool${tool === t.key ? ' active' : ''}`}
            onClick={() => setTool(t.key)}
            title={`${t.label} (${t.kbd})`}
          >
            {t.icon()}
            <kbd>{t.kbd}</kbd>
          </button>
        ))}
      </div>

      <div className={`tool-group presets${tool === 'path' ? ' live' : ''}`}>
        {PATH_PRESETS.map((p, i) => (
          <button
            key={p.key}
            className={`preset${tool === 'path' && preset === p.key ? ' active' : ''}`}
            onClick={() => setPreset(p.key)}
            title={`${p.name} — ${p.hint} (${i + 1})`}
          >
            <PresetGlyph line={p.style.line} end={p.style.end} color={THEMES.night.ink[p.style.ink]} />
            <span>{p.name}</span>
          </button>
        ))}
      </div>

      <div className="tool-group layers">
        {(['O', 'D'] as const).map((side) => (
          <div className="layer" key={side}>
            <span className="layer-name" aria-hidden="true">
              <span className="layer-full">{side === 'O' ? 'Offense' : 'Defense'}</span>
              <span className="layer-short">{side === 'O' ? 'Off' : 'Def'}</span>
            </span>
            <button
              className={`mini${layers[side].visible ? '' : ' off'}`}
              onClick={() => toggleLayer(side, 'visible')}
              title={`${layers[side].visible ? 'Hide' : 'Show'} ${side === 'O' ? 'offense' : 'defense'}`}
              aria-label={`${layers[side].visible ? 'Hide' : 'Show'} ${side === 'O' ? 'offense' : 'defense'}`}
            >
              {layers[side].visible ? I.eye() : I.eyeOff()}
            </button>
            <button
              className={`mini${layers[side].locked ? ' on' : ''}`}
              onClick={() => toggleLayer(side, 'locked')}
              title={`${layers[side].locked ? 'Unlock' : 'Lock'} ${side === 'O' ? 'offense' : 'defense'}`}
              aria-label={`${layers[side].locked ? 'Unlock' : 'Lock'} ${side === 'O' ? 'offense' : 'defense'}`}
            >
              {layers[side].locked ? I.lock() : I.unlock()}
            </button>
          </div>
        ))}
      </div>

      <div className="tool-group zoom">
        <button className="mini" onClick={() => setZoom(zoom - 0.15)} title="Zoom out">
          {I.minus()}
        </button>
        <button className="zoom-val" onClick={() => setZoom(1)} title="Fit to screen">
          {Math.round(zoom * 100)}%
        </button>
        <button className="mini" onClick={() => setZoom(zoom + 0.15)} title="Zoom in">
          {I.plus()}
        </button>
      </div>

      {/* Only shown on narrow screens, where the inspector slides over the canvas. */}
      <button
        id="inspector-toggle"
        className={`btn inspector-toggle${inspectorOpen ? ' on' : ''}`}
        onClick={() => setInspectorOpen(!inspectorOpen)}
        aria-expanded={inspectorOpen}
        aria-controls="inspector"
        title={inspectorOpen ? 'Hide details' : `Edit ${subject.toLowerCase()} details`}
      >
        {I.panelRight()} <span>{subject}</span>
      </button>
    </div>
  );
}
