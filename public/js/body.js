/* The body map: front and back figures, drawn as one half and mirrored. */
const Body = (() => {
  const HALF = "M100 50L109 51Q110 61 119 65Q141 69 150 83Q157 93 158 110L162 140Q169 165 173 190Q178 201 173 212Q167 217 163 208Q160 196 156 188Q146 160 141 136L138 120Q137 141 134 158Q132 172 137 188Q145 215 141 245Q138 265 135 280Q141 305 135 330Q131 350 131 362Q135 371 141 378Q133 383 120 380Q116 370 117 355Q112 330 113 305Q111 290 111 278Q105 245 102 212L100 210Z";
  const ARM = "M141 102Q149 107 155 112Q159 125 158 138Q151 143 146 135Q141 119 141 102Z", DELT = "M123 69Q143 70 151 84Q156 95 155 108Q146 104 140 95Q134 82 123 77Z";
  const SHAPE = {
    front: {
      Shoulders: [DELT], Biceps: [ARM],
      Chest: ["M101.500 79Q116 74 126 80Q136 89 137 102Q128 114 114 112Q104 110 101.500 104Z"],
      Core: ["M101.500 115Q110 118 117 116Q119 124 118 130L101.500 130Z", "M101.500 133L118 133Q118 142 117 149L101.500 149Z", "M101.500 152L116.500 152Q114 176 101.500 192Z", "M121 116Q131 113 135 109Q136 140 131 161Q126 171 119 173Q123 145 121 116Z"],
      Quads: ["M108 199Q112 192 119 192Q124 222 120 262Q115 260 113 252Q107 226 108 199Z", "M122 191Q130 187 135 192Q142 218 137 246Q134 262 127 268Q123 268 122.500 262Q127 224 122 191Z"],
      Calves: ["M117 289Q124 284 132 288Q137 306 131 330Q128 342 122 344Q115 316 117 289Z"]
    },
    back: {
      Shoulders: [DELT], Triceps: [ARM],
      Back: ["M101.500 55L108 60Q112 68 125 72Q117 86 109 104Q105 112 101.500 121Z", "M128 82Q136 91 137 104Q137 128 130 147Q115 142 107 124Q111 104 128 82Z", "M101.500 128Q108 142 126 152Q126 163 122 168Q110 166 101.500 172Z"],
      Glutes: ["M101.500 177Q116 168 131 174Q141 190 139 206Q126 216 110 212Q103 206 101.500 197Z"],
      Hamstrings: ["M109 218Q116 221 122 220Q125 244 121 268Q117 267 115 262Q109 240 109 218Z", "M125 219Q133 218 139 213Q142 232 137 256Q133 267 125 269Q128 244 125 219Z"],
      Calves: ["M114 286Q118 279 123 281Q126 306 122 330Q119 329 118 326Q112 306 114 286Z", "M126 281Q132 280 135 287Q139 306 132 326Q129 331 125.500 331Q129 306 126 281Z"]
    }
  };
  /* rec: recovery per muscle; focus: muscles to pick out (none = all); tap: muscles become buttons; tier: colour class for a percentage */
  function draw(side, rec, { focus = null, tap = false, tier = () => "" } = {}) {
    const S = SHAPE[side], both = p => `<path d="${p}"/><path d="${p}" transform="matrix(-1 0 0 1 200 0)"/>`;
    return `<svg class="body" viewBox="22 6 156 380" role="${tap ? "group" : "img"}" aria-label="${side === "front" ? "Front" : "Back"} of the body${focus ? "" : ", shaded by recovery"}">
      <g class="skin"><ellipse cx="100" cy="30" rx="16.500" ry="20.500"/>${both(HALF)}</g>
      ${Object.keys(S).map((m, i) => `<g class="mus ${tier(rec[m].pct)}${focus && !focus.includes(m) ? " dim" : focus ? " foc" : ""}" data-m="${m}" style="--n:${i}"${tap ? ` data-muscle="${m}" tabindex="0" role="button" aria-label="${m}, ${rec[m].pct}% recovered"` : ""}>${S[m].map(both).join("")}</g>`).join("")}</svg>`;
  }
  return { draw };
})();
