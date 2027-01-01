import { type CSSProperties } from "react";

/** Each painted petal and its filament pivots around the same flower center. */
export default function LilyRig() {
  const angles = [-132, -88, -44, 0, 44, 88, 132, 178];
  const delays = [0.02, 0.12, 0.05, 0.16, 0.08, 0.19, 0.11, 0.22];
  return <svg className="lily-rig" viewBox="0 0 400 400" aria-hidden="true">
    <path d="M200 205 C200 260 195 320 178 405" fill="none" stroke="#642229" strokeWidth="3"/>
    <g className="rig-flower">
      {angles.map((angle, index) => <g key={angle} className="rig-petal" data-angle={angle} style={{"--angle": `${angle}deg`, "--delay": delays[index]} as CSSProperties}>
        <image href="/petal.png" x="140" y="20" width="120" height="180" preserveAspectRatio="xMidYMax meet" />
        <path d="M200 199 C206 166 221 116 232 76" fill="none" stroke="#d84a46" strokeWidth="1.2"/>
        <circle cx="232" cy="76" r="3" fill="#d83239"/>
      </g>)}
      <circle cx="200" cy="200" r="6" fill="#9a1720"/><circle cx="199" cy="198" r="2" fill="#ffb18a"/>
    </g>
  </svg>;
}
