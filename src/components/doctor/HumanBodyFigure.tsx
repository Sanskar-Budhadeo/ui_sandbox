import React from 'react';

export type BodyView = 'front' | 'back' | 'face';

type Shape =
  | { kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number }
  | { kind: 'rect'; x: number; y: number; w: number; h: number; r?: number }
  | { kind: 'path'; d: string };

export interface BodyArea { id: string; label: string; shape: Shape }

/* Geometry in a 200 x 440 canvas. Viewer-left = patient's right (front view). */
const limbs = (side: 'R' | 'L', back: boolean): BodyArea[] => {
  const m = side === 'R' ? 1 : -1; // mirror
  const X = (x: number, w = 0) => (side === 'R' ? x : 200 - x - w);
  const s = side === 'R' ? 'Right' : 'Left';
  const k = side.toLowerCase();
  const fingerNames = ['Thumb', 'Index finger', 'Middle finger', 'Ring finger', 'Little finger'];
  const toeNames = ['Big toe', '2nd toe', '3rd toe', '4th toe', 'Little toe'];
  const a: BodyArea[] = [
    { id: `shoulder_${k}`, label: `${s} shoulder`, shape: { kind: 'ellipse', cx: X(66), cy: 82, rx: 13, ry: 11 } },
    { id: `upper_arm_${k}`, label: `${s} upper arm${back ? ' (back)' : ''}`, shape: { kind: 'rect', x: X(50, 16), y: 90, w: 16, h: 52, r: 7 } },
    { id: `elbow_${k}`, label: `${s} elbow`, shape: { kind: 'ellipse', cx: X(57), cy: 146, rx: 8, ry: 6 } },
    { id: `forearm_${k}`, label: `${s} forearm${back ? ' (back)' : ''}`, shape: { kind: 'rect', x: X(46, 15), y: 152, w: 15, h: 48, r: 6 } },
    { id: `${back ? 'hand_back' : 'palm'}_${k}`, label: back ? `Back of ${s.toLowerCase()} hand` : `${s} palm`, shape: { kind: 'rect', x: X(41, 20), y: 202, w: 20, h: 20, r: 5 } },
    { id: `thigh_${k}`, label: `${s} thigh${back ? ' (back)' : ''}`, shape: { kind: 'rect', x: X(76, 22), y: 196, w: 22, h: 68, r: 9 } },
    { id: `knee_${k}`, label: back ? `Back of ${s.toLowerCase()} knee` : `${s} knee`, shape: { kind: 'ellipse', cx: X(87), cy: 272, rx: 10, ry: 8 } },
    { id: `${back ? 'calf' : 'shin'}_${k}`, label: back ? `${s} calf` : `${s} shin`, shape: { kind: 'rect', x: X(79, 17), y: 281, w: 17, h: 66, r: 7 } },
    { id: `${back ? 'heel' : 'foot'}_${k}`, label: back ? `${s} heel / sole` : `${s} foot (top)`, shape: { kind: 'ellipse', cx: X(86), cy: 356, rx: 12, ry: 8 } },
  ];
  // fingers fan out below the hand
  fingerNames.forEach((n, i) => {
    const fx = 40 + i * 4.4;
    const isThumb = i === 0;
    a.push({
      id: `finger_${k}_${i + 1}`,
      label: `${s} ${n.toLowerCase()}`,
      shape: { kind: 'rect', x: X(isThumb ? 36.5 : fx, 3.6), y: isThumb ? 206 : 222, w: 3.6, h: isThumb ? 14 : 16 - Math.abs(i - 2.5) * 1.5, r: 1.8 },
    });
  });
  if (!back) {
    toeNames.forEach((n, i) => {
      a.push({
        id: `toe_${k}_${i + 1}`,
        label: `${s} ${n.toLowerCase()}`,
        shape: { kind: 'ellipse', cx: X(94 - i * 4 * (m > 0 ? 1 : 1)), cy: 368, rx: i === 0 ? 2.8 : 2, ry: 3 },
      });
    });
  }
  return a;
};

export const FRONT_AREAS: BodyArea[] = [
  { id: 'scalp', label: 'Scalp / hair', shape: { kind: 'path', d: 'M78 36 Q78 6 100 6 Q122 6 122 36 Q116 20 100 20 Q84 20 78 36Z' } },
  { id: 'face', label: 'Face', shape: { kind: 'ellipse', cx: 100, cy: 40, rx: 19, ry: 23 } },
  { id: 'ear_right', label: 'Right ear', shape: { kind: 'ellipse', cx: 79, cy: 42, rx: 3.5, ry: 7 } },
  { id: 'ear_left', label: 'Left ear', shape: { kind: 'ellipse', cx: 121, cy: 42, rx: 3.5, ry: 7 } },
  { id: 'neck', label: 'Neck (front)', shape: { kind: 'rect', x: 91, y: 62, w: 18, h: 12, r: 3 } },
  { id: 'chest', label: 'Chest', shape: { kind: 'path', d: 'M72 76 Q100 70 128 76 L128 122 L72 122Z' } },
  { id: 'axilla_right', label: 'Right armpit', shape: { kind: 'ellipse', cx: 72, cy: 96, rx: 3, ry: 8 } },
  { id: 'axilla_left', label: 'Left armpit', shape: { kind: 'ellipse', cx: 128, cy: 96, rx: 3, ry: 8 } },
  { id: 'abdomen', label: 'Abdomen', shape: { kind: 'path', d: 'M72 122 L128 122 L126 172 L74 172Z' } },
  { id: 'groin', label: 'Groin / genital area', shape: { kind: 'path', d: 'M74 172 L126 172 L112 196 L88 196Z' } },
  ...limbs('R', false),
  ...limbs('L', false),
];

export const BACK_AREAS: BodyArea[] = [
  { id: 'scalp_back', label: 'Back of scalp', shape: { kind: 'ellipse', cx: 100, cy: 36, rx: 21, ry: 27 } },
  { id: 'ear_left_b', label: 'Left ear', shape: { kind: 'ellipse', cx: 79, cy: 42, rx: 3.5, ry: 7 } },
  { id: 'ear_right_b', label: 'Right ear', shape: { kind: 'ellipse', cx: 121, cy: 42, rx: 3.5, ry: 7 } },
  { id: 'nape', label: 'Nape of neck', shape: { kind: 'rect', x: 91, y: 62, w: 18, h: 12, r: 3 } },
  { id: 'upper_back', label: 'Upper back', shape: { kind: 'path', d: 'M72 76 Q100 70 128 76 L128 124 L72 124Z' } },
  { id: 'lower_back', label: 'Lower back', shape: { kind: 'path', d: 'M72 124 L128 124 L126 164 L74 164Z' } },
  { id: 'buttocks', label: 'Buttocks', shape: { kind: 'path', d: 'M74 164 L126 164 Q130 196 100 198 Q70 196 74 164Z' } },
  // mirrored: in back view viewer-left = patient's left
  ...limbs('L', true).map((a) => ({ ...a, shape: mirror(a.shape) })),
  ...limbs('R', true).map((a) => ({ ...a, shape: mirror(a.shape) })),
];

function mirror(s: Shape): Shape {
  if (s.kind === 'ellipse') return { ...s, cx: 200 - s.cx };
  if (s.kind === 'rect') return { ...s, x: 200 - s.x - s.w };
  return s;
}

/* Face close-up, 200 x 240 canvas. */
export const FACE_AREAS: BodyArea[] = [
  { id: 'f_scalp', label: 'Scalp', shape: { kind: 'path', d: 'M40 90 Q36 10 100 8 Q164 10 160 90 Q150 40 100 38 Q50 40 40 90Z' } },
  { id: 'f_hairline', label: 'Hairline', shape: { kind: 'path', d: 'M50 78 Q56 44 100 42 Q144 44 150 78 Q140 60 100 58 Q60 60 50 78Z' } },
  { id: 'f_forehead', label: 'Forehead', shape: { kind: 'path', d: 'M52 82 Q60 62 100 60 Q140 62 148 82 L146 98 L54 98Z' } },
  { id: 'f_eyebrow_right', label: 'Right eyebrow', shape: { kind: 'path', d: 'M58 102 Q72 94 90 101 L89 105 Q72 99 59 106Z' } },
  { id: 'f_eyebrow_left', label: 'Left eyebrow', shape: { kind: 'path', d: 'M142 102 Q128 94 110 101 L111 105 Q128 99 141 106Z' } },
  { id: 'f_eyelid_right', label: 'Right eyelid', shape: { kind: 'path', d: 'M62 114 Q75 104 88 114 Q75 110 62 114Z' } },
  { id: 'f_eyelid_left', label: 'Left eyelid', shape: { kind: 'path', d: 'M112 114 Q125 104 138 114 Q125 110 112 114Z' } },
  { id: 'f_eye_right', label: 'Right eye', shape: { kind: 'ellipse', cx: 75, cy: 117, rx: 12, ry: 5 } },
  { id: 'f_eye_left', label: 'Left eye', shape: { kind: 'ellipse', cx: 125, cy: 117, rx: 12, ry: 5 } },
  { id: 'f_undereye_right', label: 'Under right eye', shape: { kind: 'ellipse', cx: 75, cy: 128, rx: 12, ry: 4 } },
  { id: 'f_undereye_left', label: 'Under left eye', shape: { kind: 'ellipse', cx: 125, cy: 128, rx: 12, ry: 4 } },
  { id: 'f_nose', label: 'Nose', shape: { kind: 'path', d: 'M95 110 L105 110 L110 150 Q100 156 90 150Z' } },
  { id: 'f_cheek_right', label: 'Right cheek', shape: { kind: 'ellipse', cx: 68, cy: 150, rx: 16, ry: 16 } },
  { id: 'f_cheek_left', label: 'Left cheek', shape: { kind: 'ellipse', cx: 132, cy: 150, rx: 16, ry: 16 } },
  { id: 'f_upper_lip', label: 'Upper lip', shape: { kind: 'path', d: 'M84 168 Q100 160 116 168 Q100 172 84 168Z' } },
  { id: 'f_lower_lip', label: 'Lower lip', shape: { kind: 'path', d: 'M84 169 Q100 174 116 169 Q100 182 84 169Z' } },
  { id: 'f_chin', label: 'Chin', shape: { kind: 'ellipse', cx: 100, cy: 194, rx: 16, ry: 9 } },
  { id: 'f_jaw_right', label: 'Right jawline', shape: { kind: 'path', d: 'M50 150 Q54 186 84 200 L86 192 Q62 180 58 150Z' } },
  { id: 'f_jaw_left', label: 'Left jawline', shape: { kind: 'path', d: 'M150 150 Q146 186 116 200 L114 192 Q138 180 142 150Z' } },
  { id: 'f_ear_right', label: 'Right ear', shape: { kind: 'path', d: 'M42 104 Q30 110 34 132 Q38 146 46 144Z' } },
  { id: 'f_ear_left', label: 'Left ear', shape: { kind: 'path', d: 'M158 104 Q170 110 166 132 Q162 146 154 144Z' } },
  { id: 'f_neck', label: 'Neck', shape: { kind: 'path', d: 'M78 206 L122 206 L128 238 L72 238Z' } },
];

const FACE_OUTLINE = 'M44 100 Q44 36 100 36 Q156 36 156 100 Q156 170 128 196 Q112 210 100 210 Q88 210 72 196 Q44 170 44 100Z';

export const VIEW_AREAS: Record<BodyView, BodyArea[]> = { front: FRONT_AREAS, back: BACK_AREAS, face: FACE_AREAS };
export const VIEW_BOX: Record<BodyView, string> = { front: '0 0 200 380', back: '0 0 200 380', face: '0 0 200 240' };

export const areaLabel = (regionKey: string): string => {
  const [view, id] = regionKey.split(':') as [BodyView, string];
  return VIEW_AREAS[view]?.find((a) => a.id === id)?.label ?? regionKey;
};

export interface FigureMark { id: string; x: number; y: number; color: string; label?: string }

interface Props {
  view: BodyView;
  selectedArea?: string | null;
  selectedAreas?: string[];
  highlighted?: string[];
  marks?: FigureMark[];
  onAreaClick?: (areaId: string, x: number, y: number) => void;
  onMarkClick?: (id: string) => void;
  className?: string;
}

export const HumanBodyFigure: React.FC<Props> = ({ view, selectedArea, selectedAreas = [], highlighted = [], marks = [], onAreaClick, onMarkClick, className }) => {
  const [vbW, vbH] = VIEW_BOX[view].split(' ').slice(2).map(Number);
  const handle = (id: string) => (e: React.MouseEvent<SVGElement>) => {
    if (!onAreaClick) return;
    const svg = (e.currentTarget as SVGElement).ownerSVGElement;
    const r = svg && svg.getBoundingClientRect ? svg.getBoundingClientRect() : { left: 0, top: 0, width: 200, height: 380 };
    const width = r.width || 200;
    const height = r.height || 380;
    const x = Math.round((((e.clientX || 0) - (r.left || 0)) / width) * 100);
    const y = Math.round((((e.clientY || 0) - (r.top || 0)) / height) * 100);
    onAreaClick(id, Number.isFinite(x) ? x : 50, Number.isFinite(y) ? y : 50);
  };
  const render = (a: BodyArea) => {
    const active = a.id === selectedArea || selectedAreas.includes(a.id) || highlighted.includes(a.id);
    const common = {
      onClick: handle(a.id),
      'data-area-id': a.id,
      fill: active ? 'hsl(var(--primary) / 0.35)' : 'hsl(var(--muted))',
      stroke: active ? 'hsl(var(--primary))' : 'hsl(var(--muted-foreground) / 0.45)',
      strokeWidth: active ? 1.2 : 0.7,
      className: onAreaClick ? 'cursor-crosshair transition-colors hover:fill-[hsl(var(--primary)/0.18)]' : undefined,
      children: <title>{a.label}</title>,
    };
    const s = a.shape;
    if (s.kind === 'ellipse') return <ellipse key={a.id} {...common} cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} />;
    if (s.kind === 'rect') return <rect key={a.id} {...common} x={s.x} y={s.y} width={s.w} height={s.h} rx={s.r ?? 0} />;
    return <path key={a.id} {...common} d={s.d} />;
  };
  const areas = VIEW_AREAS[view];
  return (
    <svg viewBox={VIEW_BOX[view]} className={className} style={{ width: '100%', height: 'auto', display: 'block' }}>
      {view === 'face' && <path d={FACE_OUTLINE} fill="hsl(var(--muted) / 0.6)" stroke="hsl(var(--muted-foreground) / 0.5)" />}
      {areas.filter((a) => a.id !== 'face').map(render)}
      {view === 'front' && render(areas.find((a) => a.id === 'face')!)}
      {view === 'front' && (
        <g pointerEvents="none" stroke="hsl(var(--muted-foreground) / 0.6)" fill="none" strokeWidth={0.8}>
          <ellipse cx={93} cy={38} rx={3} ry={1.6} /><ellipse cx={107} cy={38} rx={3} ry={1.6} />
          <path d="M100 40 L98 48 L102 48" /><path d="M94 54 Q100 57 106 54" />
        </g>
      )}
      {view === 'face' && (
        <g pointerEvents="none" fill="hsl(var(--foreground) / 0.55)">
          <circle cx={75} cy={117} r={3} /><circle cx={125} cy={117} r={3} />
        </g>
      )}
      {marks.map((m) => {
        const cx = (m.x / 100) * vbW, cy = (m.y / 100) * vbH, d = view === 'face' ? 5 : 4;
        return (
          <g key={m.id} onClick={(e) => { e.stopPropagation(); onMarkClick?.(m.id); }} className={onMarkClick ? 'cursor-pointer' : undefined}>
            <title>{m.label}</title>
            <circle cx={cx} cy={cy} r={d + 2} fill="hsl(var(--background) / 0.7)" />
            <path d={`M${cx - d} ${cy - d} L${cx + d} ${cy + d} M${cx + d} ${cy - d} L${cx - d} ${cy + d}`} stroke={m.color} strokeWidth={2.2} strokeLinecap="round" />
          </g>
        );
      })}
    </svg>
  );
};
