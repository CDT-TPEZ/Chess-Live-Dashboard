// A tiny stand-in for the Claude dashboard runtime, so the dashboard's own drawing
// code (cz.js) runs unchanged on a plain web page. Data comes from data/site.json.
(function () {
  const draws = {};
  const calcs = {};
  let data = null;
  let status = 'loading';

  function dataFor(id) {
    if (status !== 'ok') return { status };
    if (calcs[id]) {
      const c = calcs[id];
      const inputs = c.inputs.map((i) => data[i]);
      if (inputs.some((x) => x == null)) return { status: 'missing' };
      return { status: 'ok', data: c.fn(...inputs) };
    }
    if (!(id in data)) return { status: 'missing' };
    return { status: 'ok', data: data[id] };
  }

  function run(name) {
    const fn = draws[name];
    if (!fn) return;
    const els = document.querySelectorAll(`[data-draw="${name}"]`);
    els.forEach((el) => { try { fn(el); } catch (e) { console.error(name, e); } });
  }

  window.dash = {
    data: dataFor,
    draw(name, fn) {
      if (fn) { draws[name] = fn; if (status === 'ok') run(name); }
      else run(name);
    },
    calc(name, spec) { calcs[name] = spec; },
    _drawAll() { Object.keys(draws).forEach(run); },
  };

  fetch('data/site.json', { cache: 'no-store' })
    .then((r) => r.json())
    .then((d) => {
      data = d;
      status = 'ok';
      window.dash._drawAll();
      const foot = document.getElementById('built');
      if (foot && d._built) foot.textContent = d._built;
    })
    .catch(() => { status = 'error'; window.dash._drawAll(); });

  let t;
  window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => status === 'ok' && window.dash._drawAll(), 150); });
})();
