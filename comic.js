// Четыре кадра комикса «Кот и луна». Рисунок сделан для этого приложения.
const COMIC = (() => {
  const cat = (x, y, s, r, open) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M44 44q46 6 38-34" fill="none" stroke="#fff8ea" stroke-width="11" stroke-linecap="round"/><path d="M-34 58q-8-62 34-62t38 62z" fill="#fff8ea"/><path d="M8 -2q32 6 30 60h-24q8-30-6-60" fill="#b9a5dd"/><path d="M-36-22l-4-36 24 14h30l24-14-4 38q0 32-35 32t-35-34" fill="#fff8ea"/><path d="M14-44l24-14-4 38q-14 2-20-24" fill="#b9a5dd"/><circle cx="-14" cy="-20" r="4.5" fill="#2c2350"/><circle cx="16" cy="-20" r="4.5" fill="#2c2350"/>${open ? '<ellipse cx="1" cy="-5" rx="6" ry="8" fill="#e2725f"/>' : '<path d="M-6-8q4 5 7 0q3 5 7 0" fill="none" stroke="#2c2350" stroke-width="3" stroke-linecap="round"/>'}</g>`;
  const frame = (label, inner) => `<svg class="panel" viewBox="0 0 340 220" role="img" aria-label="${label}"><rect width="340" height="220" fill="#5b4b8a"/>${inner}</svg>`;
  const stars = '<g fill="#fff3dc"><circle cx="40" cy="36" r="2"/><circle cx="118" cy="22" r="1.6"/><circle cx="176" cy="62" r="2"/><circle cx="308" cy="120" r="1.8"/><circle cx="70" cy="92" r="1.5"/></g>';
  const roof = '<path d="M-10 220l60-58h170l70 58z" fill="#2c2350"/><path d="M40 178h196M22 198h236" stroke="#7a68ad" stroke-width="3"/>';
  return [
    frame('Кот сидит на крыше и смотрит на луну', `${stars}<circle cx="262" cy="62" r="36" fill="#ffd98a"/>${roof}${cat(120, 110, 0.95, 6, false)}`),
    frame('Кот представляет луну рисовым шариком на палочке', `${stars}<path d="M236 20v170" stroke="#c99a5b" stroke-width="8" stroke-linecap="round"/><circle cx="236" cy="52" r="30" fill="#f4c1c8"/><circle cx="236" cy="106" r="30" fill="#ffd98a"/><circle cx="236" cy="160" r="30" fill="#a9cf9b"/>${cat(98, 142, 1.15, 0, true)}`),
    frame('Кот прыгает к луне', `${stars}<circle cx="282" cy="54" r="36" fill="#ffd98a"/>${roof}<path d="M66 170q26-62 74-82" fill="none" stroke="#fff3dc" stroke-width="4" stroke-dasharray="3 12" stroke-linecap="round"/>${cat(186, 92, 0.9, 32, true)}`),
    frame('Мокрый кот видит отражение луны в пруду', `<circle cx="276" cy="36" r="22" fill="#ffd98a"/><rect y="120" width="340" height="100" fill="#3f7f8c"/><ellipse cx="262" cy="172" rx="42" ry="13" fill="#ffd98a"/><path d="M200 172h26M298 172h26M214 192h92" stroke="#fff3dc" stroke-width="4" stroke-linecap="round"/>${cat(104, 118, 1, 0, false)}<path d="M20 172q84-22 168 0v48H20z" fill="#3f7f8c"/><path d="M38 176q66-16 132 0" fill="none" stroke="#fff3dc" stroke-width="4" stroke-linecap="round"/>`),
  ];
})();
