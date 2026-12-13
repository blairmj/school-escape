'use strict';

// 펼친 책의 위치를 순서대로 저장한다. 서가와 남은 기회 모두 이 기록을 기준으로 표시한다.
function shelfPanel() {
  modal(puzzle.title, deviceInstructions() +
    '<div class="shelf-ticket" id="shelfCount"></div>' +
    '<div class="shelf-row" id="shelfRow" role="group" tabindex="-1" aria-label="왼쪽부터 번호순으로 꽂힌 일곱 권"></div>' +
    '<p class="shelf-feedback" id="shelfFeedback" role="status"></p>', 'shelf');
  const feedback = byId('shelfFeedback');
  const row = byId('shelfRow');
  const buttons = SHELF_BINDINGS.map((color, slot) => {
    const button = action(row, '', () => openBook(slot));
    button.dataset.command = 'book-' + slot;
    button.style.setProperty('--binding', color);
    return button;
  });
  const retry = action(content, '다시 찾기', () => {
    if (countdown.check() || run.solved || opening) return;
    if (!SchoolRecords.sharedKey) run.shelf = makeLibraryShelf();
    run.entry = [];
    world.setDigits(deviceEntry());
    save();
    draw();
    row.focus({preventScroll: true});
  });
  retry.className = 'shelf-retry';

  function openBook(slot) {
    if (opening || run.solved || countdown.check() || !canOpenLibraryBook(run.shelf, run.entry, slot)) return;
    if (!run.found.includes('loanSlip')) {
      feedback.textContent = '서가의 책 사이에 대출 쪽지가 있어요. 쪽지부터 찾아보세요.';
      return;
    }
    const number = run.shelf[slot];
    run.entry.push(slot);
    logPlay('book', (slot + 1) + ':' + number);
    world.setDigits(deviceEntry());
    draw();
    if (number === schoolQuestion.loan) {
      solve(850);
      return;
    }
    if (run.entry.length === SHELF_LIMIT) logPlay('wrong');
    save();
    (retry.hidden ? row : retry).focus({preventScroll: true});
  }

  function draw() {
    const last = run.shelf[run.entry.at(-1)];
    const found = last === schoolQuestion.loan;
    const remaining = SHELF_LIMIT - run.entry.length;
    byId('shelfCount').textContent = '남은 기회 ' + remaining + '회';
    for (const [slot, button] of buttons.entries()) {
      const opened = run.entry.includes(slot);
      button.dataset.state = opened ? 'opened' : 'closed';
      button.textContent = opened ? run.shelf[slot] : '';
      const description = opened ? run.shelf[slot] + '번' : '번호 가림';
      button.setAttribute('aria-label', '왼쪽에서 ' + (slot + 1) + '번째 책, ' + description);
      button.disabled = !canOpenLibraryBook(run.shelf, run.entry, slot);
    }
    retry.hidden = remaining > 0 || found;
    if (found) feedback.textContent = schoolQuestion.loan + '번 책을 찾았어요!';
    else if (last === undefined) feedback.textContent = '';
    else if (remaining === 0) {
      const retryText = SchoolRecords.sharedKey
        ? '다시 찾기를 누르면 같은 서가에서 세 번 더 찾아볼 수 있어요.'
        : '다시 찾기를 누르면 책이 번호순으로 새로 놓여요.';
      feedback.textContent = last + '번이에요. 세 권을 다 펼쳤어요. ' + retryText;
    } else feedback.textContent = last + '번 책을 펼쳤어요.';
  }

  draw();
}
