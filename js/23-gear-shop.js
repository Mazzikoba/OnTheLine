/* ON THE LINE · js/23-gear-shop.js — 상점·장비(CR 경제) 모듈 */
(() => {
  'use strict';

  const STORAGE_KEY = 'otl_rpg_gear_v1';
  const SLOTS = [
    { id: 'rod',   name: '낚싯대', mainStat: 'rodPump',    subPool: ['rodStamina', 'rodBacklash'] },
    { id: 'line',  name: '낚싯줄', mainStat: 'lineDanger', subPool: ['lineSpike', 'lineEscape'] },
    { id: 'hook',  name: '바늘',   mainStat: 'hookThrash', subPool: ['hookWindow', 'hookDeep'] },
    { id: 'reel',  name: '릴',     mainStat: 'reelSpeed',  subPool: ['reelDrag', 'reelRecover'] },
    { id: 'float', name: '찌',     mainStat: 'floatWait',  subPool: ['floatHold', 'floatPrebite'] },
    { id: 'ruler', name: '계측자', mainStat: 'rulerCr',    subPool: ['rate40', 'rate50'] }
  ];

  const STAT_META = {
    rodPump:      { label: '펌핑 당김 거리',     unit: '%' },
    rodStamina:   { label: '대물 체력 소모',     unit: '%' },
    rodBacklash:  { label: '되치기 내성',        unit: '%' },
    lineDanger:   { label: '위험 텐션 버팀',     unit: '%' },
    lineSpike:    { label: '텐션 급등 완화',     unit: '%' },
    lineEscape:   { label: '도주 한계 거리',     unit: '%' },
    hookThrash:   { label: '바늘털이 빠짐 저항', unit: '%' },
    hookWindow:   { label: '챔질 판정 완화',     unit: '%' },
    hookDeep:     { label: '깊은 챔질 보정',     unit: '%' },
    reelSpeed:    { label: '릴링 회수 효율',     unit: '%' },
    reelDrag:     { label: '드래그 한계 확장',   unit: '%' },
    reelRecover:  { label: '텐션 회복 속도',     unit: '%' },
    floatWait:    { label: '입질 대기 단축',     unit: '%' },
    floatHold:    { label: '본신 유지 연장',     unit: '%' },
    floatPrebite: { label: '예신 단축',          unit: '%' },
    rulerCr:      { label: 'CR 획득량 증가',     unit: '%' },
    rate40:       { label: '4짜 조우율 보정',    unit: '%' },
    rate50:       { label: '5짜 조우율 보정',    unit: '%' }
  };

  const TIERS = {
    common:    { idx: 0, name: '일반', main: [0, 0],       sub: [0, 0],       subCnt: 0, baseVal: 120 },
    uncommon:  { idx: 1, name: '고급', main: [0.12, 0.28], sub: [0, 0],       subCnt: 0, baseVal: 300 },
    rare:      { idx: 2, name: '희귀', main: [0.22, 0.42], sub: [0.08, 0.20], subCnt: 1, baseVal: 750 },
    epic:      { idx: 3, name: '영웅', main: [0.34, 0.58], sub: [0.14, 0.28], subCnt: 2, baseVal: 1900 },
    legendary: { idx: 4, name: '전설', main: [0.45, 0.75], sub: [0.20, 0.38], subCnt: 2, baseVal: 5500 }
  };

  const RULER_RANGES = {
    rulerCr: { common:[0,0], uncommon:[1.0,2.5], rare:[2.0,4.0], epic:[3.5,6.0], legendary:[5.0,8.0] },
    rate40:  { common:[0,0], uncommon:[0.2,0.5], rare:[0.4,0.8], epic:[0.6,1.1], legendary:[0.9,1.5] },
    rate50:  { common:[0,0], uncommon:[0.1,0.25], rare:[0.2,0.4], epic:[0.3,0.6], legendary:[0.45,0.8] }
  };

  const LEG_UNIQUES = {
    rod:   { title: '대물 브레이커', desc: '4짜 이상 펌핑 성공 시 1.5초간 대물 체력 소모 +1.2%' },
    line:  { title: '임계선 세이브', desc: '판당 1회, 목줄 터짐 직전(위험 85%) 0.04초 타이머 정지' },
    hook:  { title: '관통 락',       desc: '깊은 챔질 성공 시 첫 바늘털이 빠짐 위험 누적 6% 감소' },
    reel:  { title: '카운터 회수',   desc: '바늘털이·급돌진 직후 2초간 릴링 회수 효율 +1.5%' },
    float: { title: '피크 바이트',   desc: '너울·밤바다에서 입질 대기 단축 + 본신 유지 +0.12초' },
    ruler: { title: '트로피 보너스', desc: '4짜 이상 랜딩 또는 신기록 갱신 시 CR +10% 추가 지급' }
  };

  const ITEM_NAMES = {
    // 낚싯대: 등급별 가상 브랜드 (게임 속 낚싯대 사진의 글자와 같은 이름)
    rod:   ['NEXFISH BASIC ISO', 'SEAWORKS POWER ISO', 'TIDELINE NEO FLEX', 'AQUARISE TITAN FORCE', 'DEEPSTRIKE OCEAN MASTER'],
    // 원줄: 등급별 가상 브랜드 (스풀 라벨 이미지와 같은 이름)
    line:  ['NEXFISH BASIC ISO', 'SEAWORKS FLOAT MASTER', 'TIDELINE NEO FRICTION', 'AQUARISE ISO SPECIAL', 'DEEPSTRIKE OCEAN SHINE'],
    hook:  ['기본 감성돔 2호', '불소코팅 3호 바늘', '마이크로 바브 3호', '나노 관통 4호 바늘', '골드 락 마스터 바늘'],
    reel:  ['스탠다드 2500번', '마그실드 LBD 2500', '카본로터 LBD 3000', '토너먼트 에디션 LBD', '임페리얼 크라운 LBD'],
    float: ['기본 0.5호 구멍찌', '고감도 오동나무 찌', '저중심 토너먼트 찌', '카본 링 자립 찌', '시그니처 올웨더 마스터 찌'],
    ruler: ['기본 PVC 계측자', '와이드 방수 계측자', '알루미늄 3K 계측보드', '공식 토너먼트 계측판', '챔피언 골드 공식 계측기']
  };

  const BOXES = [
    {
      id: 'basic', cls: 'basic', name: '입문 채비 상자', price: 300,
      desc: '일반 40% · 고급 45% · 희귀 13% · 영웅 1.9% · 전설 0.1%',
      weights: [['common', 0.40], ['uncommon', 0.45], ['rare', 0.13], ['epic', 0.019], ['legendary', 0.001]]
    },
    {
      id: 'pro', cls: 'pro', name: '토너먼트 프로 상자', price: 1200,
      desc: '고급 38% · 희귀 46% · 영웅 15% · 전설 1.0%',
      weights: [['uncommon', 0.38], ['rare', 0.46], ['epic', 0.15], ['legendary', 0.01]]
    },
    {
      id: 'master', cls: 'master', name: '마스터 장인 상자', price: 3800,
      desc: '희귀 48% · 영웅 47% · 전설 5.0%',
      weights: [['rare', 0.48], ['epic', 0.47], ['legendary', 0.05]]
    }
  ];

  function uid() { return 'g_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7); }
  function rRange(lo, hi) { return Number((lo + Math.random() * (hi - lo)).toFixed(2)); }

  function rollItem(slotId, tierKey) {
    const slot = SLOTS.find((s) => s.id === slotId) || SLOTS[0];
    const T = TIERS[tierKey] || TIERS.common;
    const name = (ITEM_NAMES[slot.id] && ITEM_NAMES[slot.id][T.idx]) || `${T.name} ${slot.name}`;
    let main = null;
    const subs = [];
    const quals = [];

    if (tierKey !== 'common') {
      const mRange = slot.id === 'ruler' ? RULER_RANGES[slot.mainStat][tierKey] : T.main;
      const mVal = rRange(mRange[0], mRange[1]);
      main = { key: slot.mainStat, val: mVal, min: mRange[0], max: mRange[1] };
      quals.push(mRange[1] > mRange[0] ? (mVal - mRange[0]) / (mRange[1] - mRange[0]) : 1);

      const pool = slot.subPool.slice();
      for (let i = 0; i < T.subCnt && pool.length; i++) {
        const pickIdx = Math.floor(Math.random() * pool.length);
        const sk = pool.splice(pickIdx, 1)[0];
        const sRange = slot.id === 'ruler' ? RULER_RANGES[sk][tierKey] : T.sub;
        const sVal = rRange(sRange[0], sRange[1]);
        subs.push({ key: sk, val: sVal, min: sRange[0], max: sRange[1] });
        quals.push(sRange[1] > sRange[0] ? (sVal - sRange[0]) / (sRange[1] - sRange[0]) : 1);
      }
    }

    const quality = quals.length ? Math.round((quals.reduce((a, b) => a + b, 0) / quals.length) * 100) : 0;
    const refundPct = 0.30 + 0.30 * (quality / 100);
    const resaleCr = Math.round(T.baseVal * refundPct);
    const unique = tierKey === 'legendary' ? LEG_UNIQUES[slot.id] : null;

    return {
      id: uid(), slot: slot.id, tier: tierKey, name,
      main, subs, unique, quality,
      refundPct: Math.round(refundPct * 100), resaleCr
    };
  }

  // 라커룸 업적 스킨 고정 능력치 계산 (4짜=고급 고정 / 5짜·랭킹=희귀 고정)
  function getLockerSkinFixedItem(slotId) {
    const sp = window.__getSeasonProfile ? window.__getSeasonProfile() : (typeof seasonProfile !== 'undefined' ? seasonProfile : null);
    const cat = window.__SKIN_CATALOG || {};
    if (!sp) return null;
    const map = {
      rod:   { list: cat.rod || [],   id: sp.rodSkin || 'classic' },
      reel:  { list: cat.reel || [],  id: sp.reelSkin || 'gunmetal' },
      float: { list: cat.float || [], id: sp.floatSkin || 'vermilion' },
      ruler: { list: cat.ruler || [], id: sp.rulerSkin || 'classic' }
    }[slotId];
    if (!map) return null;
    const sk = map.list.find((x) => x.id === map.id);
    if (!sk || sk.cond === '기본 지급') return null;
    const cond = sk.cond || '';
    const isRare = cond.includes('5짜') || cond.includes('골드') || cond.includes('다이아') || cond.includes('챌린저') || (sk.tier || 0) >= 2;
    const tierKey = isRare ? 'rare' : 'uncommon'; // A안: 추가 합산용 하향 보너스 (4짜 고급 / 5짜·랭킹 희귀)
    const slot = SLOTS.find((s) => s.id === slotId);
    const mainVal = slotId === 'ruler' ? (isRare ? 1.0 : 0.5) : (isRare ? 0.10 : 0.06);
    const subVal  = slotId === 'ruler' ? 0.15 : 0.04;
    return {
      slot: slotId, tier: tierKey, tierIdx: isRare ? 2 : 1, name: sk.name,
      main: { key: slot.mainStat, val: mainVal },
      subs: isRare ? [{ key: slot.subPool[0], val: subVal }] : [],
      sourceLabel: `외형 추가 (${isRare ? '희귀' : '고급'})`
    };
  }

  function makeStarterState() {
    const equipped = {};
    SLOTS.forEach((s) => { equipped[s.id] = rollItem(s.id, 'common'); });
    return { cr: 0, equipped, inventory: [], bestCm: 0, stats: { earned: 0, opened: 0, sold: 0 } };
  }

  let state = makeStarterState();
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (raw && raw.equipped) {
      state = Object.assign(makeStarterState(), raw);
      SLOTS.forEach((s) => { if (!state.equipped[s.id]) state.equipped[s.id] = rollItem(s.id, 'common'); });
    }
  } catch (_) {}
  // 예전 이름으로 저장된 장비(장착·보관함)를 새 브랜드 이름으로 변환 — 능력치는 그대로
  (function migrateLineNames() {
    const OLD = {
      line: ['나일론 2호줄', '플로로 카본 1.75호', '세미플로팅 프로라인', '제로스트레치 하이브리드', '에이펙스 티탄코팅 원줄'],
      rod: ['입문 카본대', '솔리드 1호대', '블랙 토너먼트대', '하이퍼 3K 이소대', '크라운 마스터 1.25호']
    };
    const fix = (it) => {
      if (!it || !OLD[it.slot]) return;
      const i = OLD[it.slot].indexOf(it.name);
      if (i >= 0) it.name = ITEM_NAMES[it.slot][i];
    };
    try {
      Object.values(state.equipped || {}).forEach(fix);
      (state.inventory || []).forEach(fix);
    } catch (_) {}
  })();

  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) {}
    syncWalletBadges();
  }

  function syncWalletBadges() {
    const fmt = state.cr.toLocaleString();
    const el1 = document.getElementById('cafeCrBadge'); if (el1) el1.textContent = `${fmt} CR`;
    const el2 = document.getElementById('hudCrVal'); if (el2) el2.textContent = fmt;
    const el3 = document.getElementById('rpgWalletVal'); if (el3) el3.textContent = `💰 ${fmt} CR`;
    const el4 = document.getElementById('rpgInvCnt'); if (el4) el4.textContent = `(${state.inventory.length})`;
  }

  function getEffectiveItem(slotId) {
    const farmed = state.equipped[slotId];
    const skinBonus = getLockerSkinFixedItem(slotId);
    return { item: farmed, skinBonus: skinBonus || null, isAch: false };
  }

  function getBonuses() {
    const b = {
      rodPump: 0, rodStamina: 0, rodBacklash: 0,
      lineDanger: 0, lineSpike: 0, lineEscape: 0,
      hookThrash: 0, hookWindow: 0, hookDeep: 0,
      reelSpeed: 0, reelDrag: 0, reelRecover: 0,
      floatWait: 0, floatHold: 0, floatPrebite: 0,
      rulerCr: 0, rate40: 0, rate50: 0,
      legRod: false, legLine: false, legHook: false, legReel: false, legFloat: false, legRuler: false,
      _skin: {
        rodPump: 0, rodStamina: 0, reelSpeed: 0, reelDrag: 0,
        floatWait: 0, floatHold: 0, rulerCr: 0, rate40: 0
      }
    };
    SLOTS.forEach((s) => {
      const { item, skinBonus } = getEffectiveItem(s.id);
      if (item) {
        if (item.main && b.hasOwnProperty(item.main.key)) b[item.main.key] += item.main.val;
        if (Array.isArray(item.subs)) item.subs.forEach((sub) => { if (b.hasOwnProperty(sub.key)) b[sub.key] += sub.val; });
        if (item.tier === 'legendary') {
          const lk = 'leg' + s.id.charAt(0).toUpperCase() + s.id.slice(1);
          if (b.hasOwnProperty(lk)) b[lk] = true;
        }
      }
      if (skinBonus) {
        if (skinBonus.main && b.hasOwnProperty(skinBonus.main.key)) {
          b[skinBonus.main.key] += skinBonus.main.val;
          if (b._skin.hasOwnProperty(skinBonus.main.key)) b._skin[skinBonus.main.key] += skinBonus.main.val;
        }
        if (Array.isArray(skinBonus.subs)) skinBonus.subs.forEach((sub) => {
          if (b.hasOwnProperty(sub.key)) b[sub.key] += sub.val;
          if (b._skin.hasOwnProperty(sub.key)) b._skin[sub.key] += sub.val;
        });
      }
    });
    b.rodPump = Math.min(1.0, b.rodPump); b.rodStamina = Math.min(0.6, b.rodStamina); b.rodBacklash = Math.min(0.6, b.rodBacklash);
    b.lineDanger = Math.min(1.0, b.lineDanger); b.lineSpike = Math.min(0.6, b.lineSpike); b.lineEscape = Math.min(0.6, b.lineEscape);
    b.hookThrash = Math.min(1.0, b.hookThrash); b.hookWindow = Math.min(0.6, b.hookWindow); b.hookDeep = Math.min(0.6, b.hookDeep);
    b.reelSpeed = Math.min(1.0, b.reelSpeed); b.reelDrag = Math.min(0.6, b.reelDrag); b.reelRecover = Math.min(0.6, b.reelRecover);
    b.floatWait = Math.min(1.0, b.floatWait); b.floatHold = Math.min(0.6, b.floatHold); b.floatPrebite = Math.min(0.6, b.floatPrebite);
    return b;
  }

  // 4 Distinct 2D Illustrated Merchants + 96 Unique Non-Repeating Dialogues
  const MERCHANTS = [
    {
      id: 'park', name: '박 사장', role: '어판장 베테랑 경매사', img: 'assets/img/merchant_park.webp',
      quotes: {
        0: [
          '작아도 씨알이 탱탱하네! 깔끔하게 {CR} CR 쳐줄게!',
          '아따, 손바닥만 해도 눈알이 살아있어! {CR} CR 바로 쏜다!',
          '오늘 첫 마수걸이인가? 기분 좋게 {CR} CR 챙겨가!',
          '잔챙이도 굽거나 조림하면 끝내주지! {CR} CR에 넘겨!',
          '비늘 광택 보소~ 사이즈는 아담해도 {CR} CR 값어치 하네!',
          '다음엔 4짜 끌어올려 와! 이건 {CR} CR에 내가 받을게!'
        ],
        1: [
          '오~ 준수한 3짜 감성돔! 시세 맞춰 {CR} CR 바로 정산!',
          '이야, 등살이 제법 올랐는데? {CR} CR에 바로 낙찰!',
          '이 정도 3짜면 횟감으로 딱이지! {CR} CR 얹어줄게!',
          '손맛 좀 봤겠는데 조사님? 깔끔하게 {CR} CR 받으셔!',
          '때깔 좋고 힘도 좋아 보이네! {CR} CR에 내가 가져가겠어!',
          '경매장 나오면 바로 팔릴 3짜야! {CR} CR 챙겨드리지!'
        ],
        2: [
          '와, 4짜 대물이다!! 귀한 씨알이니 {CR} CR 바로 쏜다!',
          '어이쿠! 이 묵직한 4짜 체고 보소! 최고가 {CR} CR 낙찰!!',
          '경매장 난리 나겠는데?! 4짜 감성돔 {CR} CR에 모십니다!',
          '조사님 오늘 물때 제대로 탔네! {CR} CR 화끈하게 쳐줄게!',
          '이만한 4짜는 부르는 게 값이지! {CR} CR 바로 받아가셔!',
          '등지느러미 선 것 좀 봐! 특A급 4짜 {CR} CR 정산 완료!'
        ],
        3: [
          '세상에 5짜 괴물!! 사장님, {CR} CR에 당장 모셔갑니다!!',
          '어판장 20년 만에 보는 5짜 자태!! {CR} CR 전액 현찰 정산!!',
          '미쳤다!! 이건 경매장 헤드라인감!! {CR} CR 최고가 갑니다!!',
          '무릎 꿇고 받아야 할 5짜 대물!! {CR} CR 아낌없이 쏩니다!!',
          '오늘 포구 전설 썼네 조사님!! {CR} CR 바로 꽂아드리지!!',
          '이 무게감 실화냐?! 특특대물 {CR} CR로 모시겠습니다!!'
        ]
      }
    },
    {
      id: 'kim', name: '김 여사', role: '포구 활어 횟집 큰손', img: 'assets/img/merchant_kim.webp',
      quotes: {
        0: [
          '아이고 귀여운 놈 잡았네~ 이모가 {CR} CR 넉넉히 쳐줄게!',
          '작아도 바다 향이 그대로네! {CR} CR 챙겨서 채비 보태써~',
          '우리 가게 매운탕에 넣으면 딱이겠다! {CR} CR 받아요~',
          '어휴 싱싱해라! 빈손보다 백 배 낫지, {CR} CR 줄게!',
          '초보 때도 다 이만한 거부터 잡는 거야~ {CR} CR 챙겨가!',
          '펄떡거리는 것 좀 봐! 인심 써서 {CR} CR 쳐줄게~'
        ],
        1: [
          '어머나, 먹음직스러운 3짜네! {CR} CR에 이모가 바로 살게!',
          '살이 통통하게 올라서 회 뜨면 달겠다~ {CR} CR 받아요!',
          '우리 단골손님들이 딱 좋아하는 사이즈야! {CR} CR 줄게!',
          '조사님 실력이 나날이 느네~ {CR} CR 듬뿍 챙겨줄게!',
          '수조에 넣으면 제일 먼저 팔리겠어! {CR} CR 바로 정산!',
          '눈이 맑고 비늘이 반짝이네~ {CR} CR 기분 좋게 받아가!'
        ],
        2: [
          '세상에나 4짜가 나왔어?! 이모가 {CR} CR 시원하게 쏠게!',
          '아이고 장하다!! 이만한 4짜 오랜만이네, {CR} CR 챙겨가요!',
          'VIP 손님상에 올릴 특급 4짜야! {CR} CR 아깝지가 않다!',
          '조사님 오늘 대박 쳤네~ {CR} CR 두둑하게 받아가요!',
          '체고가 어쩜 이렇게 두툼해?! {CR} CR 바로 쳐줄게!',
          '포구에서 소문나겠어~ 4짜 대물 {CR} CR에 내가 찜!'
        ],
        3: [
          '어머 세상에 5짜 괴물이야!! {CR} CR 다 줄 테니 나한테 팔아!!',
          '내가 횟집 30년 하면서 이런 5짜는 손에 꼽아! {CR} CR 받아가요!!',
          '하늘이 내린 5짜 감성돔이네!! {CR} CR 최고가로 모실게!!',
          '손이 떨릴 정도네!! 특대물 {CR} CR 바로 챙겨드려요!!',
          '오늘 가게 잔치 열어야겠다!! {CR} CR 화끈하게 쏴줄게!!',
          '이런 5짜를 직접 낚다니 대단해!! {CR} CR 전액 정산!'
        ]
      }
    },
    {
      id: 'lee', name: '이 셰프', role: '오마카세 일식 헤드셰프', img: 'assets/img/merchant_lee.webp',
      quotes: {
        0: [
          '사이즈는 작지만 활어 상태가 깔끔하군요. {CR} CR 드리죠.',
          '구이용으로는 나쁘지 않은 선도입니다. {CR} CR에 매입하겠습니다.',
          '스트레스 없이 잘 올리셨네요. 기본가 {CR} CR 정산합니다.',
          '비늘 손상이 적어서 마음에 듭니다. {CR} CR 챙겨가세요.',
          '워밍업치고는 훌륭합니다. {CR} CR로 계산해 드리죠.',
          '다음엔 40cm 이상 기대하겠습니다. 우선 {CR} CR입니다.'
        ],
        1: [
          '밸런스 좋은 3짜군요. 숙성회로 딱입니다. {CR} CR 드리죠.',
          '지느러미와 아가미 상태가 아주 우수합니다. {CR} CR에 사겠습니다.',
          '탄력이 살아있는 3짜 감성돔이네요. {CR} CR 정산해 드립니다.',
          '오늘 디너 코스에 바로 쓰기 좋겠습니다. {CR} CR 받으세요.',
          '깔끔한 랜딩이었군요. 선도 점수 포함 {CR} CR입니다.',
          '이 정도 퀄리티면 언제든 환영입니다. {CR} CR 지급하겠습니다.'
        ],
        2: [
          '훌륭합니다… 4짜 자연산의 기름기가 느껴지네요. {CR} CR 드리죠!',
          '이 체고와 광택, 오마카세 메인감입니다! {CR} CR에 매입합니다.',
          '흠잡을 데 없는 4짜 감성돔이군요. 최고 대우 {CR} CR입니다!',
          '칼 대기가 아까울 정도로 완벽한 4짜네요. {CR} CR 바로 결제하죠.',
          '오늘 밤 시그니처 사시미는 이걸로 결정입니다. {CR} CR!',
          '대단한 실력이십니다. 특급 4짜 감정가 {CR} CR입니다!'
        ],
        3: [
          '말도 안 되는 5짜… 이건 예술 작품입니다! {CR} CR 전액 지급!!',
          '평생 한 번 다뤄볼까 말까 한 5짜 자연산! {CR} CR에 모시겠습니다!',
          '완벽한 체고, 완벽한 선도! 셰프의 명예를 걸고 {CR} CR 드립니다!',
          'VIP 프라이빗 코스 단독 메인 확정! {CR} CR 즉시 정산하겠습니다!',
          '이 정도 5짜는 어디서도 못 구합니다. {CR} CR 아낌없이 드리죠!',
          '조사님께 경의를 표합니다. 특대물 최고가 {CR} CR입니다!!'
        ]
      }
    },
    {
      id: 'yoon', name: '윤 매니저', role: '수산 직거래 플랫폼 바이어', img: 'assets/img/merchant_yoon.webp',
      quotes: {
        0: [
          '실시간 시세 확인 완료! 산지 직송가 {CR} CR 바로 입금할게요!',
          '작아도 선도 등급 S네요~ {CR} CR 즉시 정산해 드립니다!',
          '라이브 커머스 소포장용으로 딱이에요! {CR} CR 챙겨가세요!',
          '빠른 랜딩 덕분에 활어 상태 좋아요! {CR} CR 정산 완료!',
          '티끌 모아 전설 채비! 우선 {CR} CR 바로 적립해 드릴게요!',
          '깔끔한 감성돔이네요~ 오늘 시세 {CR} CR 바로 쏴드려요!'
        ],
        1: [
          '오! 인기 제일 많은 3짜 스펙이에요! {CR} CR 바로 매입할게요!',
          '직거래 장터에서 1분 컷 날 3짜네요! {CR} CR 즉시 입금!',
          '체중·선도 둘 다 합격점! 프리미엄 시세 {CR} CR 드릴게요!',
          '조사님 오늘 페이스가 좋으시네요! {CR} CR 빠르게 정산해요!',
          '산지 직송 베스트셀러 사이즈! {CR} CR 바로 챙겨가세요!',
          '사진 찍자마자 주문 들어올 3짜예요! {CR} CR 지급합니다!'
        ],
        2: [
          '우와 4짜 대물!! 실시간 경매가 폭등 중! {CR} CR 바로 쏩니다!',
          '대박! 4짜 프리미엄 배지 붙여서 {CR} CR 최고가 매입할게요!',
          '본사에서 바로 콜 왔어요! 4짜 특급 시세 {CR} CR 확정!!',
          '이런 4짜는 플랫폼 메인 배너감이에요! {CR} CR 즉시 입금!',
          '조사님 진짜 고수시네요!! 4짜 보너스 포함 {CR} CR 드려요!',
          '선도 100점, 사이즈 100점! {CR} CR 화끈하게 정산 완료!'
        ],
        3: [
          '비상!! 5짜 레전드 등장!! 플랫폼 역대 최고가 {CR} CR 쏩니다!!',
          '실화예요?! 5짜 감성돔 라이브 방송 터지겠어요! {CR} CR 즉시 송금!!',
          '대표님 승인 떨어졌어요! 5짜 특대물 {CR} CR 풀매수합니다!!',
          '오늘의 랭킹 1위급 씨알!! {CR} CR 전액 바로 꽂아드릴게요!!',
          '와 소름 돋았어요!! 5짜 괴물 시세 {CR} CR 아낌없이 드립니다!!',
          '전설 채비에 한 걸음 더! 5짜 대물 {CR} CR 정산 완료!!'
        ]
      }
    }
  ];

  let pendingSale = null;
  let lastMerchantId = null;
  const recentQuotes = [];

  function pickMerchantAndQuote(ft, totalCr) {
    const candidates = MERCHANTS.filter((m) => m.id !== lastMerchantId);
    const merchant = candidates[Math.floor(Math.random() * candidates.length)] || MERCHANTS[0];
    lastMerchantId = merchant.id;
    const pool = merchant.quotes[ft] || merchant.quotes[0];
    let fresh = pool.filter((q) => !recentQuotes.includes(merchant.id + ':' + q));
    if (!fresh.length) fresh = pool;
    const tpl = fresh[Math.floor(Math.random() * fresh.length)];
    recentQuotes.push(merchant.id + ':' + tpl);
    if (recentQuotes.length > 18) recentQuotes.shift();
    return { merchant, quote: tpl.split('{CR}').join(totalCr.toLocaleString()) };
  }

  function appraiseCatch(cm, isDeepHook) {
    const b = getBonuses();
    const ft = cm >= 50 ? 3 : (cm >= 40 ? 2 : (cm >= 30 ? 1 : 0));
    let base = ft === 0 ? 32 + Math.max(0, cm - 20) * 2.2
             : ft === 1 ? 72 + (cm - 30) * 3.8
             : ft === 2 ? 155 + (cm - 40) * 8.5
             : 340 + (cm - 50) * 22.0;
    const isNewBest = cm > (state.bestCm || 0);
    let mult = 1.0 + (isDeepHook ? 0.12 : 0) + (b.rulerCr / 100);
    const trophyLeg = !!(b.legRuler && (cm >= 40 || isNewBest));
    if (trophyLeg) mult += 0.10;
    const totalCr = Math.max(20, Math.round(base * mult));
    const { merchant, quote } = pickMerchantAndQuote(ft, totalCr);
    const tags = [`기본 ${Math.round(base)} CR`];
    if (isDeepHook) tags.push('깊은 챔질 +12%');
    if (b.rulerCr > 0) tags.push(`계측자 +${b.rulerCr.toFixed(1)}%`);
    if (trophyLeg) tags.push('전설 트로피 +10%');
    return { cm, ft, totalCr, merchant, quote, tags: tags.join(' · '), isNewBest };
  }

  function renderMerchant(ap) {
    pendingSale = ap;
    const card = document.getElementById('merchantCard'), btn = document.getElementById('btnRetry');
    if (!card || !btn) return;
    card.style.display = 'block';
    const imgEl = document.getElementById('merchantImg');
    if (imgEl && ap.merchant) imgEl.src = ap.merchant.img;
    document.getElementById('merchantRole').textContent = ap.merchant ? `${ap.merchant.name} · ${ap.merchant.role}` : '어판장 중매인';
    document.getElementById('merchantQuote').textContent = `"${ap.quote}"`;
    document.getElementById('merchantTags').textContent = ap.tags;
    document.getElementById('merchantCr').textContent = `+${ap.totalCr.toLocaleString()} CR`;
    btn.textContent = `💰 ${ap.merchant ? ap.merchant.name : '상인'}에게 판매 (+${ap.totalCr.toLocaleString()} CR)`;
    btn.classList.add('sell-cr-btn');
  }

  function collectAppraisal(ap, silent) {
    if (!ap) return;
    state.cr += ap.totalCr;
    state.stats.earned += ap.totalCr;
    if (ap.cm > (state.bestCm || 0)) state.bestCm = ap.cm;
    save();
    if (!silent && typeof playTone === 'function') {
      playTone(880, 0.08, 'triangle', 0.08);
      setTimeout(() => playTone(1174, 0.14, 'triangle', 0.09), 75);
    }
  }

  function collectPendingSale() {
    if (!pendingSale) return;
    const ap = pendingSale; pendingSale = null;
    collectAppraisal(ap, false);
    const btn = document.getElementById('btnRetry');
    if (btn) { btn.textContent = '확인'; btn.classList.remove('sell-cr-btn'); }
    if (typeof showToast === 'function') {
      showToast(`💰 상인에게 판매 완료! +${ap.totalCr.toLocaleString()} CR (보유 ${state.cr.toLocaleString()} CR)`, 1600);
    }
  }

  // Unified Locker + Shop Hub State
  let hubTab = 'equip';
  let invFilter = 'all';
  let lastRevealed = null;

  function pickBoxTier(box) {
    let r = Math.random();
    for (const [t, w] of box.weights) { if (r <= w) return t; r -= w; }
    return box.weights[box.weights.length - 1][0];
  }

  function openBox(boxId) {
    const box = BOXES.find((b) => b.id === boxId);
    if (!box || state.cr < box.price) return;
    state.cr -= box.price;
    state.stats.opened += 1;
    const slot = SLOTS[Math.floor(Math.random() * SLOTS.length)];
    const tier = pickBoxTier(box);
    const item = rollItem(slot.id, tier);
    state.inventory.unshift(item);
    if (state.inventory.length > 60) {
      const dropped = state.inventory.pop();
      state.cr += dropped.resaleCr;
    }
    lastRevealed = item;
    save();
    if (window.__setRpgGearPreview) window.__setRpgGearPreview(item);
    if (typeof playTone === 'function') {
      playTone(tier === 'legendary' ? 1046 : (tier === 'epic' ? 880 : 659), 0.15, 'triangle', 0.09);
    }
    renderHub();
  }

  function equipItem(itemId) {
    const idx = state.inventory.findIndex((x) => x.id === itemId);
    if (idx === -1) return;
    const item = state.inventory.splice(idx, 1)[0];
    const prev = state.equipped[item.slot];
    state.equipped[item.slot] = item;
    if (prev && prev.tier !== 'common') state.inventory.unshift(prev);
    if (lastRevealed && lastRevealed.id === itemId) lastRevealed = null;
    save();
    if (window.__setRpgGearPreview) window.__setRpgGearPreview(item);
    renderHub();
  }

  function sellItem(itemId) {
    const idx = state.inventory.findIndex((x) => x.id === itemId);
    if (idx === -1) return;
    const item = state.inventory.splice(idx, 1)[0];
    state.cr += item.resaleCr;
    state.stats.sold += 1;
    if (lastRevealed && lastRevealed.id === itemId) lastRevealed = null;
    save();
    if (typeof playTone === 'function') playTone(987, 0.1, 'triangle', 0.07);
    renderHub();
  }

  function bulkSellLow() {
    let gained = 0, cnt = 0;
    state.inventory = state.inventory.filter((it) => {
      if (it.tier === 'common' || it.tier === 'uncommon') { gained += it.resaleCr; cnt += 1; return false; }
      return true;
    });
    if (cnt > 0) {
      state.cr += gained; state.stats.sold += cnt; save(); renderHub();
      if (typeof showToast === 'function') showToast(`일반·고급 ${cnt}개 일괄 매각 (+${gained.toLocaleString()} CR)`, 1500);
    }
  }

  function renderItemCard(it, isEquipped, skinBonus) {
    const slot = SLOTS.find((s) => s.id === it.slot);
    const activeIt = it;
    const T = TIERS[activeIt.tier] || TIERS.common;
    let statsHtml = '';
    if (!activeIt.main) {
      statsHtml = `<div class="rpg-stat-line"><span style="color:#64748b;">기본 채비 (옵션 없음)</span></div>`;
    } else {
      const mm = STAT_META[activeIt.main.key];
      statsHtml += `<div class="rpg-stat-line main"><span>주 · ${mm.label}</span><span class="rpg-stat-val">+${activeIt.main.val.toFixed(2)}${mm.unit}</span></div>`;
      (activeIt.subs || []).forEach((sb) => {
        const sm = STAT_META[sb.key];
        statsHtml += `<div class="rpg-stat-line"><span>보조 · ${sm.label}</span><span class="rpg-stat-val">+${sb.val.toFixed(2)}${sm.unit}</span></div>`;
      });
    }
    if (isEquipped && skinBonus && skinBonus.main) {
      const smm = STAT_META[skinBonus.main.key];
      const mFmt = skinBonus.slot === 'ruler' ? `CR +${skinBonus.main.val.toFixed(1)}%` : `${smm.label.split(' ')[0]} +${skinBonus.main.val.toFixed(2)}%`;
      const sFmt = (skinBonus.subs && skinBonus.subs[0])
        ? (skinBonus.slot === 'ruler' ? ` · 4짜 +${skinBonus.subs[0].val.toFixed(2)}%` : ` · +${skinBonus.subs[0].val.toFixed(2)}%`)
        : '';
      statsHtml += `<div class="rpg-stat-line skin-bonus"><span>✨ 스킨 · ${skinBonus.name}</span><span class="rpg-skin-plus">(+${skinBonus.slot === 'ruler' ? skinBonus.main.val.toFixed(1) : skinBonus.main.val.toFixed(2)}%${sFmt ? sFmt : ''})</span></div>`;
    }
    const achTag = '';
    const uniqHtml = activeIt.unique ? `<div class="rpg-unique-line">★ 전설 고유 · ${activeIt.unique.title}: ${activeIt.unique.desc}</div>` : '';
    const footHtml = isEquipped
      ? `<div class="rpg-item-foot"><span class="rpg-qual">${it.tier === 'common' ? '기본 지급' : `품질 ${it.quality}%`}${skinBonus ? ' · <span style="color:#38bdf8;">스킨 합산중</span>' : ''}</span><span style="font-size:11px;font-weight:800;color:#34d399;">장착 중</span></div>`
      : `<div class="rpg-item-foot">
           <span class="rpg-qual">품질 ${it.quality}% · 환급 ${it.refundPct}%</span>
           <div class="rpg-actions">
             <button type="button" class="rpg-btn-sm equip" data-equip="${it.id}">장착</button>
             <button type="button" class="rpg-btn-sm sell" data-sell="${it.id}">매각 +${it.resaleCr} CR</button>
           </div>
         </div>`;

    return `
      <div class="rpg-item t-${activeIt.tier}" data-prev-slot="${it.slot}" data-prev-tier="${activeIt.tier}" data-prev-id="${it.id || ''}">
        <div class="rpg-item-row">
          <div class="rpg-thumb-box"><canvas class="rpg-thumb-cvs" data-tslot="${it.slot}" data-ttier="${activeIt.tier}"></canvas></div>
          <div class="rpg-item-info">
            <div class="rpg-item-head">
              <span class="rpg-item-name">[${T.name}] ${activeIt.name}</span>
              <span class="rpg-item-meta">${slot.name}</span>
            </div>
            ${statsHtml}
            ${achTag}
          </div>
        </div>
        ${uniqHtml}
        ${footHtml}
      </div>`;
  }

  function hydrateThumbs(container) {
    if (!container || !window.__renderRpgThumb) return;
    container.querySelectorAll('canvas.rpg-thumb-cvs').forEach((cvs) => {
      window.__renderRpgThumb(cvs, cvs.dataset.tslot, cvs.dataset.ttier);
    });
  }

  function renderHub() {
    syncWalletBadges();
    const paneMain = document.getElementById('rpgPaneMain');
    const paneHonor = document.getElementById('rpgPaneHonorWrap');
    if (!paneMain || !paneHonor) return;

    document.querySelectorAll('#rpgHubTabs .rpg-hub-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.htab === hubTab);
    });

    if (hubTab === 'honor') {
      paneMain.style.display = 'none';
      paneHonor.style.display = '';
      decorateLockerSkinCards();
      if (window.__setGearPreview && typeof seasonProfile !== 'undefined') {
        window.__setGearPreview('rod', seasonProfile.rodSkin || 'classic', true);
      }
      return;
    }

    paneHonor.style.display = 'none';
    paneMain.style.display = 'flex';

    if (hubTab === 'shop') {
      const revealHtml = lastRevealed
        ? `<div class="rpg-reveal-box">
             <div style="font-size:11px;font-weight:900;color:#fde047;margin-bottom:6px;">상자 개봉 결과 (상단 실물 스테이지 미리보기)</div>
             ${renderItemCard(lastRevealed, false, null)}
           </div>`
        : '';
      const boxesHtml = BOXES.map((box) => `
        <div class="rpg-box-card ${box.cls}">
          <div class="rpg-box-top">
            <span class="rpg-box-name">${box.name}</span>
            <button type="button" class="rpg-buy-btn" data-buy="${box.id}" ${state.cr < box.price ? 'disabled' : ''}>${box.price.toLocaleString()} CR</button>
          </div>
          <div class="rpg-box-rates">${box.desc}</div>
        </div>`).join('');
      paneMain.innerHTML = revealHtml + boxesHtml;
    } else if (hubTab === 'equip') {
      const b = getBonuses();
      const sk = b._skin || {};
      const skTag = (v, dec) => v > 0 ? `<em class="rpg-skin-plus">(+${v.toFixed(dec)}%)</em>` : '';
      const combatSum = Math.min(5.0, b.rodPump + b.lineDanger + b.hookThrash + b.reelSpeed + b.floatWait).toFixed(2);
      const skinCombatSum = (sk.rodPump || 0) + (sk.reelSpeed || 0) + (sk.floatWait || 0);
      const summary = `
        <div class="rpg-summary-box">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span style="font-weight:900;color:#7dd3fc;">6부위 적용 효과</span>
            <span style="font-size:10.5px;font-weight:800;color:#94a3b8;">전투 ${combatSum}%${skinCombatSum > 0 ? ` <em class="rpg-skin-plus">(스킨 +${skinCombatSum.toFixed(2)}%)</em>` : ''} / 5% 캡</span>
          </div>
          <div class="rpg-sum-grid">
            <span>펌핑 <b>+${b.rodPump.toFixed(2)}%</b>${skTag(sk.rodPump || 0, 2)}</span>
            <span>버팀 <b>+${b.lineDanger.toFixed(2)}%</b></span>
            <span>바늘 <b>+${b.hookThrash.toFixed(2)}%</b></span>
            <span>릴링 <b>+${b.reelSpeed.toFixed(2)}%</b>${skTag(sk.reelSpeed || 0, 2)}</span>
            <span>입질 <b>+${b.floatWait.toFixed(2)}%</b>${skTag(sk.floatWait || 0, 2)}</span>
            <span>CR <b style="color:#fde047;">+${b.rulerCr.toFixed(1)}%</b>${skTag(sk.rulerCr || 0, 1)}</span>
          </div>
        </div>`;
      paneMain.innerHTML = summary + SLOTS.map((s) => {
        const eff = getEffectiveItem(s.id);
        return renderItemCard(state.equipped[s.id], true, eff.skinBonus);
      }).join('');
    } else {
      const chips = [{ id: 'all', name: '전체' }].concat(SLOTS).map((s) =>
        `<button type="button" class="rpg-fchip ${invFilter === s.id ? 'active' : ''}" data-fslot="${s.id}">${s.name}</button>`
      ).join('');
      const list = state.inventory.filter((x) => invFilter === 'all' || x.slot === invFilter);
      const lowCnt = state.inventory.filter((x) => x.tier === 'common' || x.tier === 'uncommon').length;
      const bulkBtn = lowCnt > 0
        ? `<button type="button" class="rpg-btn-sm sell" id="btnBulkSellLow" style="width:100%;padding:8px;">일반·고급 ${lowCnt}개 일괄 중고 판매</button>`
        : '';
      paneMain.innerHTML = `<div class="rpg-filter-row">${chips}</div>` + bulkBtn +
        (list.length ? list.map((it) => renderItemCard(it, false, null)).join('') : `<div class="rpg-summary-box" style="text-align:center;">보관 중인 채비가 없습니다. 채비 상점에서 상자를 열어보세요.</div>`);
    }

    hydrateThumbs(paneMain);

    paneMain.querySelectorAll('[data-buy]').forEach((el) => { el.onclick = (e) => { e.stopPropagation(); openBox(el.dataset.buy); }; });
    paneMain.querySelectorAll('[data-equip]').forEach((el) => { el.onclick = (e) => { e.stopPropagation(); equipItem(el.dataset.equip); }; });
    paneMain.querySelectorAll('[data-sell]').forEach((el) => { el.onclick = (e) => { e.stopPropagation(); sellItem(el.dataset.sell); }; });
    paneMain.querySelectorAll('[data-fslot]').forEach((el) => { el.onclick = () => { invFilter = el.dataset.fslot; renderHub(); }; });
    paneMain.querySelectorAll('.rpg-item[data-prev-slot]').forEach((el) => {
      el.onclick = () => {
        const id = el.dataset.prevId;
        const slot = el.dataset.prevSlot;
        const found = state.inventory.find((x) => x.id === id) || state.equipped[slot];
        if (found && window.__setRpgGearPreview) window.__setRpgGearPreview(found);
      };
    });
    const bb = document.getElementById('btnBulkSellLow'); if (bb) bb.onclick = bulkSellLow;
  }

  function openHub(tab = 'equip') {
    hubTab = tab;
    if (typeof window.__openGearModal === 'function') window.__openGearModal();
    else { const gm = document.getElementById('gearModal'); if (gm) gm.classList.add('show'); }
    renderHub();
    if (tab !== 'honor' && window.__setRpgGearPreview) {
      const target = (tab === 'shop' && lastRevealed) ? lastRevealed : state.equipped.rod;
      window.__setRpgGearPreview(target);
    }
  }

  function bindAll() {
    syncWalletBadges();
    const hudBtn = document.getElementById('btnHudCrShop');
    if (hudBtn) hudBtn.onclick = () => openHub('shop');
    document.querySelectorAll('#rpgHubTabs .rpg-hub-tab').forEach((btn) => {
      btn.onclick = () => {
        hubTab = btn.dataset.htab;
        renderHub();
        if (hubTab === 'equip' && window.__setRpgGearPreview) window.__setRpgGearPreview(state.equipped.rod);
        else if (hubTab === 'shop' && lastRevealed && window.__setRpgGearPreview) window.__setRpgGearPreview(lastRevealed);
      };
    });
    // Whenever Locker opens normally via btnCafeSkins, refresh the unified hub!
    const origOpen = window.__openGearModal;
    if (origOpen && !origOpen.__wrapped) {
      window.__openGearModal = function() {
        origOpen();
        renderHub();
        if (hubTab !== 'honor' && window.__setRpgGearPreview) {
          window.__setRpgGearPreview(state.equipped.rod);
        }
      };
      window.__openGearModal.__wrapped = true;
    }
  }

  document.addEventListener('DOMContentLoaded', bindAll);
  bindAll();

  function getSkinStatInfo(slotId, sk) {
    if (!sk || sk.cond === '기본 지급') return null;
    const cond = sk.cond || '';
    const isRare = cond.includes('5짜') || cond.includes('골드') || cond.includes('다이아') || cond.includes('챌린저') || (sk.tier || 0) >= 2;
    const lbl = {
      rod:   isRare ? '희귀 추가 · 펌핑 +0.10% · 체력 +0.04%' : '고급 추가 · 펌핑 +0.06%',
      reel:  isRare ? '희귀 추가 · 릴링 +0.10% · 드래그 +0.04%' : '고급 추가 · 릴링 +0.06%',
      float: isRare ? '희귀 추가 · 입질 +0.10% · 본신 +0.04%' : '고급 추가 · 입질 +0.06%',
      ruler: isRare ? '희귀 추가 · CR +1.0% · 4짜 +0.15%' : '고급 추가 · CR +0.5%'
    }[slotId];
    const badge = {
      rod:   isRare ? '희귀 +0.10%' : '고급 +0.06%',
      reel:  isRare ? '희귀 +0.10%' : '고급 +0.06%',
      float: isRare ? '희귀 +0.10%' : '고급 +0.06%',
      ruler: isRare ? '희귀 CR+1%' : '고급 CR+0.5%'
    }[slotId];
    return lbl ? { isRare, short: lbl, badge } : null;
  }

  function getSkinStatText(slotId, sk) {
    const info = getSkinStatInfo(slotId, sk);
    return info ? `[${info.short}]` : '';
  }

  function decorateLockerSkinCards() {
    const cat = window.__SKIN_CATALOG || {};
    const map = [
      ['rodSkinGrid', 'rod', 'data-rskin', cat.rod || []],
      ['reelSkinGrid', 'reel', 'data-rlskin', cat.reel || []],
      ['floatSkinGrid', 'float', 'data-fskin', cat.float || []],
      ['rulerSkinGrid', 'ruler', 'data-skin', cat.ruler || []]
    ];
    map.forEach(([gid, slotId, attr, list]) => {
      const grid = document.getElementById(gid);
      if (!grid) return;
      grid.querySelectorAll('.skin-card').forEach((card) => {
        if (card.querySelector('.skin-stat-pill')) return;
        const sid = card.getAttribute(attr);
        const sk = list.find((x) => x.id === sid);
        const info = getSkinStatInfo(slotId, sk);
        if (info) {
          const sp = document.createElement('span');
          sp.className = 'skin-stat-pill' + (info.isRare ? ' rare' : '');
          sp.textContent = info.badge;
          card.appendChild(sp);
        }
      });
    });
  }

  window.RPG_GEAR = {
    getState: () => state,
    getSkinStatInfo,
    getSkinStatText,
    decorateLockerSkinCards,
    getBonuses,
    appraiseCatch,
    renderMerchant,
    collectAppraisal,
    collectPendingSale,
    openModal: openHub,
    openBox,
    rollItem,
    addCrDebug: (n) => { state.cr += n; save(); renderHub(); }
  };
})();
