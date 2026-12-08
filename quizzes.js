/**
 * quizzes.js
 * Renders the 5-question Pretest and 5-question Posttest with scoring and
 * per-question explanations, and handles the Feedback form submission.
 */
(function (global) {
  'use strict';

  var PRETEST_QUESTIONS = [
    {
      q: '1. What distinguishes an optically anisotropic medium from an isotropic medium?',
      options: [
        'Its refractive index depends on the polarization and propagation direction of light.',
        'It absorbs all wavelengths except green light.',
        'Light always travels faster inside it than in vacuum.',
        'It only reflects light and never transmits it.'
      ],
      answer: 0,
      explanation: 'In anisotropic crystals, the dielectric permittivity is a tensor, so refractive index depends on electric field orientation and wave propagation direction.'
    },
    {
      q: '2. For an electromagnetic plane wave propagating along +z in free space, which polarization occurs when Ax = Ay and initial phase difference is 0 degrees?',
      options: [
        'Circular polarization',
        'Linear polarization at 45 degrees',
        'Elliptical polarization',
        'Unpolarized light'
      ],
      answer: 1,
      explanation: 'When delta = 0 degrees, Ex and Ey oscillate in phase with equal amplitudes, tracing a line at +45 degrees.'
    },
    {
      q: '3. What is the optic axis of a uniaxial birefringent crystal?',
      options: [
        'The axis along which absorption is maximum.',
        'The direction along which ordinary and extraordinary rays share the same phase velocity.',
        'The geometric center line of any lens.',
        'The direction perpendicular to the crystal surface only.'
      ],
      answer: 1,
      explanation: 'Along the optic axis, there is no birefringence (n_o = n_e), so all polarizations experience the same refractive index.'
    },
    {
      q: '4. Which set of conditions produces circular polarization?',
      options: [
        'Ax != Ay and delta = 0 degrees',
        'Ax = 0 and delta = 90 degrees',
        'Ax = Ay and delta = +/- 90 degrees',
        'Ax = Ay and delta = 180 degrees'
      ],
      answer: 2,
      explanation: 'Circular polarization requires equal orthogonal amplitudes (Ax = Ay) and a quadrature phase difference (delta = +/- 90 degrees).'
    },
    {
      q: '5. According to the IEEE convention, when is a wave classified as right-handed?',
      options: [
        'When sin(delta) > 0',
        'When sin(delta) < 0',
        'When cos(delta) = 1',
        'When Ax > Ay and delta = 0'
      ],
      answer: 0,
      explanation: 'Under the IEEE polarization convention used in this lab, sin(delta) > 0 corresponds to right-handed polarization.'
    }
  ];

  var POSTTEST_QUESTIONS = [
    {
      q: '1. A 45-degree linearly polarized wave (Ax = Ay, delta0 = 0) passes through a quarter-wave plate aligned along the x and y axes. What is the output state?',
      options: [
        'Linear polarization at -45 degrees',
        'Circular polarization',
        'Linear polarization along the x-axis',
        'Unchanged 45-degree linear polarization'
      ],
      answer: 1,
      explanation: 'A quarter-wave plate introduces a +/- 90 degree phase shift, turning equal-amplitude linear components at 45 degrees into circular polarization.'
    },
    {
      q: '2. If a 45-degree linearly polarized wave enters a half-wave plate whose fast/slow axes are x and y, what is the polarization orientation of the emerging wave?',
      options: [
        '0 degrees (horizontal)',
        '+45 degrees (unchanged)',
        '-45 degrees',
        'Circularly polarized'
      ],
      answer: 2,
      explanation: 'A half-wave plate shifts delta by 180 degrees, flipping Ey relative to Ex so +45 degree linear polarization rotates to -45 degrees.'
    },
    {
      q: '3. Inside an anisotropic crystal of length L with indices nx and ny, what is the accumulated phase retardation delta(L) - delta0?',
      options: [
        '2*pi*(ny - nx)*L / lambda',
        '2*pi*(nx + ny)*L / lambda',
        '(ny - nx) * lambda / L',
        'pi * nx * ny / L'
      ],
      answer: 0,
      explanation: 'Because kx = 2*pi*nx/lambda and ky = 2*pi*ny/lambda, the phase difference grows linearly as (ky - kx)*L = 2*pi*(ny - nx)*L / lambda.'
    },
    {
      q: '4. Which Stokes parameter directly measures the circularity and handedness of the polarization state?',
      options: [
        'S0 = Ax^2 + Ay^2',
        'S1 = Ax^2 - Ay^2',
        'S2 = 2 Ax Ay cos(delta)',
        'S3 = 2 Ax Ay sin(delta)'
      ],
      answer: 3,
      explanation: 'S3 = 2 Ax Ay sin(delta) determines the ellipticity angle chi = 0.5*asin(S3/S0) and its sign indicates handedness.'
    },
    {
      q: '5. On the Poincare sphere, where do all purely linear polarization states lie, and where does right-handed circular polarization lie?',
      options: [
        'Linear states lie at the poles; right-handed circular lies on the equator.',
        'Linear states lie on the equator (s3 = 0); right-handed circular lies at the North Pole (s3 = +1).',
        'Both lie at the center of the sphere.',
        'Linear states lie only at s1 = +1; circular states lie at s2 = +1.'
      ],
      answer: 1,
      explanation: 'On the Poincare sphere, s3 = 0 forms the equatorial circle of linear states, while s3 = +1 and s3 = -1 are the poles for RH and LH circular states.'
    }
  ];

  function renderQuiz(containerId, questions, prefix) {
    var container = document.getElementById(containerId);
    if (!container) return;

    container.innerHTML = '';

    questions.forEach(function (item, idx) {
      var card = document.createElement('div');
      card.className = 'quiz-question';

      var title = document.createElement('p');
      title.className = 'quiz-q-title';
      title.textContent = item.q;
      card.appendChild(title);

      var optsDiv = document.createElement('div');
      optsDiv.className = 'quiz-options';

      item.options.forEach(function (optText, optIdx) {
        var label = document.createElement('label');
        label.className = 'quiz-option';

        var radio = document.createElement('input');
        radio.type = 'radio';
        radio.name = prefix + '_q' + idx;
        radio.value = String(optIdx);

        var span = document.createElement('span');
        span.textContent = optText;

        label.appendChild(radio);
        label.appendChild(span);
        optsDiv.appendChild(label);
      });

      var expDiv = document.createElement('div');
      expDiv.className = 'quiz-explanation hidden';
      expDiv.id = prefix + '_exp_' + idx;

      card.appendChild(optsDiv);
      card.appendChild(expDiv);
      container.appendChild(card);
    });

    var actions = document.createElement('div');
    actions.className = 'quiz-actions';

    var submitBtn = document.createElement('button');
    submitBtn.type = 'button';
    submitBtn.className = 'action-btn btn-primary';
    submitBtn.textContent = 'Submit Answers';

    var resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'action-btn';
    resetBtn.textContent = 'Reset Quiz';

    var scoreBanner = document.createElement('div');
    scoreBanner.className = 'quiz-score-banner hidden';

    actions.appendChild(submitBtn);
    actions.appendChild(resetBtn);
    actions.appendChild(scoreBanner);
    container.appendChild(actions);

    submitBtn.addEventListener('click', function () {
      var score = 0;
      var qCards = container.querySelectorAll('.quiz-question');

      questions.forEach(function (item, idx) {
        var qCard = qCards[idx];
        var options = qCard.querySelectorAll('.quiz-option');
        var selected = qCard.querySelector('input[name="' + prefix + '_q' + idx + '"]:checked');
        var chosenIdx = selected ? parseInt(selected.value, 10) : -1;

        options.forEach(function (optEl, optIdx) {
          optEl.classList.remove('is-correct', 'is-wrong');
          if (optIdx === item.answer) {
            optEl.classList.add('is-correct');
          } else if (optIdx === chosenIdx && chosenIdx !== item.answer) {
            optEl.classList.add('is-wrong');
          }
        });

        var expEl = document.getElementById(prefix + '_exp_' + idx);
        if (chosenIdx === item.answer) {
          score++;
          expEl.innerHTML = '<strong>Correct!</strong> ' + item.explanation;
        } else if (chosenIdx === -1) {
          expEl.innerHTML = '<strong>Not answered.</strong> ' + item.explanation;
        } else {
          expEl.innerHTML = '<strong>Incorrect.</strong> ' + item.explanation;
        }
        expEl.classList.remove('hidden');
      });

      scoreBanner.textContent = 'Score: ' + score + ' / ' + questions.length + ' (' + Math.round((score / questions.length) * 100) + '%)';
      scoreBanner.classList.remove('hidden');
    });

    resetBtn.addEventListener('click', function () {
      var inputs = container.querySelectorAll('input[type="radio"]');
      inputs.forEach(function (inp) { inp.checked = false; });
      var opts = container.querySelectorAll('.quiz-option');
      opts.forEach(function (opt) { opt.classList.remove('is-correct', 'is-wrong'); });
      var exps = container.querySelectorAll('.quiz-explanation');
      exps.forEach(function (exp) { exp.classList.add('hidden'); exp.textContent = ''; });
      scoreBanner.classList.add('hidden');
      scoreBanner.textContent = '';
    });
  }

  function initFeedbackForm() {
    var form = document.getElementById('feedbackForm');
    var thanks = document.getElementById('feedbackThanks');
    var errEl = document.getElementById('fbError');
    var summaryEl = document.getElementById('feedbackSummaryText');
    var anotherBtn = document.getElementById('btnFeedbackAnother');
    if (!form || !thanks) return;

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = (document.getElementById('fbName').value || '').trim();
      var rating = document.getElementById('fbRating').value;
      var role = document.getElementById('fbRole').value;
      var comments = (document.getElementById('fbComments').value || '').trim();

      if (!name || !comments) {
        errEl.textContent = 'Please enter your name and comments before submitting.';
        errEl.classList.remove('hidden');
        return;
      }

      errEl.classList.add('hidden');
      form.classList.add('hidden');
      summaryEl.textContent =
        'Thank you, ' + name + ' (' + role + '). Your ' + rating + '/5 rating and feedback have been recorded locally for this session.';
      thanks.classList.remove('hidden');
    });

    if (anotherBtn) {
      anotherBtn.addEventListener('click', function () {
        form.reset();
        thanks.classList.add('hidden');
        form.classList.remove('hidden');
      });
    }
  }

  function initQuizzesAndFeedback() {
    renderQuiz('pretestContainer', PRETEST_QUESTIONS, 'pre');
    renderQuiz('posttestContainer', POSTTEST_QUESTIONS, 'post');
    initFeedbackForm();
  }

  global.LabQuizzes = {
    init: initQuizzesAndFeedback
  };
})(window);
