/* ON THE LINE · js/14-tutorial.js — 원본 메인 스크립트 9818~10040줄. 파일 번호 순서대로 로드됨(순서 변경 금지). */
'use strict';
  /* ================= v66: 첫 플레이 튜토리얼 ================= */
  const TUT_KEY = 'yeosu_tutorial_v66';
  const tut = {
    active: false, introShown: false, prev: 'IDLE', note: '', noteUntil: 0,
    sub: 'steer', subSince: 0, steerAcc: 0, reelAcc: 0, dragWarnUntil: 0, lastDragWarn: 0,
    key: '', pendingDone: false, lastTs: 0
  };
  let tutDone = false;
  try { tutDone = localStorage.getItem(TUT_KEY) === 'done'; } catch (e) {}
  function tutorialAssist() { return tut.active; }

  const tutEl = {
    coach: $id('tutCoach'), step: $id('tutStep'), title: $id('tutTitle'), body: $id('tutBody'),
    tip: $id('tutTip'), demo: $id('tutDemo'), skip: $id('tutSkip'),
    intro: $id('tutIntro'), introMode: $id('tutIntroMode'), introStart: $id('tutIntroStart'), introSkip: $id('tutIntroSkip'),
    done: $id('tutDone'), doneBtn: $id('tutDoneBtn')
  };
  const TUT_DEMOS = {
    'swipe-up':   '<i class="d-finger up"></i>',
    'swipe-down': '<i class="d-finger down"></i>',
    'side':       '<i class="d-finger side"></i>',
    'hold':       '<i class="d-finger hold"></i>',
    'tap':        '<i class="d-finger tap"></i>',
    'wait':       '<div class="d-dots"><i></i><i></i><i></i></div>',
    'tilt':       '<div class="d-phone tilt"></div>',
    'swing':      '<div class="d-phone swing"></div>',
    'back':       '<div class="d-phone back"></div>'
  };

  function tutSaveDone() { try { localStorage.setItem(TUT_KEY, 'done'); } catch (e) {} tutDone = true; }
  function tutModeText() {
    return isGyroActive()
      ? '📱 자이로 모드예요. 폰을 직접 휘두르고 기울여서 해요. (좌상단 버튼으로 터치 모드 전환)'
      : '👆 터치 모드예요. 화면을 쓸어서 해요. (자이로가 되는 폰이면 좌상단 버튼으로 전환)';
  }
  function tutShowIntro() {
    if (tut.introShown || tut.active) return;
    tut.introShown = true;
    tutEl.introMode.textContent = tutModeText();
    tutEl.intro.classList.add('show');
  }
  function tutStart() {
    tutEl.intro.classList.remove('show');
    tut.active = true;
    tut.key = '';
    tut.prev = game.state;
    tut.note = '';
    tut.sub = 'steer';
    tut.pendingDone = false;
    if (typeof ensureAudio === 'function') ensureAudio();
  }
  function tutEnd(markDone) {
    tut.active = false;
    tutEl.coach.classList.remove('show', 'urgent', 'danger');
    tensionGaugeBox.classList.remove('tut-pulse');
    if (markDone) tutSaveDone();
  }

  function tutView(now) {
    const g = isGyroActive();
    const m = g ? 'g' : 't';
    const s = game.state;
    if (s === 'FIGHTING' && game.landingReady) {
      return { key: 'land', step: '5/5 랜딩', title: '🥅 뜰채로 건지기', body: '다 끌어왔어요! 화면의 LAND 버튼을 눌러 건져 올리세요.', demo: 'tap', tip: '' };
    }
    if (s === 'FIGHTING' && now < tut.dragWarnUntil) {
      return { key: 'drag', step: '4/5 파이팅', title: '⚠ 줄이 팽팽해요!', body: '왼쪽 DRAG 게이지가 노랑·빨강이에요. 감기를 잠깐 멈추고 버티세요.', demo: 'hold', tip: '빨강이 오래 이어지면 목줄이 터져요 (연습 중엔 안 터져요).', danger: true };
    }
    switch (s) {
      case 'IDLE': case 'SNAPPED': case 'ESCAPED': case 'WHIFF': {
        const note = now < tut.noteUntil ? tut.note : '';
        return {
          key: 'cast' + m + note, step: '1/5 던지기', title: '🎣 캐스팅',
          body: g ? '화면을 손가락으로 누른 채, 폰을 앞으로 휙 휘두르세요.' : '화면을 아래에서 위로 휙 쓸어 올리세요. 길고 빠르게 쓸수록 멀리 날아가요.',
          demo: g ? 'swing' : 'swipe-up',
          tip: note || '25m 이상 던지면 큰 물고기가 잘 물어요.'
        };
      }
      case 'CASTING':
        return { key: 'casting', step: '1/5 던지기', title: '🌊 찌가 날아가는 중', body: '착수할 때까지 잠깐만 기다려요.', demo: 'wait', tip: '' };
      case 'WAITING':
        return {
          key: 'wait' + (tut.note && now < tut.noteUntil ? tut.note : ''), step: '2/5 기다리기', title: '⏳ 입질 기다리기',
          body: '찌가 살짝 잠기는 건 \'예신\'이에요. 아직 당기지 마세요! 화면에 큰 \'Hit\' 글자가 뜨면 그때가 챔질 타이밍이에요.',
          demo: 'wait', tip: (tut.note && now < tut.noteUntil) ? tut.note : '진동과 소리도 같이 울려요.'
        };
      case 'BITE_READY':
        return {
          key: 'hook' + m, step: '3/5 챔질', title: '🔥 지금이에요!',
          body: g ? '폰을 뒤로 확 젖혀 대를 세우세요!' : '화면을 아래로 휙 당기세요!',
          demo: g ? 'back' : 'swipe-down', tip: '', urgent: true
        };
      case 'FIGHTING': {
        if (tut.sub === 'steer') {
          return {
            key: 'steer' + m, step: '4/5 파이팅', title: '🧭 반대로 버티기',
            body: g ? '물고기가 달려가는 쪽의 반대로 폰을 기울이세요. 위쪽 나침반이 물고기 위치예요.'
                    : '물고기가 달리는 쪽의 반대로 손가락을 옆으로 끌어 버티세요. 위쪽 나침반이 물고기 위치예요.',
            demo: g ? 'tilt' : 'side', tip: '위쪽 거리 숫자가 파랗게 빛나면 잘 버티는 중이에요.'
          };
        }
        if (tut.sub === 'reel') {
          return {
            key: 'reel' + m, step: '4/5 파이팅', title: '🌀 릴 감기',
            body: '화면을 누른 채 손가락을 위로 쓸어 올리면 릴이 감겨요. 더 길게 올릴수록 빨라요.',
            demo: 'swipe-up', tip: g ? '감으면서도 폰 기울이기로 계속 버텨요.' : '위로 끌면 감기, 옆으로 끌면 버티기, 아래로 끌면 대 들기예요.'
          };
        }
        if (tut.sub === 'pump') {
          return {
            key: 'pump' + m, step: '4/5 파이팅', title: '💪 펌핑 (한 단계 위)',
            body: g ? '폰을 위로 들어 대를 세웠다가, 숙이면서 감으면 훨씬 빨리 끌려와요.'
                    : '아래로 끌어 대를 들었다가, 위로 끌면서 감으면 훨씬 빨리 끌려와요.',
            demo: g ? 'back' : 'swipe-down', tip: '물고기가 힘쓸 땐 버티고, 힘이 빠졌을 때 감아요.'
          };
        }
        return {
          key: 'free' + m, step: '4/5 파이팅', title: '👍 잘하고 있어요',
          body: '위쪽 거리(m)가 줄어드는지 보면서 버티고 감기를 반복하세요. 거의 다 오면 LAND 버튼이 나와요.',
          demo: 'wait', tip: '75m를 넘어가면 물고기를 놓쳐요.'
        };
      }
      case 'SCOOPING':
        return { key: 'scoop', step: '5/5 랜딩', title: '🥅 건지는 중', body: '뜰채로 감성돔을 떠 올리고 있어요!', demo: 'wait', tip: '' };
      default:
        return null;
    }
  }

  function tutRender(v) {
    if (!v) { tutEl.coach.classList.remove('show'); return; }
    const key = v.key + (v.danger ? 'D' : '') + (v.urgent ? 'U' : '');
    if (key !== tut.key) {
      tut.key = key;
      tutEl.step.textContent = v.step;
      tutEl.title.textContent = v.title;
      tutEl.body.textContent = v.body;
      tutEl.tip.textContent = v.tip || '';
      tutEl.tip.style.display = v.tip ? 'block' : 'none';
      tutEl.demo.innerHTML = TUT_DEMOS[v.demo] || '';
      tutEl.coach.classList.toggle('urgent', !!v.urgent);
      tutEl.coach.classList.toggle('danger', !!v.danger);
    }
    tutEl.coach.classList.add('show');
  }

  function tutorialTick(now) {
    // 첫 실행: 센서 보정이 끝나면 소개 카드 표시
    if (!tutDone && !tut.active && !tut.introShown && titleDismissed && !calib.running && now > (tut.lastTs || 0)) {
      if (!tut.waitSince) tut.waitSince = now;
      if (now - tut.waitSince > 1400 && game.state === 'IDLE' &&
          !menuModal.classList.contains('show') && !resultModal.classList.contains('show')) tutShowIntro();
    }
    if (!tut.active) return;

    const s = game.state;
    // 상태 전환 감지 → 안내 노트
    if (s !== tut.prev) {
      const p = tut.prev;
      if (s === 'WHIFF') { tut.note = '너무 일찍 당겼어요! \'Hit\' 글자가 뜰 때까지 참아요.'; tut.noteUntil = now + 9000; }
      else if (s === 'SNAPPED') { tut.note = '줄이 터졌어요. DRAG 게이지가 노랑·빨강일 땐 감지 말고 버티세요.'; tut.noteUntil = now + 10000; }
      else if (s === 'ESCAPED') { tut.note = '물고기가 멀리 도망갔어요. 달릴 땐 버티고, 멈추면 감아요.'; tut.noteUntil = now + 10000; }
      else if (s === 'WAITING' && p === 'BITE_READY') { tut.note = '타이밍을 놓쳤어요. 괜찮아요, 다음 \'Hit\'를 기다려요!'; tut.noteUntil = now + 8000; }
      if (s === 'FIGHTING') { tut.sub = 'steer'; tut.subSince = now; tut.steerAcc = 0; tut.reelAcc = 0; tut.dragWarnUntil = 0; tut.lastDragWarn = 0; }
      if (s === 'WAITING' && p !== 'BITE_READY') tut.noteUntil = 0;
      tut.prev = s;
    }

    const dt = tut.lastFrame ? Math.min(0.1, (now - tut.lastFrame) / 1000) : 0.016;
    tut.lastFrame = now;

    if (s === 'FIGHTING') {
      // 연습 보조: 줄 터짐 방지, 너무 멀리 가면 살짝 끌어옴
      game.dangerTime = Math.min(game.dangerTime || 0, TUNING.fight.dangerSeconds * 0.8);
      if (game.distance > 55) game.distance -= 3 * dt;

      const steerIn = isGyroActive() ? gyro.norm : pointer.touchSteer;
      if (Math.abs(steerIn) > 0.45) tut.steerAcc += dt;
      if (game.reelPower > 0.45) tut.reelAcc += dt;
      const el = (now - tut.subSince) / 1000;
      if (tut.sub === 'steer' && (tut.steerAcc >= 1.0 || el > 8)) { tut.sub = 'reel'; tut.subSince = now; }
      else if (tut.sub === 'reel' && (tut.reelAcc >= 1.6 || el > 10)) { tut.sub = 'pump'; tut.subSince = now; }
      else if (tut.sub === 'pump' && el > 9) { tut.sub = 'free'; tut.subSince = now; }

      // 장력이 높으면 DRAG 경고 카드로 끼어들기
      if (game.tension >= 78 && now - tut.lastDragWarn > 9000 && !game.landingReady) {
        tut.lastDragWarn = now;
        tut.dragWarnUntil = now + 3800;
      }
      tensionGaugeBox.classList.toggle('tut-pulse', now < tut.dragWarnUntil);
    } else {
      tensionGaugeBox.classList.remove('tut-pulse');
    }

    // 결과 화면 → 완료
    if (resultModal.classList.contains('show') && s !== 'FIGHTING') {
      tutEl.coach.classList.remove('show');
      if (!tut.pendingDone) { tut.pendingDone = true; tutSaveDone(); }
      return;
    }
    if (menuModal.classList.contains('show')) { tutEl.coach.classList.remove('show'); return; }
    tutRender(tutView(now));
  }

  tutEl.introStart.addEventListener('click', tutStart);
  tutEl.introSkip.addEventListener('click', () => { tutEl.intro.classList.remove('show'); tutSaveDone(); });
  tutEl.skip.addEventListener('click', () => { tutEnd(true); showToast('튜토리얼을 건너뛰었어요 (☰ 메뉴에서 다시 볼 수 있어요)'); });
  tutEl.doneBtn.addEventListener('click', () => tutEl.done.classList.remove('show'));
  btnRetry.addEventListener('click', () => {
    if (tut.pendingDone && tut.active) {
      tutEnd(true);
      tut.pendingDone = false;
      setTimeout(() => tutEl.done.classList.add('show'), 250);
    }
  });
  $id('btnTutorial').addEventListener('click', () => {
    menuModal.classList.remove('show');
    if (game.state === 'FIGHTING' || game.state === 'SCOOPING') { showToast('파이팅이 끝난 뒤에 다시 시작해 주세요'); return; }
    tut.introShown = true;
    tutEl.introMode.textContent = tutModeText();
    tutEl.intro.classList.add('show');
  });

