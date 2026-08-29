(function () {
  'use strict';

  var PROGRESS_KEY = 'ef_recycle_progress_v1';
  var app = document.getElementById('app');
  var runner = null; // active runner state
  var matchState = null; // active match-board state

  // ---------- helpers ----------

  function normalize(s) {
    return String(s || '')
      .toLowerCase()
      .trim()
      .replace(/['’]/g, "'")
      .replace(/\s+/g, ' ')
      .replace(/[.,!?]/g, '');
  }

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function getProgress() {
    try {
      return JSON.parse(localStorage.getItem(PROGRESS_KEY)) || {};
    } catch (e) {
      return {};
    }
  }

  function saveProgress(exerciseId, scorePercent, total) {
    var p = getProgress();
    var prev = p[exerciseId];
    p[exerciseId] = {
      best: prev ? Math.max(prev.best, scorePercent) : scorePercent,
      last: scorePercent,
      total: total,
    };
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(p));
  }

  function findUnit(unitId) {
    return window.DATA.units.filter(function (u) { return u.id === unitId; })[0];
  }
  function findExercise(unitId, exId) {
    var u = findUnit(unitId);
    if (!u) return null;
    return u.exercises.filter(function (e) { return e.id === exId; })[0];
  }

  function el(html) {
    var t = document.createElement('template');
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  }

  function scoreLabel(pct) {
    if (pct >= 90) return 'Отлично! 🎉';
    if (pct >= 70) return 'Хорошо!';
    if (pct >= 50) return 'Неплохо, но есть что повторить';
    return 'Стоит повторить материал ещё раз';
  }

  // ---------- router ----------

  window.addEventListener('hashchange', render);
  window.addEventListener('DOMContentLoaded', render);

  function render() {
    var hash = location.hash.replace(/^#\/?/, '');
    var parts = hash.split('/').filter(Boolean);
    runner = null;
    matchState = null;

    if (parts.length === 0) {
      renderHome();
    } else if (parts[0] === 'unit' && parts[1]) {
      renderUnitView(parts[1]);
    } else if (parts[0] === 'exercise' && parts[1] && parts[2]) {
      renderExerciseStart(parts[1], parts[2]);
    } else if (parts[0] === 'mix') {
      renderMixStart();
    } else {
      renderHome();
    }
    window.scrollTo(0, 0);
  }

  // ---------- home ----------

  function renderHome() {
    var progress = getProgress();
    var totalEx = 0, doneEx = 0, scoreSum = 0, scoreCount = 0;
    window.DATA.units.forEach(function (u) {
      u.exercises.forEach(function (e) {
        totalEx++;
        var p = progress[e.id];
        if (p) { doneEx++; scoreSum += p.best; scoreCount++; }
      });
    });
    var avg = scoreCount ? Math.round(scoreSum / scoreCount) : null;

    var unitsHtml = window.DATA.units.map(function (u) {
      var exCount = u.exercises.length;
      var itemCount = u.exercises.reduce(function (sum, e) {
        return sum + (e.type === 'match' ? e.pairs.length : e.items.length);
      }, 0);
      var unitDone = u.exercises.filter(function (e) { return progress[e.id]; }).length;
      return (
        '<a class="unit-card" href="#/unit/' + u.id + '" style="--accent:' + u.accent + '">' +
          '<span class="unit-tag">' + u.shortLabel + '</span>' +
          '<h3>' + u.subtitle + '</h3>' +
          '<p>' + u.description + '</p>' +
          '<div class="unit-meta">' +
            '<span>' + exCount + ' заданий · ' + itemCount + ' вопросов</span>' +
            '<span class="unit-progress">' + unitDone + '/' + exCount + ' пройдено</span>' +
          '</div>' +
        '</a>'
      );
    }).join('');

    app.innerHTML =
      '<section class="hero">' +
        '<h1>Повторяем English File</h1>' +
        '<p class="hero-lead">Интерактивные задания по трём разделам учебника: автоматическая проверка ответов, сопоставление пар и перемешанный режим повторения всего материала сразу.</p>' +
        '<div class="stat-strip">' +
          '<div class="stat"><strong>' + totalEx + '</strong><span>заданий</span></div>' +
          '<div class="stat"><strong>' + doneEx + '</strong><span>пройдено</span></div>' +
          '<div class="stat"><strong>' + (avg === null ? '—' : avg + '%') + '</strong><span>средний результат</span></div>' +
        '</div>' +
        '<a class="mix-btn" href="#/mix">🔀 Смешанное повторение всех тем</a>' +
      '</section>' +
      '<section class="units-grid">' + unitsHtml + '</section>' +
      '<section class="how">' +
        '<h2>Как это работает</h2>' +
        '<ul>' +
          '<li><strong>Проверка сразу</strong> — ответ оценивается в ту же секунду, без отправки и ожидания.</li>' +
          '<li><strong>Разные форматы</strong> — заполнение пропуска, выбор варианта, верно/неверно и сопоставление пар.</li>' +
          '<li><strong>Каждый раз по-новому</strong> — вопросы и варианты перемешиваются при каждом запуске.</li>' +
          '<li><strong>Смешанное повторение</strong> — вопросы из всех трёх разделов сразу, для интервального повторения.</li>' +
          '<li><strong>Прогресс сохраняется</strong> — лучший результат хранится в этом браузере (localStorage), без регистрации.</li>' +
        '</ul>' +
      '</section>';
  }

  // ---------- unit view ----------

  function renderUnitView(unitId) {
    var u = findUnit(unitId);
    if (!u) { renderHome(); return; }
    var progress = getProgress();

    var cards = u.exercises.map(function (e) {
      var count = e.type === 'match' ? e.pairs.length : e.items.length;
      var p = progress[e.id];
      var scoreHtml = p
        ? '<span class="ex-score">Лучший результат: ' + p.best + '%</span>'
        : '<span class="ex-score muted">Ещё не пройдено</span>';
      return (
        '<a class="ex-card" href="#/exercise/' + u.id + '/' + e.id + '">' +
          '<span class="ex-badge">' + e.badge + '</span>' +
          '<h3>' + e.title + '</h3>' +
          '<p>' + e.instructions + '</p>' +
          '<div class="ex-meta"><span>' + count + ' вопрос(ов)</span>' + scoreHtml + '</div>' +
        '</a>'
      );
    }).join('');

    app.innerHTML =
      '<a class="back-link" href="#/">← Все разделы</a>' +
      '<section class="unit-header" style="--accent:' + u.accent + '">' +
        '<span class="unit-tag">' + u.shortLabel + '</span>' +
        '<h1>' + u.subtitle + '</h1>' +
        '<p>' + u.description + '</p>' +
      '</section>' +
      '<section class="ex-grid">' + cards + '</section>';
  }

  // ---------- exercise runner (mcq / fill / truefalse) ----------

  function buildRunnerItems(exercise) {
    return shuffle(exercise.items).map(function (it) {
      var copy = Object.assign({}, it);
      copy.type = it.type || exercise.type;
      if (copy.type === 'mcq') {
        var opts = copy.options.map(function (text, i) { return { text: text, correct: i === copy.answer }; });
        copy.shuffledOptions = shuffle(opts);
      }
      return copy;
    });
  }

  function renderExerciseStart(unitId, exId) {
    var u = findUnit(unitId);
    var e = findExercise(unitId, exId);
    if (!u || !e || e.type === 'match') {
      if (u && e && e.type === 'match') { renderMatchExercise(unitId, exId); return; }
      renderHome();
      return;
    }
    runner = {
      unitId: unitId,
      exId: exId,
      title: e.title,
      backHref: '#/unit/' + unitId,
      items: buildRunnerItems(e),
      index: 0,
      score: 0,
      answered: false,
    };
    renderRunnerQuestion();
  }

  function renderMixStart() {
    var pool = [];
    window.DATA.units.forEach(function (u) {
      u.exercises.forEach(function (e) {
        if (e.type === 'match') return;
        e.items.forEach(function (it) {
          var copy = Object.assign({}, it);
          copy.type = e.type;
          copy.tag = u.shortLabel;
          pool.push(copy);
        });
      });
    });
    var sample = shuffle(pool).slice(0, Math.min(25, pool.length)).map(function (it) {
      var copy = Object.assign({}, it);
      if (copy.type === 'mcq') {
        var opts = copy.options.map(function (text, i) { return { text: text, correct: i === copy.answer }; });
        copy.shuffledOptions = shuffle(opts);
      }
      return copy;
    });
    runner = {
      unitId: null,
      exId: null,
      title: 'Смешанное повторение',
      backHref: '#/',
      items: sample,
      index: 0,
      score: 0,
      answered: false,
      isMix: true,
    };
    renderRunnerQuestion();
  }

  function progressBar(index, total) {
    var pct = Math.round((index / total) * 100);
    return '<div class="progress-bar"><div class="progress-fill" style="width:' + pct + '%"></div></div>';
  }

  function renderRunnerQuestion() {
    var r = runner;
    if (r.index >= r.items.length) { renderRunnerResults(); return; }
    var item = r.items[r.index];
    var tagHtml = item.tag ? '<span class="q-tag">' + item.tag + '</span>' : '';
    var body = '';

    if (item.type === 'mcq') {
      body =
        '<p class="q-text">' + item.q + '</p>' +
        '<div class="options">' +
          item.shuffledOptions.map(function (o, i) {
            return '<button class="opt-btn" data-i="' + i + '">' + o.text + '</button>';
          }).join('') +
        '</div>';
    } else if (item.type === 'fill') {
      var parts = item.prompt.split('___');
      body =
        '<p class="q-text">' + parts[0] + '<input type="text" id="fill-input" autocomplete="off" autocapitalize="off" spellcheck="false" />' + (parts[1] || '') + '</p>' +
        '<button class="check-btn" id="check-fill">Проверить</button>';
    } else if (item.type === 'truefalse') {
      body =
        '<p class="q-text">' + item.statement + '</p>' +
        '<div class="options tf-options">' +
          '<button class="opt-btn" data-v="true">Верно</button>' +
          '<button class="opt-btn" data-v="false">Неверно</button>' +
        '</div>';
    }

    app.innerHTML =
      '<a class="back-link" href="' + r.backHref + '">← Назад</a>' +
      '<section class="runner">' +
        '<div class="runner-head"><h2>' + r.title + '</h2><span>' + (r.index + 1) + ' / ' + r.items.length + '</span></div>' +
        progressBar(r.index, r.items.length) +
        '<div class="question-card">' + tagHtml + body + '<div class="feedback" id="feedback"></div></div>' +
      '</section>';

    r.answered = false;

    if (item.type === 'mcq' || item.type === 'truefalse') {
      var buttons = app.querySelectorAll('.opt-btn');
      buttons.forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (r.answered) return;
          r.answered = true;
          var isCorrect;
          if (item.type === 'mcq') {
            var i = Number(btn.dataset.i);
            isCorrect = item.shuffledOptions[i].correct;
          } else {
            isCorrect = (btn.dataset.v === 'true') === item.answer;
          }
          buttons.forEach(function (b) { b.disabled = true; });
          btn.classList.add(isCorrect ? 'correct' : 'incorrect');
          if (!isCorrect) {
            buttons.forEach(function (b) {
              var isRightOne = item.type === 'mcq'
                ? item.shuffledOptions[Number(b.dataset.i)].correct
                : (b.dataset.v === 'true') === item.answer;
              if (isRightOne) b.classList.add('correct');
            });
          }
          if (isCorrect) r.score++;
          showFeedback(isCorrect, item);
        });
      });
    } else if (item.type === 'fill') {
      var input = document.getElementById('fill-input');
      var checkBtn = document.getElementById('check-fill');
      function doCheck() {
        if (r.answered) return;
        r.answered = true;
        var val = normalize(input.value);
        var isCorrect = item.answers.some(function (a) { return normalize(a) === val; });
        input.disabled = true;
        input.classList.add(isCorrect ? 'correct' : 'incorrect');
        checkBtn.disabled = true;
        if (isCorrect) r.score++;
        showFeedback(isCorrect, item);
      }
      checkBtn.addEventListener('click', doCheck);
      input.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') doCheck(); });
      input.focus();
    }
  }

  function showFeedback(isCorrect, item) {
    var fb = document.getElementById('feedback');
    var msg = isCorrect ? '✅ Верно!' : '❌ Неверно.';
    if (!isCorrect) {
      if (item.type === 'fill') msg += ' Правильный ответ: ' + item.answers[0];
      else if (item.type === 'truefalse' && item.correction) msg += ' ' + item.correction;
      else if (item.type === 'truefalse') msg += ' Правильный ответ: ' + (item.answer ? 'Верно' : 'Неверно');
    }
    fb.textContent = msg;
    fb.className = 'feedback show ' + (isCorrect ? 'ok' : 'bad');
    var nextBtn = el('<button class="next-btn">Далее →</button>');
    fb.appendChild(document.createElement('br'));
    fb.appendChild(nextBtn);
    nextBtn.addEventListener('click', function () {
      runner.index++;
      renderRunnerQuestion();
    });
  }

  function renderRunnerResults() {
    var r = runner;
    var pct = Math.round((r.score / r.items.length) * 100);
    if (!r.isMix) saveProgress(r.exId, pct, r.items.length);

    var backHtml = r.isMix
      ? '<a class="btn-primary" href="#/">На главную</a>'
      : '<a class="btn-primary" href="#/unit/' + r.unitId + '">К разделу</a>';

    app.innerHTML =
      '<section class="results">' +
        '<h2>' + scoreLabel(pct) + '</h2>' +
        '<p class="results-score">' + r.score + ' из ' + r.items.length + ' (' + pct + '%)</p>' +
        '<div class="results-actions">' +
          '<button class="btn-secondary" id="retry-btn">Пройти ещё раз</button>' +
          backHtml +
        '</div>' +
      '</section>';

    document.getElementById('retry-btn').addEventListener('click', function () {
      if (r.isMix) renderMixStart();
      else renderExerciseStart(r.unitId, r.exId);
    });
  }

  // ---------- match exercise ----------

  function renderMatchExercise(unitId, exId) {
    var u = findUnit(unitId);
    var e = findExercise(unitId, exId);
    if (!u || !e) { renderHome(); return; }

    var left = e.pairs.map(function (p, i) { return { text: p.left, pairId: i, matched: false }; });
    var right = shuffle(e.pairs.map(function (p, i) { return { text: p.right, pairId: i, matched: false }; }));

    matchState = {
      unitId: unitId, exId: exId, title: e.title,
      left: left, right: right,
      selectedLeft: null,
      matchedCount: 0,
      mistakes: 0,
      total: e.pairs.length,
    };

    drawMatchBoard();
  }

  function drawMatchBoard() {
    var s = matchState;
    var leftHtml = s.left.map(function (item, i) {
      var cls = item.matched ? 'match-btn matched' : (s.selectedLeft === i ? 'match-btn selected' : 'match-btn');
      return '<button class="' + cls + '" data-side="left" data-i="' + i + '" ' + (item.matched ? 'disabled' : '') + '>' + item.text + '</button>';
    }).join('');
    var rightHtml = s.right.map(function (item, i) {
      var cls = item.matched ? 'match-btn matched' : 'match-btn';
      return '<button class="' + cls + '" data-side="right" data-i="' + i + '" ' + (item.matched ? 'disabled' : '') + '>' + item.text + '</button>';
    }).join('');

    app.innerHTML =
      '<a class="back-link" href="#/unit/' + s.unitId + '">← Назад</a>' +
      '<section class="runner">' +
        '<div class="runner-head"><h2>' + s.title + '</h2><span>' + s.matchedCount + ' / ' + s.total + '</span></div>' +
        progressBar(s.matchedCount, s.total) +
        '<p class="match-hint">Нажми на пункт слева, затем на подходящий пункт справа.</p>' +
        '<div class="match-board">' +
          '<div class="match-col" id="match-left">' + leftHtml + '</div>' +
          '<div class="match-col" id="match-right">' + rightHtml + '</div>' +
        '</div>' +
        '<div class="feedback" id="match-feedback"></div>' +
      '</section>';

    app.querySelectorAll('.match-btn').forEach(function (btn) {
      btn.addEventListener('click', function () { onMatchClick(btn); });
    });
  }

  function onMatchClick(btn) {
    var s = matchState;
    var side = btn.dataset.side;
    var i = Number(btn.dataset.i);

    if (side === 'left') {
      s.selectedLeft = (s.selectedLeft === i) ? null : i;
      drawMatchBoard();
      return;
    }

    if (side === 'right') {
      if (s.selectedLeft === null) return;
      var leftItem = s.left[s.selectedLeft];
      var rightItem = s.right[i];
      if (leftItem.pairId === rightItem.pairId) {
        leftItem.matched = true;
        rightItem.matched = true;
        s.matchedCount++;
        s.selectedLeft = null;
        drawMatchBoard();
        if (s.matchedCount >= s.total) finishMatch();
      } else {
        s.mistakes++;
        s.selectedLeft = null;
        drawMatchBoard();
        var fb = document.getElementById('match-feedback');
        fb.textContent = '❌ Не совпадает, попробуй другую пару.';
        fb.className = 'feedback show bad';
      }
    }
  }

  function finishMatch() {
    var s = matchState;
    var pct = Math.max(0, Math.round((s.total / (s.total + s.mistakes)) * 100));
    saveProgress(s.exId, pct, s.total);
    app.innerHTML =
      '<section class="results">' +
        '<h2>' + scoreLabel(pct) + '</h2>' +
        '<p class="results-score">Все пары собраны! Ошибок: ' + s.mistakes + ' (' + pct + '%)</p>' +
        '<div class="results-actions">' +
          '<button class="btn-secondary" id="retry-btn">Пройти ещё раз</button>' +
          '<a class="btn-primary" href="#/unit/' + s.unitId + '">К разделу</a>' +
        '</div>' +
      '</section>';
    document.getElementById('retry-btn').addEventListener('click', function () {
      renderMatchExercise(s.unitId, s.exId);
    });
  }
})();
