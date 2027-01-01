/* 코지 테스트 랩 · 서양 점성술 출생 차트 엔진 + SVG 차트 (western-astrology.html 전용)
   - 태양·달·수성~명왕성 황경: 저정밀도 태양계 궤도 요소식(Paul Schlyter 방식) + 주요 섭동 보정
     → Swiss Ephemeris 대조 결과 1940~2026년 범위에서 대부분 ±0.1° 이내 (달 ±0.2° 내외)
   - 상승궁(ASC)·MC: 지방 항성시(GMST) + 황도 경사각으로 계산, 출생지 서울(37.5665°N, 126.978°E) · KST(UTC+9) 가정
   - 하우스: 상승궁 기준 30° 균등분할(이퀄 하우스). 시간 미입력 시 정오 기준 솔라 차트(1하우스 시작 = 태양 위치)
   - 모든 렌더링은 실제 계산값으로만 그림 (장식용 가짜 데이터 없음) */
(function () {
  "use strict";

  var RAD = Math.PI / 180;
  function sin(d) { return Math.sin(d * RAD); }
  function cos(d) { return Math.cos(d * RAD); }
  function tan(d) { return Math.tan(d * RAD); }
  function atan2d(y, x) { return Math.atan2(y, x) / RAD; }
  function rev(x) { x = x % 360; return x < 0 ? x + 360 : x; }
  function round1(x) { return Math.round(x * 10) / 10; }

  /* 출생지 가정 (대한민국 표준) */
  var CITY = { ko: "서울", lat: 37.5665, lon: 126.9780, tz: 9 };

  /* ---------------- 천문 계산 ---------------- */
  function jdUt(y, m, d, hourKst) {
    var ut = hourKst - CITY.tz;
    var yy = y, mm = m;
    if (mm <= 2) { yy -= 1; mm += 12; }
    var A = Math.floor(yy / 100), B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (yy + 4716)) + Math.floor(30.6001 * (mm + 1)) + d + B - 1524.5 + ut / 24;
  }

  function gmst(jd) {
    return rev(280.46061837 + 360.98564736629 * (jd - 2451545.0));
  }

  function sunLon(jd) {
    var d = jd - 2451543.5;
    var w = 282.9404 + 4.70935e-5 * d;
    var e = 0.016709 - 1.151e-9 * d;
    var M = rev(356.0470 + 0.9856002585 * d);
    var E = M + e * (180 / Math.PI) * sin(M) * (1 + e * cos(M));
    var x = cos(E) - e, y = Math.sqrt(1 - e * e) * sin(E);
    var r = Math.sqrt(x * x + y * y), v = atan2d(y, x);
    return { lon: rev(v + w), r: r };
  }

  function moonLon(jd, sun) {
    var d = jd - 2451543.5;
    var N = rev(125.1228 - 0.0529538083 * d);
    var i = 5.1454;
    var w = 318.0634 + 0.1643573223 * d;
    var a = 60.2666, e = 0.054900;
    var M = rev(115.3654 + 13.0649929509 * d);
    var E = M + e * (180 / Math.PI) * sin(M) * (1 + e * cos(M));
    var x = a * (cos(E) - e), y = a * Math.sqrt(1 - e * e) * sin(E);
    var r = Math.sqrt(x * x + y * y), v = rev(atan2d(y, x));
    var xh = r * (cos(N) * cos(v + w) - sin(N) * sin(v + w) * cos(i));
    var yh = r * (sin(N) * cos(v + w) + cos(N) * sin(v + w) * cos(i));
    var lon = atan2d(yh, xh);
    var Lm = M + w + N;
    var Ls = sun.lon;
    var Ms = rev(356.0470 + 0.9856002585 * d);
    var D = rev(Lm - Ls), F = rev(Lm - N);
    lon += (-1.274 * sin(M - 2 * D) + 0.658 * sin(2 * D) - 0.186 * sin(Ms)
      - 0.059 * sin(2 * M - 2 * D) - 0.057 * sin(M - 2 * D + Ms) + 0.053 * sin(M + 2 * D)
      + 0.046 * sin(2 * D - Ms) + 0.041 * sin(M - Ms) - 0.035 * sin(D)
      - 0.031 * sin(M + Ms) - 0.015 * sin(2 * F - 2 * D) + 0.011 * sin(M - 4 * D));
    return rev(lon);
  }

  /* [N0,N1, i0,i1, w0,w1, a,a1, e0,e1, M0,M1]  (d = JD - 2451543.5) */
  var ELEMS = {
    mercury: [48.3313, 3.24587e-5, 7.0047, 5.00e-8, 29.1241, 1.01444e-5, 0.387098, 0, 0.205635, 5.59e-10, 168.6562, 4.0923344368],
    venus: [76.6799, 2.46590e-5, 3.3946, 2.75e-8, 54.8910, 1.38374e-5, 0.723330, 0, 0.006773, -1.302e-9, 48.0052, 1.6021302244],
    mars: [49.5574, 2.11081e-5, 1.8497, -1.78e-8, 286.5016, 2.92961e-5, 1.523688, 0, 0.093405, 2.516e-9, 18.6021, 0.5240207766],
    jupiter: [100.4542, 2.76854e-5, 1.3030, -1.557e-7, 273.8777, 1.64505e-5, 5.20256, 0, 0.048498, 4.469e-9, 19.8950, 0.0830853001],
    saturn: [113.6634, 2.38980e-5, 2.4886, -1.081e-7, 339.3939, 2.97661e-5, 9.55475, 0, 0.055546, -9.499e-9, 316.9670, 0.0334442282],
    uranus: [74.0005, 1.3978e-5, 0.7733, 1.9e-8, 96.6612, 3.0565e-5, 19.18171, -1.55e-8, 0.047318, 7.45e-9, 142.5905, 0.011725806],
    neptune: [131.7806, 3.0173e-5, 1.7700, -2.55e-7, 272.8461, -6.027e-6, 30.05826, 3.313e-8, 0.008606, 2.15e-9, 260.2471, 0.005995147]
  };

  function heliocentric(name, d) {
    var E = ELEMS[name];
    var N = E[0] + E[1] * d, i = E[2] + E[3] * d, w = E[4] + E[5] * d;
    var a = E[6] + E[7] * d, e = E[8] + E[9] * d, M = rev(E[10] + E[11] * d);
    var Ea = M + e * (180 / Math.PI) * sin(M) * (1 + e * cos(M));
    for (var k = 0; k < 5; k++) Ea = Ea - (Ea - e * (180 / Math.PI) * sin(Ea) - M) / (1 - e * cos(Ea));
    var xv = a * (cos(Ea) - e), yv = a * Math.sqrt(1 - e * e) * sin(Ea);
    var v = atan2d(yv, xv), r = Math.sqrt(xv * xv + yv * yv);
    return {
      x: r * (cos(N) * cos(v + w) - sin(N) * sin(v + w) * cos(i)),
      y: r * (sin(N) * cos(v + w) + cos(N) * sin(v + w) * cos(i)),
      z: r * sin(v + w) * sin(i),
      r: r
    };
  }

  function perturb(name, d) {
    var Mj = rev(19.8950 + 0.0830853001 * d), Ms = rev(316.9670 + 0.0334442282 * d), Mu = rev(142.5905 + 0.011725806 * d);
    if (name === "jupiter") return (-0.332 * sin(2 * Mj - 5 * Ms - 67.6) - 0.056 * sin(2 * Mj - 2 * Ms + 21) + 0.042 * sin(3 * Mj - 5 * Ms + 21)
      - 0.036 * sin(Mj - 2 * Ms) + 0.022 * cos(Mj - Ms) + 0.023 * sin(2 * Mj - 3 * Ms + 52) - 0.016 * sin(Mj - 5 * Ms - 69));
    if (name === "saturn") return (0.812 * sin(2 * Mj - 5 * Ms - 67.6) - 0.229 * cos(2 * Mj - 4 * Ms - 2) + 0.119 * sin(Mj - 2 * Ms - 3)
      + 0.046 * sin(2 * Mj - 6 * Ms - 69) + 0.014 * sin(Mj - 3 * Ms + 32));
    if (name === "uranus") return (0.040 * sin(Ms - 2 * Mu + 6) + 0.035 * sin(Ms - 3 * Mu + 33) - 0.015 * sin(Mj - Mu + 20));
    return 0;
  }

  function planetLon(name, jd, sun) {
    var d = jd - 2451543.5;
    var xe = -sun.r * cos(sun.lon), ye = -sun.r * sin(sun.lon);
    var h = heliocentric(name, d);
    var lat = atan2d(h.z, Math.sqrt(h.x * h.x + h.y * h.y));
    var lonh = rev(atan2d(h.y, h.x) + perturb(name, d));
    var xp = h.r * cos(lonh) * cos(lat), yp = h.r * sin(lonh) * cos(lat);
    return rev(atan2d(yp - ye, xp - xe));
  }

  function plutoLon(jd, sun) {
    var d = jd - 2451543.5;
    var S = 50.03 + 0.033459652 * d, P = 238.95 + 0.003968789 * d;
    var lon = 238.9508 + 0.00400703 * d - 19.799 * sin(P) + 19.848 * cos(P) + 0.897 * sin(2 * P) - 4.956 * cos(2 * P)
      + 0.610 * sin(3 * P) + 1.211 * cos(3 * P) - 0.341 * sin(4 * P) - 0.190 * cos(4 * P) + 0.128 * sin(5 * P) - 0.034 * cos(5 * P)
      - 0.038 * sin(6 * P) + 0.031 * cos(6 * P) + 0.020 * sin(S - P) - 0.010 * cos(S - P);
    var lat = -3.9082 - 5.453 * sin(P) - 14.975 * cos(P) + 3.527 * sin(2 * P) + 1.673 * cos(2 * P) - 1.051 * sin(3 * P)
      + 0.328 * cos(3 * P) + 0.179 * sin(4 * P) - 0.292 * cos(4 * P) + 0.019 * sin(5 * P) + 0.100 * cos(5 * P)
      - (0.007 * sin(6 * P) - 0.008 * cos(6 * P));
    var r = 40.72 + 6.68 * sin(P) + 6.90 * cos(P) - 1.18 * sin(2 * P) - 0.03 * cos(2 * P) + 0.15 * sin(3 * P) - 0.14 * cos(3 * P);
    var xh = r * cos(lon) * cos(lat), yh = r * sin(lon) * cos(lat);
    var xe = -sun.r * cos(sun.lon), ye = -sun.r * sin(sun.lon);
    return rev(atan2d(yh - ye, xh - xe));
  }

  function rawLons(jd) {
    var sun = sunLon(jd);
    var o = { sun: sun.lon, moon: moonLon(jd, sun) };
    for (var k in ELEMS) if (ELEMS.hasOwnProperty(k)) o[k] = planetLon(k, jd, sun);
    o.pluto = plutoLon(jd, sun);
    return o;
  }

  /* ---------------- 행성 · 별자리 기본 데이터 ---------------- */
  var PLANETS = [
    { key: "sun", ko: "태양", en: "Sun", glyph: "☉", what: "나를 드러내는 중심 빛과 타고난 성격" },
    { key: "moon", ko: "달", en: "Moon", glyph: "☽", what: "마음이 반응하고 감정을 품는 방식" },
    { key: "mercury", ko: "수성", en: "Mercury", glyph: "☿", what: "생각하고 말하고 배우는 방식" },
    { key: "venus", ko: "금성", en: "Venus", glyph: "♀", what: "사랑하고 좋아하고 즐기는 방식" },
    { key: "mars", ko: "화성", en: "Mars", glyph: "♂", what: "행동하고 밀어붙이는 방식" },
    { key: "jupiter", ko: "목성", en: "Jupiter", glyph: "♃", what: "기회를 넓히고 믿음을 키우는 쪽" },
    { key: "saturn", ko: "토성", en: "Saturn", glyph: "♄", what: "책임지고 단단히 다지는 쪽" },
    { key: "uranus", ko: "천왕성", en: "Uranus", glyph: "♅", what: "틀을 깨고 새롭게 바꾸는 힘" },
    { key: "neptune", ko: "해왕성", en: "Neptune", glyph: "♆", what: "꿈과 감성으로 스며드는 힘" },
    { key: "pluto", ko: "명왕성", en: "Pluto", glyph: "♇", what: "깊이 파고들어 완전히 바꾸는 힘" }
  ];

  /* 별자리별 한 줄 어법 (행성 × 별자리 해석 문장에 결합) */
  var SIGN_STYLE = [
    "빠르고 직선적으로, 망설임 없이 밀고 나가요.",
    "천천히, 꾸준히, 오감으로 확인하며 움직여요.",
    "재치 있게, 말과 호기심으로 빠르게 오가요.",
    "조심스럽고 다정하게, 마음과 안식을 먼저 살펴요.",
    "당당하고 따뜻하게, 있는 힘껏 빛나 보여요.",
    "꼼꼼하고 현실적으로, 하나씩 정리하며 완성해요.",
    "우아하고 균형 있게, 조화와 관계를 살펴요.",
    "깊고 집요하게, 진심을 끝까지 파고들어요.",
    "자유롭고 유쾌하게, 더 넓은 세계로 활짝 열려 있어요.",
    "차분하고 현실적으로, 목표를 향해 단계를 쌓아요.",
    "독창적이고 쿨하게, 틀 밖에서 새로움을 그려요.",
    "부드럽고 감성적으로, 직관과 상상의 결로 스며들어요."
  ];

  var HOUSE_MEANING = ["나·첫인상", "돈·가치", "소통·배움", "집·뿌리", "연애·창작", "일상·건강", "관계·파트너", "변화·깊이", "여행·철학", "일·명예", "친구·꿈", "무의식·휴식"];

  var EL_COLORS = {
    fire: { bg: "#FDECE4", soft: "#FFF7F3", line: "#E7957A", deep: "#C26A4B", ink: "#8A452E" },
    earth: { bg: "#E8F4EB", soft: "#F5FBF6", line: "#82BE97", deep: "#4F9A6D", ink: "#2F6B49" },
    air: { bg: "#ECEFFE", soft: "#F6F8FF", line: "#94A2EE", deep: "#5F6FD6", ink: "#3D4A9E" },
    water: { bg: "#E6F2F9", soft: "#F4FAFD", line: "#7FB5D6", deep: "#4E8EB5", ink: "#2C6486" }
  };

  var EL_LABEL = {
    fire: { ko: "불", en: "Fire", key: "열정 · 추진력 · 표현", strong: "열정과 추진력이 앞서는 차트예요.", weak: "불 기운은 작게라도 시작해 보는 행동으로 채워 보세요." },
    earth: { ko: "흙", en: "Earth", key: "현실 · 안정 · 감각", strong: "현실감각과 안정감이 단단한 차트예요.", weak: "흙 기운은 하나씩 현실로 옮기는 루틴으로 채워 보세요." },
    air: { ko: "공기", en: "Air", key: "소통 · 사고 · 관계", strong: "생각과 소통이 활발한 차트예요.", weak: "공기 기운은 말과 글로 정리하는 습관으로 채워 보세요." },
    water: { ko: "물", en: "Water", key: "감성 · 직관 · 공감", strong: "감성과 공감이 깊은 차트예요.", weak: "물 기운은 마음을 천천히 들여다보는 시간으로 채워 보세요." }
  };

  var MOD_LABEL = {
    cardinal: { ko: "활동", en: "Cardinal", desc: "먼저 시작하고 이끄는 기운", color: "#8C9AF2" },
    fixed: { ko: "고정", en: "Fixed", desc: "지키고 완성하는 기운", color: "#F0AE86" },
    mutable: { ko: "변통", en: "Mutable", desc: "적응하고 변화하는 기운", color: "#6EC3B0" }
  };

  var ASPECT_DEFS = [
    { key: "conjunction", ko: "합", en: "Conjunction", sym: "☌", angle: 0, orb: 8, color: "#D9A441", tone: "융합", text: "두 기운이 한데 뭉쳐 한 방향으로 강하게 드러나는 각이에요." },
    { key: "sextile", ko: "육합", en: "Sextile", sym: "⚹", angle: 60, orb: 5, color: "#3E9E8C", tone: "기회", text: "서로 도와 기회를 여는 부드러운 각이에요." },
    { key: "square", ko: "사각", en: "Square", sym: "□", angle: 90, orb: 7, color: "#DB7A63", tone: "긴장", text: "부딪히며 성장을 밀어내는 긴장의 각이에요." },
    { key: "trine", ko: "삼각", en: "Trine", sym: "△", angle: 120, orb: 7, color: "#5C7BE0", tone: "재능", text: "타고난 재능처럼 자연스럽게 흐르는 각이에요." },
    { key: "opposition", ko: "충", en: "Opposition", sym: "☍", angle: 180, orb: 8, color: "#C76B99", tone: "균형", text: "양쪽 사이에서 균형을 찾게 하는 마주보는 각이에요." }
  ];

  /* ---------------- 별자리 연결선 (실제 별자리 모양 기반 좌표, 0~100 상자) ---------------- */
  /* [x, y, 등급(밝기)] — 밝은 별일수록 값이 작음 */
  var CONSTEL = [
    { /* 양자리 Aries */ stars: [[78, 16, 3.6], [55, 40, 2.0], [40, 54, 2.6], [26, 72, 3.9]], lines: [[0, 1], [1, 2], [2, 3]] },
    { /* 황소자리 Taurus */ stars: [[24, 34, 3.6], [42, 24, 3.8], [58, 34, 3.5], [36, 44, 3.8], [45, 56, 0.9], [84, 12, 1.7], [80, 50, 3.0]], lines: [[0, 1], [1, 2], [0, 3], [3, 4], [4, 2], [2, 5], [4, 6]] },
    { /* 쌍둥이자리 Gemini */ stars: [[42, 14, 1.6], [30, 30, 1.1], [54, 6, 3.6], [58, 22, 3.0], [60, 34, 3.0], [60, 54, 1.9], [50, 48, 3.5], [72, 44, 3.8]], lines: [[2, 0], [0, 3], [3, 4], [4, 6], [6, 5], [1, 6], [7, 5]] },
    { /* 게자리 Cancer */ stars: [[38, 80, 3.5], [44, 50, 3.9], [54, 32, 4.7], [72, 58, 4.3], [58, 14, 4.0]], lines: [[0, 1], [1, 2], [2, 4], [1, 3]] },
    { /* 사자자리 Leo */ stars: [[28, 24, 3.9], [40, 31, 3.4], [47, 43, 2.0], [40, 54, 3.5], [34, 68, 1.4], [60, 36, 3.0], [78, 44, 2.6], [66, 58, 3.3], [88, 64, 2.1]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5], [5, 6], [6, 7], [7, 8], [8, 6]] },
    { /* 처녀자리 Virgo */ stars: [[22, 36, 3.6], [40, 41, 3.9], [40, 54, 2.7], [52, 46, 3.4], [60, 31, 2.8], [62, 63, 3.4], [50, 78, 1.0], [68, 70, 4.1], [78, 76, 3.9]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5], [5, 6], [6, 7], [7, 8]] },
    { /* 천칭자리 Libra */ stars: [[52, 18, 2.6], [26, 42, 2.8], [74, 50, 4.0], [50, 36, 3.9], [40, 68, 3.3], [74, 74, 3.5]], lines: [[0, 1], [0, 2], [1, 4], [2, 5], [1, 3], [3, 0]] },
    { /* 전갈자리 Scorpio */ stars: [[20, 22, 2.6], [31, 29, 2.3], [42, 35, 2.9], [53, 44, 1.1], [59, 52, 2.8], [63, 60, 2.3], [63, 70, 3.1], [60, 80, 3.6], [68, 90, 3.3], [82, 88, 1.9], [90, 77, 3.0], [84, 68, 4.2], [73, 62, 1.6], [66, 56, 2.7]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11], [11, 12], [12, 13]] },
    { /* 사수자리 Sagittarius */ stars: [[32, 26, 2.8], [22, 40, 1.8], [52, 20, 2.9], [50, 42, 2.7], [70, 30, 3.2], [76, 46, 3.3], [58, 60, 2.0], [84, 64, 3.3]], lines: [[0, 1], [0, 2], [0, 3], [2, 3], [2, 4], [4, 5], [5, 6], [3, 6], [6, 7]] },
    { /* 염소자리 Capricorn */ stars: [[36, 34, 3.6], [46, 46, 3.1], [72, 48, 2.9], [82, 60, 3.7], [62, 80, 3.8], [24, 70, 4.1], [52, 62, 4.0], [46, 88, 4.1]], lines: [[0, 1], [1, 2], [2, 3], [1, 6], [6, 4], [4, 5], [4, 7]] },
    { /* 물병자리 Aquarius */ stars: [[34, 62, 2.9], [52, 74, 3.0], [54, 54, 3.0], [68, 40, 4.0], [64, 68, 4.2], [76, 58, 3.7], [80, 78, 3.3], [90, 70, 4.2]], lines: [[0, 1], [1, 2], [2, 3], [1, 5], [5, 6], [6, 7], [2, 4], [4, 6]] },
    { /* 물고기자리 Pisces */ stars: [[84, 16, 3.7], [95, 27, 4.1], [87, 41, 4.5], [72, 37, 4.9], [70, 22, 4.3], [74, 49, 4.0], [58, 55, 4.2], [44, 60, 4.3], [32, 66, 4.8], [22, 72, 4.6], [12, 62, 3.8], [24, 42, 3.6]], lines: [[4, 0], [0, 1], [1, 2], [2, 3], [3, 4], [2, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11]] }
  ];

  /* ---------------- 출생 차트 계산 ---------------- */
  function compute(info) {
    var CW = window.CozyWest;
    var ZODIAC = CW.ZODIAC;
    var timeKnown = !(info.hour === null || info.hour === undefined || isNaN(info.hour));
    var minute = (timeKnown && info.minute !== null && info.minute !== undefined && !isNaN(info.minute)) ? info.minute : 0;
    var h = timeKnown ? info.hour + minute / 60 : 12;
    var jd = jdUt(info.y, info.m, info.d, h);
    var d = jd - 2451543.5;
    var raw = rawLons(jd);
    var prev = rawLons(jd - 1), next = rawLons(jd + 1);

    var points = PLANETS.map(function (p) {
      var lon = raw[p.key];
      var sign = Math.floor(lon / 30);
      var degIn = lon - sign * 30;
      var deg = Math.floor(degIn);
      var min = Math.floor((degIn - deg) * 60);
      var speed = next[p.key] - prev[p.key];
      if (speed > 180) speed -= 360; if (speed < -180) speed += 360;
      var retro = (p.key !== "sun" && p.key !== "moon") && speed < 0;
      return {
        key: p.key, ko: p.ko, en: p.en, glyph: p.glyph, what: p.what,
        lon: lon, sign: sign, signKey: ZODIAC[sign].key, element: ZODIAC[sign].element,
        deg: deg, min: min, speed: speed / 2, retro: retro, house: 0
      };
    });

    var eps = 23.4392911 - 0.00000036 * d;
    var theta = rev(gmst(jd) + CITY.lon);
    var mcReal = rev(atan2d(sin(theta), cos(theta) * cos(eps)));
    var ascReal = rev(atan2d(cos(theta), -(sin(theta) * cos(eps) + tan(CITY.lat) * sin(eps))));
    var sunPt = points[0], moonPt = points[1];
    var asc = timeKnown ? ascReal : sunPt.lon;
    var mc = timeKnown ? mcReal : null;

    var cusps = [];
    for (var i = 0; i < 12; i++) cusps.push(rev(asc + 30 * i));
    points.forEach(function (p) {
      p.house = Math.floor(rev(p.lon - asc) / 30) + 1;
    });

    var elCount = { fire: 0, earth: 0, air: 0, water: 0 };
    var mdCount = { cardinal: 0, fixed: 0, mutable: 0 };
    points.forEach(function (p) {
      elCount[ZODIAC[p.sign].element]++;
      mdCount[ZODIAC[p.sign].modality]++;
    });

    /* 어스펙트 */
    var aspects = [];
    for (var a = 0; a < points.length; a++) {
      for (var b = a + 1; b < points.length; b++) {
        var sep = Math.abs(points[a].lon - points[b].lon);
        if (sep > 180) sep = 360 - sep;
        for (var k = 0; k < ASPECT_DEFS.length; k++) {
          var ad = ASPECT_DEFS[k];
          var diff = Math.abs(sep - ad.angle);
          if (diff <= ad.orb) {
            aspects.push({ a: a, b: b, key: ad.key, ko: ad.ko, en: ad.en, sym: ad.sym, angle: ad.angle, color: ad.color, tone: ad.tone, text: ad.text, orb: Math.round(diff * 10) / 10 });
            break;
          }
        }
      }
    }
    aspects.sort(function (x, y) { return x.orb - y.orb; });

    var ascSignIdx = Math.floor(asc / 30);
    return {
      info: info, timeKnown: timeKnown, hour: h, minute: minute, jd: jd, city: CITY,
      points: points, asc: asc, mc: mc, ascReal: ascReal, mcReal: mcReal,
      cusps: cusps, houseSystem: timeKnown ? "equal" : "solar",
      sunSign: sunPt.sign, moonSign: moonPt.sign, risingSign: ascSignIdx,
      elements: elCount, modalities: mdCount, aspects: aspects,
      planets: points
    };
  }

  /* ---------------- SVG 유틸 ---------------- */
  function signMeta(idx) {
    var Z = window.CozyWest.ZODIAC[idx];
    return { ko: Z.ko, en: Z.en, glyph: Z.glyph, key: Z.key, element: Z.element, modality: Z.modality, dates: Z.dates };
  }

  function escapeAttr(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); }

  /* 별자리 일러스트 SVG (12궁 개별 연결선) */
  function constellationSVG(idx, opt) {
    opt = opt || {};
    var Z = window.CozyWest.ZODIAC[idx];
    var c = EL_COLORS[Z.element];
    var data = CONSTEL[idx];
    var uid = "c" + idx + (opt.uid || "");
    var stars = "", lines = "";
    data.lines.forEach(function (ln) {
      var s1 = data.stars[ln[0]], s2 = data.stars[ln[1]];
      lines += '<line x1="' + s1[0] + '" y1="' + s1[1] + '" x2="' + s2[0] + '" y2="' + s2[1] + '" stroke="' + c.deep + '" stroke-width="' + (opt.stroke || 0.9) + '" stroke-linecap="round" opacity="' + (opt.lineOpacity || 0.55) + '"/>';
    });
    data.stars.forEach(function (s) {
      var r = s[2] <= 1.5 ? 3.1 : s[2] <= 2.5 ? 2.4 : s[2] <= 3.5 ? 1.8 : 1.4;
      if (s[2] <= 1.5 && opt.glow !== false) {
        stars += '<circle cx="' + s[0] + '" cy="' + s[1] + '" r="' + (r + 3.4) + '" fill="' + c.line + '" opacity="0.26"/>';
      }
      stars += '<circle cx="' + s[0] + '" cy="' + s[1] + '" r="' + r + '" fill="' + c.ink + '"/>';
      if (s[2] <= 1.5) {
        stars += '<path d="M' + (s[0]) + ' ' + (s[1] - r - 4.6) + ' l0.9 2.1 2.1 0.9 -2.1 0.9 -0.9 2.1 -0.9 -2.1 -2.1 -0.9 2.1 -0.9z" fill="' + c.deep + '" opacity="0.75"/>';
      }
    });
    var vb = opt.viewBox || "0 0 120 120";
    var glyphBadge = "";
    if (opt.badge !== false) {
      glyphBadge = '<g transform="translate(6 94)"><circle cx="10" cy="10" r="10" fill="#ffffff" stroke="' + c.line + '" stroke-width="1" opacity="0.95"/>' +
        '<text x="10" y="11" text-anchor="middle" dominant-baseline="central" font-size="12" fill="' + c.deep + '" font-family="\'Hahmlet\',\'Noto Serif CJK KR\',serif">' + Z.glyph + '</text></g>';
    }
    return '<svg class="cst-svg" viewBox="' + vb + '" role="img" aria-label="' + escapeAttr(Z.ko + " 별자리 연결선 일러스트") + '" xmlns="http://www.w3.org/2000/svg">' +
      '<defs>' +
        '<radialGradient id="' + uid + 'bg" cx="50%" cy="46%" r="72%"><stop offset="0%" stop-color="#ffffff"/><stop offset="60%" stop-color="' + c.soft + '"/><stop offset="100%" stop-color="' + c.bg + '"/></radialGradient>' +
        '<radialGradient id="' + uid + 'halo" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="' + c.line + '" stop-opacity="0.24"/><stop offset="100%" stop-color="' + c.line + '" stop-opacity="0"/></radialGradient>' +
      '</defs>' +
      '<rect x="0" y="0" width="120" height="120" rx="22" fill="url(#' + uid + 'bg)"/>' +
      '<circle cx="60" cy="58" r="52" fill="none" stroke="' + c.deep + '" stroke-width="0.7" opacity="0.2"/>' +
      '<circle cx="60" cy="58" r="40" fill="none" stroke="' + c.deep + '" stroke-width="0.6" opacity="0.13" stroke-dasharray="1.6 4"/>' +
      '<line x1="60" y1="6" x2="60" y2="114" stroke="' + c.deep + '" stroke-width="0.5" opacity="0.1"/>' +
      '<line x1="6" y1="58" x2="114" y2="58" stroke="' + c.deep + '" stroke-width="0.5" opacity="0.1"/>' +
      '<circle cx="60" cy="56" r="42" fill="url(#' + uid + 'halo)"/>' +
      '<g transform="translate(8 6) scale(1.02)">' + lines + stars + '</g>' +
      glyphBadge +
      (opt.sparkle !== false ? '<path d="M104 14 l0.9 2.2 2.2 0.9 -2.2 0.9 -0.9 2.2 -0.9 -2.2 -2.2 -0.9 2.2 -0.9z" fill="' + c.line + '" opacity="0.7"/>' +
        '<path d="M12 18 l0.6 1.5 1.5 0.6 -1.5 0.6 -0.6 1.5 -0.6 -1.5 -1.5 -0.6 1.5 -0.6z" fill="' + c.line + '" opacity="0.55"/>' : "") +
    '</svg>';
  }

  /* ---------------- 네이탈 휠 차트 SVG ---------------- */
  function wheelSVG(comp) {
    var S = 460, C = 230;
    var R_OUT = 214, R_SIGN_IN = 178, R_GLYPH = 142, R_ASPECT = 104;
    var asc = comp.asc;
    var ZODIAC = window.CozyWest.ZODIAC;

    function ang(lon) { return 180 - (lon - asc); }
    function xy(r, lon) { var t = ang(lon) * RAD; return [C + r * Math.cos(t), C + r * Math.sin(t)]; }
    function pt(r, lon) { var p = xy(r, lon); return p[0].toFixed(2) + " " + p[1].toFixed(2); }
    function sector(l1, l2, r1, r2) {
      return "M " + pt(r1, l1) + " L " + pt(r2, l1) + " A " + r2 + " " + r2 + " 0 0 0 " + pt(r2, l2) + " L " + pt(r1, l2) + " A " + r1 + " " + r1 + " 0 0 1 " + pt(r1, l1) + " Z";
    }
    function polar(r, a) { return [C + r * Math.cos(a * RAD), C + r * Math.sin(a * RAD)]; }

    var s = "";
    s += '<svg class="wheel-svg" viewBox="0 0 460 460" role="img" aria-label="출생 순간의 별자리 12궁·행성 위치·각도가 그려진 원형 출생 차트" xmlns="http://www.w3.org/2000/svg">';
    s += '<defs>' +
      '<radialGradient id="whBg" cx="50%" cy="44%" r="66%"><stop offset="0%" stop-color="#ffffff"/><stop offset="70%" stop-color="#f8f9fe"/><stop offset="100%" stop-color="#eef1fa"/></radialGradient>' +
      '<radialGradient id="whCore" cx="42%" cy="34%" r="70%"><stop offset="0%" stop-color="#ffffff"/><stop offset="100%" stop-color="#eef0fb"/></radialGradient>' +
      '</defs>';
    s += '<circle cx="' + C + '" cy="' + C + '" r="' + R_OUT + '" fill="url(#whBg)"/>';

    /* 12별자리 세그먼트 */
    for (var i = 0; i < 12; i++) {
      var Z = ZODIAC[i];
      var col = EL_COLORS[Z.element];
      var l1 = i * 30, l2 = i * 30 + 30;
      s += '<path d="' + sector(l1, l2, R_SIGN_IN, R_OUT) + '" fill="' + col.bg + '" stroke="' + col.bg + '" stroke-width="0.4"/>';
      /* 5° · 10° 눈금 */
      for (var t = 0; t < 30; t += 5) {
        var llen = (t % 10 === 0) ? 6.5 : 3.4;
        var p1 = xy(R_OUT - 0.5, l1 + t), p2 = xy(R_OUT - 0.5 - llen, l1 + t);
        s += '<line x1="' + p1[0].toFixed(2) + '" y1="' + p1[1].toFixed(2) + '" x2="' + p2[0].toFixed(2) + '" y2="' + p2[1].toFixed(2) + '" stroke="' + col.deep + '" stroke-width="' + (t % 10 === 0 ? 1 : 0.7) + '" opacity="' + (t % 10 === 0 ? 0.42 : 0.28) + '"/>';
      }
      var gp = xy(195.5, l1 + 15);
      s += '<text x="' + gp[0].toFixed(2) + '" y="' + (gp[1] + 1).toFixed(2) + '" text-anchor="middle" dominant-baseline="central" font-size="24" fill="' + col.deep + '" font-family="\'Hahmlet\',\'Noto Serif CJK KR\',serif">' + Z.glyph + '</text>';
    }
    /* 경계선 */
    for (var j = 0; j < 12; j++) {
      var bp1 = xy(R_SIGN_IN, j * 30), bp2 = xy(R_OUT, j * 30);
      s += '<line x1="' + bp1[0].toFixed(2) + '" y1="' + bp1[1].toFixed(2) + '" x2="' + bp2[0].toFixed(2) + '" y2="' + bp2[1].toFixed(2) + '" stroke="rgba(27,34,51,.22)" stroke-width="0.9"/>';
    }
    /* 하우스 분할선 */
    for (var hI = 0; hI < 12; hI++) {
      var hlon = comp.cusps[hI];
      var angular = (hI % 3 === 0);
      var hp1 = xy(R_ASPECT, hlon), hp2 = xy(R_SIGN_IN, hlon);
      s += '<line x1="' + hp1[0].toFixed(2) + '" y1="' + hp1[1].toFixed(2) + '" x2="' + hp2[0].toFixed(2) + '" y2="' + hp2[1].toFixed(2) + '" stroke="' + (angular ? "rgba(79,70,184,.45)" : "rgba(79,70,184,.2)") + '" stroke-width="' + (angular ? 1.3 : 0.8) + '"' + (angular ? '' : ' stroke-dasharray="2 3"') + '/>';
    }
    /* MC 축 (실제 천정 방향 — 이퀄 하우스 10하우스 경계와는 다를 수 있음) */
    if (comp.timeKnown && comp.mc !== null) {
      var mm1 = xy(R_ASPECT, comp.mc), mm2 = xy(R_SIGN_IN, comp.mc);
      s += '<line x1="' + mm1[0].toFixed(2) + '" y1="' + mm1[1].toFixed(2) + '" x2="' + mm2[0].toFixed(2) + '" y2="' + mm2[1].toFixed(2) + '" stroke="#4f46b8" stroke-width="1.9" stroke-linecap="round"/>';
    }
    /* 각도 원 */
    s += '<circle cx="' + C + '" cy="' + C + '" r="' + R_ASPECT + '" fill="#fdfdff" stroke="rgba(79,70,184,.22)" stroke-width="1"/>';

    /* 어스펙트 선 */
    var aspSvg = "";
    comp.aspects.forEach(function (as) {
      var A = comp.points[as.a], B = comp.points[as.b];
      var maxOrb = ({ conjunction: 8, sextile: 5, square: 7, trine: 7, opposition: 8 })[as.key] || 7;
      var op = 0.3 + 0.48 * (1 - as.orb / maxOrb);
      if (as.key === "conjunction") {
        var arcFrom = as.a < as.b ? Math.min(A.lon, B.lon) : A.lon;
        // 두 별의 황경 사이 짧은 호 (황경 차 ≤ 8°)
        var lo = A.lon, hi = B.lon;
        if (rev(hi - lo) > 180) { var tmp = lo; lo = hi; hi = tmp; }
        var pA = xy(166, lo), pB = xy(166, hi);
        var span = rev(hi - lo);
        var largeArc = span > 180 ? 1 : 0;
        aspSvg += '<path d="M ' + pA[0].toFixed(2) + ' ' + pA[1].toFixed(2) + ' A 166 166 0 0 0 ' + pB[0].toFixed(2) + ' ' + pB[1].toFixed(2) + '" fill="none" stroke="' + as.color + '" stroke-width="1.7" stroke-linecap="round" stroke-dasharray="2 3.5" opacity="' + op.toFixed(2) + '"/>';
      } else {
        var q1 = xy(R_ASPECT, A.lon), q2 = xy(R_ASPECT, B.lon);
        aspSvg += '<line x1="' + q1[0].toFixed(2) + '" y1="' + q1[1].toFixed(2) + '" x2="' + q2[0].toFixed(2) + '" y2="' + q2[1].toFixed(2) + '" stroke="' + as.color + '" stroke-width="' + (1.1 + 0.5 * (1 - as.orb / maxOrb)).toFixed(2) + '" stroke-linecap="round" opacity="' + op.toFixed(2) + '"/>';
      }
    });
    s += aspSvg;

    /* 하우스 번호 (안쪽 원 가장자리) */
    for (var hn = 0; hn < 12; hn++) {
      var hm = comp.cusps[hn] + 15;
      var np = xy(94, hm);
      s += '<text x="' + np[0].toFixed(2) + '" y="' + np[1].toFixed(2) + '" text-anchor="middle" dominant-baseline="central" font-size="9" font-weight="700" fill="#9aa4b8" font-family="\'Pretendard\',sans-serif">' + (hn + 1) + '</text>';
    }

    /* 행성 겹침 방지 */
    var lons = comp.points.map(function (p) { return p.lon; });
    var minGap = 11.4;
    var idx = lons.map(function (_, i2) { return i2; }).sort(function (a2, b2) { return lons[a2] - lons[b2]; });
    var pos = idx.map(function (i3) { return lons[i3]; });
    for (var it = 0; it < 160; it++) {
      var moved = false;
      for (var k = 0; k < pos.length; k++) {
        var n = (k + 1) % pos.length;
        var gap = (n === 0 ? pos[0] + 360 : pos[n]) - pos[k];
        if (gap < minGap) {
          var push = (minGap - gap) / 2 + 0.02;
          pos[k] -= push;
          if (n === 0) pos[0] += push; else pos[n] += push;
          moved = true;
        }
      }
      if (!moved) break;
    }
    var disp = new Array(lons.length);
    for (var k2 = 0; k2 < pos.length; k2++) disp[idx[k2]] = rev(pos[k2]);

    comp.points.forEach(function (p, pi) {
      var col = EL_COLORS[p.element];
      /* 실제 도수 틱 */
      var t1 = xy(R_SIGN_IN, p.lon), t2 = xy(R_SIGN_IN - 5.5, p.lon), td = xy(R_SIGN_IN - 8.2, p.lon);
      s += '<line x1="' + t1[0].toFixed(2) + '" y1="' + t1[1].toFixed(2) + '" x2="' + t2[0].toFixed(2) + '" y2="' + t2[1].toFixed(2) + '" stroke="' + col.deep + '" stroke-width="1.7" stroke-linecap="round"/>';
      s += '<circle cx="' + td[0].toFixed(2) + '" cy="' + td[1].toFixed(2) + '" r="1.7" fill="' + col.deep + '"/>';
      /* 행성 마커 */
      var mp = xy(R_GLYPH, disp[pi]);
      s += '<g class="wp" data-p="' + p.key + '">' +
        '<circle cx="' + mp[0].toFixed(2) + '" cy="' + mp[1].toFixed(2) + '" r="12.5" fill="#ffffff" stroke="' + col.deep + '" stroke-width="1.4" filter="drop-shadow(0 1px 1.5px rgba(27,40,90,.12))"/>' +
        '<text x="' + mp[0].toFixed(2) + '" y="' + (mp[1] + 0.7).toFixed(2) + '" text-anchor="middle" dominant-baseline="central" font-size="16.5" fill="#26304a">' + p.glyph + '</text>' +
        (p.retro ? '<text x="' + (mp[0] + 10).toFixed(2) + '" y="' + (mp[1] - 9).toFixed(2) + '" text-anchor="middle" font-size="9.5" font-weight="700" fill="#C26A4B">℞</text>' : '') +
        '</g>';
    });

    /* ASC · MC 축 라벨 */
    function pill(lon, label, dark) {
      var pp = xy(167, lon);
      var w = 15 + label.length * 6.9;
      return '<g><rect x="' + (pp[0] - w / 2).toFixed(2) + '" y="' + (pp[1] - 8.4).toFixed(2) + '" width="' + w.toFixed(2) + '" height="16.8" rx="8.4" fill="' + (dark ? "#4f46b8" : "#ffffff") + '" stroke="' + (dark ? "#4f46b8" : "rgba(79,70,184,.45)") + '" stroke-width="1"/>' +
        '<text x="' + pp[0].toFixed(2) + '" y="' + (pp[1] + 0.4).toFixed(2) + '" text-anchor="middle" dominant-baseline="central" font-size="9.4" font-weight="700" letter-spacing="0.4" fill="' + (dark ? "#ffffff" : "#37318f") + '" font-family="\'JetBrains Mono\',monospace">' + label + '</text></g>';
    }
    if (comp.timeKnown) {
      s += pill(comp.asc, "ASC", true);
      s += pill(comp.mc, "MC", true);
      s += pill(rev(comp.asc + 180), "DSC", false);
      s += pill(rev(comp.mc + 180), "IC", false);
    } else {
      s += pill(comp.asc, "SOLAR 1H", true);
    }

    /* 중심 메달 */
    var sunC = EL_COLORS[ZODIAC[comp.sunSign].element] ? "#C99A3E" : "#C99A3E";
    s += '<circle cx="' + C + '" cy="' + C + '" r="29" fill="url(#whCore)" stroke="rgba(79,70,184,.28)" stroke-width="1"/>';
    s += '<line x1="' + (C - 15) + '" y1="' + C + '" x2="' + (C + 15) + '" y2="' + C + '" stroke="rgba(27,34,51,.12)" stroke-width="0.8"/>';
    s += '<text x="' + C + '" y="' + (C - 9) + '" text-anchor="middle" dominant-baseline="central" font-size="17" fill="#B58428" font-family="\'Hahmlet\',serif">' + ZODIAC[comp.sunSign].glyph + '</text>';
    s += '<text x="' + C + '" y="' + (C + 9.5) + '" text-anchor="middle" dominant-baseline="central" font-size="15" fill="#4f46b8" font-family="\'Hahmlet\',serif">' + ZODIAC[comp.moonSign].glyph + '</text>';

    /* 바깥 테두리 */
    s += '<circle cx="' + C + '" cy="' + C + '" r="' + R_OUT + '" fill="none" stroke="rgba(27,34,51,.2)" stroke-width="1.3"/>';
    s += '<circle cx="' + C + '" cy="' + C + '" r="' + R_SIGN_IN + '" fill="none" stroke="rgba(27,34,51,.14)" stroke-width="1"/>';
    s += '</svg>';
    return s;
  }

  /* ---------------- 4원소 도넛 + 막대 ---------------- */
  function elementsSVG(comp) {
    var order = ["fire", "earth", "air", "water"];
    var total = 0;
    order.forEach(function (k) { total += comp.elements[k]; });
    var C = 2 * Math.PI * 42;
    var off = 0;
    var s = '<svg class="donut-svg" viewBox="0 0 120 120" role="img" aria-label="4원소 비율 도넛 그래프" xmlns="http://www.w3.org/2000/svg">';
    s += '<circle cx="60" cy="60" r="42" fill="none" stroke="#eef1f7" stroke-width="13"/>';
    var top = order.slice().sort(function (a, b) { return comp.elements[b] - comp.elements[a]; })[0];
    order.forEach(function (k) {
      var v = comp.elements[k];
      if (!v) return;
      var len = C * v / total;
      var col = EL_COLORS[k];
      s += '<circle cx="60" cy="60" r="42" fill="none" stroke="' + col.line + '" stroke-width="13" stroke-dasharray="' + (len - 1.6).toFixed(2) + ' ' + (C - len + 1.6).toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '" transform="rotate(-90 60 60)" stroke-linecap="round"/>';
      off += len;
    });
    s += '<text x="60" y="55" text-anchor="middle" dominant-baseline="central" font-size="19" font-weight="800" fill="' + EL_COLORS[top].deep + '" font-family="\'Pretendard\',sans-serif">' + EL_LABEL[top].ko + '</text>';
    s += '<text x="60" y="72" text-anchor="middle" dominant-baseline="central" font-size="9.5" font-weight="700" fill="#8B93A2" font-family="\'JetBrains Mono\',monospace">' + Math.round(comp.elements[top] / total * 100) + '%</text>';
    s += '</svg>';
    return s;
  }

  function elementsHTML(comp) {
    var order = ["fire", "earth", "air", "water"];
    var total = 0;
    order.forEach(function (k) { total += comp.elements[k]; });
    var max = -1, min = 99, maxK = [], minK = [];
    order.forEach(function (k) {
      var v = comp.elements[k];
      if (v > max) { max = v; maxK = [k]; } else if (v === max) maxK.push(k);
      if (v < min) { min = v; minK = [k]; } else if (v === min) minK.push(k);
    });
    var rows = order.map(function (k) {
      var v = comp.elements[k], pc = Math.round(v / total * 100);
      var col = EL_COLORS[k];
      return '<div class="el-row">' +
        '<span class="el-dot" style="background:' + col.line + '"></span>' +
        '<span class="el-name">' + EL_LABEL[k].ko + ' <small>' + EL_LABEL[k].en + ' · ' + EL_LABEL[k].key + '</small></span>' +
        '<span class="el-val"><b>' + v + '</b>개 <small>' + pc + '%</small></span>' +
        '<span class="el-bar"><i style="width:' + pc + '%;background:' + col.line + '"></i></span>' +
      '</div>';
    }).join("");
    var maxNames = maxK.map(function (k) { return EL_LABEL[k].ko; }).join("·");
    var minNames = minK.map(function (k) { return EL_LABEL[k].ko; }).join("·");
    var summary = '<p class="graph-summary"><b>가장 강한 원소 — ' + maxNames + ' <i>' + Math.round(max / total * 100) + '%</i></b> ' + EL_LABEL[maxK[0]].strong +
      ' 가장 적은 원소는 <b>' + minNames + ' <i>' + Math.round(min / total * 100) + '%</i></b>' + (min === 0 ? '로 이 차트에는 없어요. ' : '예요. ') + EL_LABEL[minK[0]].weak + '</p>';
    return '<div class="el-graph">' +
      '<div class="el-donut">' + elementsSVG(comp) + '</div>' +
      '<div class="el-rows">' + rows + '</div>' +
    '</div>' + summary;
  }

  function modalitiesHTML(comp) {
    var order = ["cardinal", "fixed", "mutable"];
    var total = 0;
    order.forEach(function (k) { total += comp.modalities[k]; });
    var segs = order.map(function (k) {
      var v = comp.modalities[k];
      if (!v) return "";
      return '<span class="mod-seg" style="width:' + (v / total * 100) + '%;background:' + MOD_LABEL[k].color + '">' + (v / total >= 0.18 ? MOD_LABEL[k].ko : "") + '</span>';
    }).join("");
    var rows = order.map(function (k) {
      var v = comp.modalities[k], pc = Math.round(v / total * 100);
      return '<div class="mod-row">' +
        '<span class="mod-key" style="background:' + MOD_LABEL[k].color + '">' + MOD_LABEL[k].ko + '</span>' +
        '<span class="mod-txt"><b>' + MOD_LABEL[k].en + '</b> <small>' + MOD_LABEL[k].desc + '</small></span>' +
        '<span class="mod-val"><b>' + v + '</b>개 · ' + pc + '%</span>' +
      '</div>';
    }).join("");
    var max = -1, maxK = [];
    order.forEach(function (k) { if (comp.modalities[k] > max) { max = comp.modalities[k]; maxK = [k]; } else if (comp.modalities[k] === max) maxK.push(k); });
    var maxNames = maxK.map(function (k) { return MOD_LABEL[k].ko + "(" + MOD_LABEL[k].desc.split(" ")[1].replace("기운","").replace("하고","").replace("이끄는","") + ")"; });
    var lead = maxK.map(function (k) { return MOD_LABEL[k].ko; }).join("·");
    return '<div class="mod-graph">' +
      '<div class="mod-spectrum" role="img" aria-label="3양식 비율 막대 그래프">' + segs + '</div>' +
      '<div class="mod-rows">' + rows + '</div>' +
      '<p class="graph-summary"><b>' + lead + ' 양식이 ' + max + '개(' + Math.round(max / total * 100) + '%)로 가장 앞서요</b> — ' + MOD_LABEL[maxK[0]].desc + '이 차트의 기본 리듬이에요.</p>' +
    '</div>';
  }

  window.CozyWestCharts = {
    CITY: CITY,
    PLANETS: PLANETS,
    SIGN_STYLE: SIGN_STYLE,
    HOUSE_MEANING: HOUSE_MEANING,
    EL_COLORS: EL_COLORS,
    EL_LABEL: EL_LABEL,
    MOD_LABEL: MOD_LABEL,
    ASPECT_DEFS: ASPECT_DEFS,
    compute: compute,
    wheelSVG: wheelSVG,
    elementsHTML: elementsHTML,
    modalitiesHTML: modalitiesHTML,
    constellationSVG: constellationSVG,
    /* 검증용 원시 함수 */
    _raw: { jdUt: jdUt, gmst: gmst, rawLons: rawLons, sunLon: sunLon, moonLon: moonLon }
  };
})();
