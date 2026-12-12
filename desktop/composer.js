// Drafts never leave this renderer. A changing activity ranking must not retarget typing.
export function createComposer(bridge, refresh) {
  const $ = id => document.getElementById(id);
  const input = $('chat-input'), picker = $('chat-target');
  const drafts = new Map();
  let selected = null, shown = null, target = null, choicesKey = '';

  function draftFor(id) {
    if (!drafts.has(id)) drafts.set(id, { text: '', title: '', pending: null, result: null });
    return drafts.get(id);
  }
  function resize() {
    input.style.height = 'auto';
    input.style.height = Math.min(96, input.scrollHeight + 2) + 'px';
  }
  function clearResult(draft) {
    clearTimeout(draft.timer);
    draft.result = null;
  }
  function settle(id, draft, result) {
    const sent = draft.pending;
    clearTimeout(sent.timer);
    draft.pending = null;
    if (result.ok && draft.text === sent.text) draft.text = '';
    draft.result = {
      ok: result.ok,
      message: !result.ok ? result.reason || '发送失败' : result.mode === 'steer' ? '已插话，Agent 下一步会看到'
        : sent.running ? '已排队，这一轮结束后发送' : '已发送'
    };
    if (result.ok) draft.timer = setTimeout(() => {
      clearResult(draft);
      if (selected === id && !draft.text && document.activeElement !== input) selected = null;
      refresh();
    }, 4000);
  }
  function render(snapshot) {
    const { activity, prefs, chatResults } = snapshot;
    for (const [id, draft] of drafts) {
      const receipt = draft.pending && chatResults?.[draft.pending.id];
      if (receipt) settle(id, draft, receipt);
      if (!draft.text && !draft.pending && !draft.result && id !== selected) drafts.delete(id);
    }
    const primary = prefs?.details !== false && prefs?.chat !== false && activity.chat;
    $('chat').hidden = !primary;
    if (!primary) {
      shown = target = null;
      input.value = choicesKey = '';
      input.setAttribute('aria-label', '给 Agent 发消息');
      picker.replaceChildren();
      for (const id of ['chat-title','chat-reply','chat-status']) $(id).textContent = '';
      return false;
    }
    const choices = new Map([primary, ...(primary.alternatives || [])].map(c => [c.sessionId, c]));
    // Keep a disappeared draft available to copy or edit, but do not send it to a fallback.
    for (const [id, draft] of drafts) {
      if (!choices.has(id) && (draft.text || draft.pending)) choices.set(id, { sessionId: id, title: draft.title, unavailable: true });
    }
    if (!choices.has(selected)) selected = null;
    const id = selected ?? primary.sessionId, c = choices.get(id);
    target = c.unavailable ? null : c;
    const draft = draftFor(id);
    draft.title = c.title || draft.title;
    const label = row => {
      const duplicate = [...choices.values()].some(c => c.sessionId !== row.sessionId && c.title === row.title);
      if (row.title && !duplicate) return row.title;
      return (row.title || '任务') + ' · ' + row.sessionId.slice(-6);
    };
    // Keep native dropdown rows in place while session priorities change.
    const order = new Set([...Array.from(picker.options, option => option.value), ...choices.keys()]);
    const options = [...order].filter(id => choices.has(id)).map(id => {
      const row = choices.get(id);
      return [id, label(row) + (row.unavailable ? '（已离开）' : '')];
    });
    const key = JSON.stringify(options);
    if (choicesKey !== key) {
      choicesKey = key;
      picker.replaceChildren(...options.map(([value, text]) => new Option(text, value)));
    }
    picker.value = id;
    picker.hidden = choices.size === 1;
    $('chat-title').textContent = picker.hidden ? '发给 ' + label(c) : '发给';
    $('chat-open').hidden = !picker.hidden;
    const box = $('chat-reply'), text = c.running ? '任务进行中，可排队或插话' : c.reply || '';
    box.classList.toggle('live', !!c.running);
    box.hidden = !text;
    if (box.textContent !== text || shown !== id) { box.textContent = text; box.scrollTop = 0; }
    if (shown !== id || input.value !== draft.text) {
      shown = id;
      input.value = draft.text;
      resize();
    }
    input.setAttribute('aria-label', '发给 ' + label(c));
    input.disabled = !!draft.pending;
    $('chat-steer').hidden = !c.running;
    $('chat-send').textContent = c.running ? '排队' : '发送';
    $('chat-send').title = c.running ? '这一轮结束后发送' : '';
    $('chat-send').disabled = $('chat-steer').disabled = !target || !!draft.pending || !draft.text.trim();
    const status = $('chat-status');
    status.className = 'ask-status' + (draft.result ? draft.result.ok ? ' ok' : ' err' : '');
    status.textContent = draft.pending ? '正在发送…' : draft.result?.message ||
      (!target ? '原任务已离开，请复制草稿到 Harness' : id !== activity.sessionId && activity.sessionId ? '接收任务已固定' : '');
    return true;
  }
  function send(mode) {
    if (!target || target.sessionId !== shown || input.closest('[hidden],[inert]') || $('chat-send').disabled) return;
    const sessionId = shown, draft = draftFor(sessionId);
    if (draft.pending || !draft.text.trim() || draft.text !== input.value) return;
    selected = sessionId;
    clearResult(draft);
    const id = crypto.randomUUID();
    const timer = setTimeout(() => {
      if (draft.pending?.id !== id) return;
      settle(sessionId, draft, { ok: false, reason: '未收到回执，请先在 Harness 核对' });
      refresh();
    }, 35000);
    draft.pending = { id, text: draft.text, running: !!target.running, timer };
    bridge.chat(id, sessionId, draft.text.trim(), mode);
    refresh();
  }
  picker.addEventListener('change', () => { selected = picker.value; refresh(); });
  input.addEventListener('focus', () => { selected = shown; });
  input.addEventListener('input', () => {
    if (!shown) return;
    selected = shown;
    const draft = draftFor(shown);
    clearResult(draft);
    draft.text = input.value;
    resize();
    refresh();
  });
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
      e.preventDefault();
      send('queue');
    }
  });
  $('chat').addEventListener('submit', e => { e.preventDefault(); send('queue'); });
  $('chat-steer').addEventListener('click', () => send('steer'));
  $('chat-open').addEventListener('click', () => bridge.open());
  return { render, get sessionId() { return shown; } };
}
