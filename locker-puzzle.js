'use strict';

// 공을 뺀 횟수를 먼저 저장하고, 그 기록으로 교실 안 선반과 조작 화면의 공을 함께 배치한다.
function ballShelfPanel() {
  if (run.solved) return;
  collectClue('ballLine');
  world.setBalls(run.picked);
  const orderSlip = run.found.includes('ballOrder')
    ? '<p class="ball-order-slip"><strong>회수표</strong> ' + schoolQuestion.pickup.join(' → ') + '</p>' : '';
  const slots = BALLS.map((_, index) => '<span>' + (index + 1) + '</span>').join('');
  modal('공 선반',
    '<p class="ball-task" id="ballTask" role="status"></p>' + orderSlip +
    '<div class="ball-slots" aria-hidden="true">' + slots + '</div>' +
    '<div class="ball-lane" id="ballCurrent" role="group" aria-label="여섯 자리 공 선반"></div>' +
    '<p class="ball-feedback" id="entryFeedback" role="status"></p>', 'ball-shelf');
  const lane = byId('ballCurrent');
  const status = byId('ballTask');
  const feedback = byId('entryFeedback');
  lane.style.setProperty('--ball-slide-duration', BALL_SLIDE_MS + 'ms');
  const controls = actions();
  let animating = false;
  const chips = BALLS.map((label, index) => {
    const chip = action(lane, label, () => pick(label));
    chip.className = 'shelf-ball';
    chip.dataset.command = label;
    chip.setAttribute('aria-label', label + ' 공 빼기');
    chip.style.setProperty('--ball', BALL_COLORS[index]);
    return chip;
  });
  const replay = action(controls, '움직임 다시 보기', () => animate(run.picked));
  const reset = action(controls, '공 다시 놓기', () => {
    if (animating || countdown.check()) return;
    lane.classList.remove('sliding');
    run.picked = 0;
    run.entry = [];
    world.setBalls(0);
    world.setDigits(run.entry);
    save();
    draw(0);
    showProgress();
  });

  function draw(count) {
    const balls = ballRowAfter(count);
    chips.forEach((chip, index) => {
      const slot = balls.indexOf(BALLS[index]);
      chip.hidden = slot < 0;
      if (slot >= 0) chip.style.left = ((slot + 0.5) * 100 / BALLS.length) + '%';
      chip.disabled = animating || count === schoolQuestion.pickup.length;
    });
  }

  function showProgress() {
    const count = run.picked;
    if (count === 0) status.textContent = puzzle.instructions;
    else {
      const last = schoolQuestion.pickup[count - 1];
      status.textContent = last + (animating ? ' 공을 빼는 중이에요.' : ' 공을 뺐어요.');
    }
    const complete = !animating && count === schoolQuestion.pickup.length;
    feedback.classList.toggle('ball-next-step', complete);
    feedback.textContent = complete ? '문 옆 번호판에 세 자리 비밀번호를 입력하세요.' : '';
    replay.hidden = reset.hidden = count === 0;
    replay.disabled = reset.disabled = animating;
  }

  function animate(count) {
    if (animating || count === 0 || countdown.check()) return;
    animating = true;
    lane.classList.remove('sliding');
    draw(count - 1);
    showProgress();
    world.setBalls(count, true);
    const removed = chips[BALLS.indexOf(schoolQuestion.pickup[count - 1])];
    removed.classList.add('leaving');

    // 먼저 꺼낸 공이 사라지고 나서 남은 공이 빈자리를 채운다.
    setTimeout(() => {
      if (!lane.isConnected) return;
      removed.classList.remove('leaving');
      lane.classList.add('sliding');
      draw(count);
      setTimeout(() => {
        if (!lane.isConnected) return;
        animating = false;
        draw(count);
        showProgress();
      }, BALL_SLIDE_MS);
    }, BALL_REMOVE_MS);
  }

  function pick(label) {
    if (animating || countdown.check() || run.solved) return;
    if (label !== schoolQuestion.pickup[run.picked]) {
      logPlay('wrong');
      feedback.textContent = '회수표에서 다음에 뺄 공을 확인해 보세요.';
      return;
    }
    run.picked++;
    save();
    animate(run.picked);
  }

  draw(run.picked);
  showProgress();
}

function sportsPinPanel() {
  modal(puzzle.title, deviceInstructions() +
    '<div class="pin-device"><output id="pinDisplay" aria-label="입력한 비밀번호"></output>' +
    '<div id="pinKeys" role="group" aria-label="숫자 키패드"></div></div>' +
    '<p class="ball-feedback" id="entryFeedback" role="status"></p>', 'sports-pin');
  const keys = byId('pinKeys');
  const feedback = byId('entryFeedback');

  function draw() {
    byId('pinDisplay').textContent = puzzle.answer.map((_, index) => run.entry[index] ?? '–').join(' ');
    erase.disabled = run.entry.length === 0;
  }

  function press(key) {
    if (opening || run.solved || countdown.check()) return;
    feedback.textContent = '';
    if (key === 'Backspace') run.entry.pop();
    else run.entry.push(key);

    const answer = puzzle.answer;
    const complete = run.entry.length === answer.length;
    const matches = complete && answer.every((digit, index) => digit === run.entry[index]);
    if (complete && !matches) {
      logPlay('wrong');
      run.entry = [];
      feedback.textContent = '비밀번호가 맞지 않아요. 세 자리를 다시 눌러 보세요.';
    }
    draw();
    world.setDigits(run.entry);
    if (matches) solve();
    else save();
  }

  for (const digit of puzzle.keys) {
    const button = action(keys, digit, () => press(digit));
    if (digit === '0') button.className = 'pin-zero';
  }
  const erase = action(keys, '⌫', () => press('Backspace'));
  erase.setAttribute('aria-label', '마지막 숫자 지우기');
  keys.onkeydown = event => {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.key !== 'Backspace' && !puzzle.keys.includes(event.key)) return;
    event.preventDefault();
    if (!event.repeat) press(event.key);
  };
  draw();
  keys.firstElementChild.focus({preventScroll: true});
}
