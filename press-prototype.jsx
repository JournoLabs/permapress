import React, { useState } from 'react';
import {
  BookOpen, FileText, Users, FolderOpen, Trash2, Settings,
  Plus, Wallet,
} from 'lucide-react';

/* ================================================================== */
/*  --press candidates                                                 */
/*                                                                     */
/*  Ink is today's shipped primary (the control). Fuchsia is the       */
/*  Tailwind fuchsia-600 the product used before Imprint. Magenta      */
/*  keeps that family but sits in the hue gap between --pub-5 and      */
/*  --pub-2. Oxide and Olive are the two I would audit if fuchsia      */
/*  loses: a press-bed iron, and a letterpress olive that is not the   */
/*  retired publish green.                                             */
/* ================================================================== */

const PUBS = [
  { name: 'The Ledger', hex: '#0D7E57', token: '--pub-1' },
  { name: 'Field Notes', hex: '#C81E5A', token: '--pub-2' },
  { name: 'Salt Line', hex: '#5A45D6', token: '--pub-3' },
  { name: 'Amber Hour', hex: '#A8620E', token: '--pub-4' },
  { name: 'Night Desk', hex: '#3F5414', token: '--pub-5' },
  { name: 'Stone River', hex: '#4E4B45', token: '--pub-6' },
];

export const THEMES = {
  ink: {
    name: 'Ink',
    blurb: 'Today. The gravestone pill.',
    fill: '#0F1419',
    hover: '#272C30',
    soft: '#F7F9F9',
    hue: 210,
    contrast: 18.51,
    near: 'Nearly achromatic. The hostility is value, not hue.',
  },
  fuchsia: {
    name: 'Fuchsia',
    blurb: 'The old product colour. Tailwind fuchsia-600.',
    fill: '#C026D3',
    hover: '#A21CAF',
    soft: '#F9E9FB',
    hue: 293,
    contrast: 4.71,
    near: 'Locked as --press (0090). Band 275–310. --pub-5 moved to Moss.',
  },
  magenta: {
    name: 'Magenta',
    blurb: 'Same family, shifted into the 300–330 gap.',
    fill: '#B81786',
    hover: '#9E1473',
    soft: '#F8E8F3',
    hue: 319,
    contrast: 5.99,
    near: '32° from --pub-5, 20° from --pub-2. The legal fuchsia.',
  },
  oxide: {
    name: 'Oxide',
    blurb: 'Press bed. Oxidized iron. The machine, not the candy.',
    fill: '#7A3418',
    hover: '#692D15',
    soft: '#F2EBE8',
    hue: 17,
    contrast: 9.01,
    near: '14° from --danger, 16° from --pub-4. Darker than both.',
  },
  olive: {
    name: 'Olive',
    blurb: 'Letterpress olive. Not #00BA7C, not --pub-1.',
    fill: '#4F5814',
    hover: '#444C11',
    soft: '#EDEEE8',
    hue: 68,
    contrast: 7.67,
    near: '35° from --pub-4, 91° from --pub-1. The surprise.',
  },
};

const PAGES = [
  { id: 'specimen', label: 'Specimen' },
  { id: 'empty', label: 'Empty posts' },
  { id: 'list', label: 'List' },
  { id: 'publish', label: 'Publish' },
  { id: 'form', label: 'Form' },
];

const POSTS = [
  { title: 'The bond that built nothing', pub: 0, meta: 'Mara Ellison · 2 days ago', state: 'Published' },
  { title: 'Records request log — Q1', pub: 0, meta: 'Mara Ellison, Dev Okonkwo · 4 hours ago', state: 'Draft' },
  { title: 'Notes from the vacancy hearing', pub: 1, meta: 'Dev Okonkwo · 11 minutes ago', state: 'Draft' },
  { title: 'What the assessor knew', pub: 0, meta: 'Mara Ellison · 3 weeks ago', state: 'Published' },
];

const STYLES = `
@import url('https://cdn.jsdelivr.net/npm/@fontsource-variable/geist@5/index.min.css');
@import url('https://cdn.jsdelivr.net/npm/@fontsource-variable/geist-mono@5/index.min.css');

.pp{
  --paper:#FFFFFF; --rule:#EFF3F4; --wash:#F7F9F9;
  --ink:#0F1419; --ink-2:#536471; --ink-3:#6A7783; --line:#7F8D9A;
  --seal:#0F6FDE; --seal-soft:#E9F1FD;
  --danger:#B3261E; --danger-soft:#FBEDEB;
  --r-pill:9999px; --r-media:16px; --r-slot:10px; --r-btn:8px;
  --font-ui:'Geist Variable','Geist',-apple-system,'Segoe UI',sans-serif;
  --font-mono:'Geist Mono Variable','Geist Mono',ui-monospace,monospace;
  font-family:var(--font-ui);font-size:14.5px;color:var(--ink);background:var(--paper);
  height:100vh;display:flex;flex-direction:column;overflow:hidden;-webkit-font-smoothing:antialiased;
}
.pp *{box-sizing:border-box;}
.pp button{font:inherit;color:inherit;background:none;border:none;cursor:pointer;}
.pp input{font:inherit;color:inherit;}
.pp :focus-visible{outline:2px solid var(--seal);outline-offset:2px;}
.mono{font-family:var(--font-mono);font-size:12px;letter-spacing:-0.01em;font-variant-numeric:tabular-nums;}

.studybar{flex:0 0 auto;border-bottom:1px solid var(--rule);background:var(--paper);z-index:30;}
.studybar-top{display:flex;align-items:center;gap:16px;padding:10px 16px 8px;}
.study-title{font-weight:700;letter-spacing:-0.02em;font-size:14px;}
.study-title em{font-style:normal;color:var(--ink-3);font-weight:500;}
.pages{display:flex;gap:2px;margin-left:auto;flex-wrap:wrap;}
.pagebtn{padding:5px 11px;border-radius:var(--r-pill);font-size:12.5px;font-weight:600;color:var(--ink-2);}
.pagebtn:hover{background:var(--wash);color:var(--ink);}
.pagebtn.on{background:var(--ink);color:var(--paper);}
.themes{display:flex;gap:6px;padding:0 16px 12px;flex-wrap:wrap;}
.themebtn{display:flex;align-items:center;gap:8px;padding:6px 10px 6px 6px;border-radius:var(--r-pill);
  border:1px solid var(--rule);background:var(--paper);font-size:12.5px;font-weight:600;color:var(--ink-2);}
.themebtn:hover{border-color:var(--line);color:var(--ink);}
.themebtn.on{border-color:var(--press);color:var(--ink);background:var(--press-soft);}
.sw{width:18px;height:18px;border-radius:50%;flex:0 0 auto;box-shadow:inset 0 0 0 1px rgba(15,20,25,.08);}

.shell{flex:1;display:flex;min-height:0;}
.side{width:220px;flex:0 0 220px;border-right:1px solid var(--rule);display:flex;flex-direction:column;overflow-y:auto;}
.side-zone{padding:14px 10px 16px;}
.side-zone.util{margin-top:auto;padding-top:10px;}
.zone-label{padding:0 8px 8px;font-size:11.5px;font-weight:500;color:var(--ink-3);}
.navitem{display:flex;align-items:center;gap:9px;width:100%;padding:7px 10px;border-radius:var(--r-btn);
  color:var(--ink-2);text-align:left;}
.navitem:hover{background:var(--wash);color:var(--ink);}
.navitem.on{background:var(--press-soft);color:var(--ink);font-weight:600;}
.navitem.on svg{color:var(--press);}
.navitem .ct{margin-left:auto;font-size:11px;color:var(--ink-3);font-variant-numeric:tabular-nums;}
.side-pub{display:flex;align-items:center;gap:9px;width:100%;padding:5px 10px;border-radius:var(--r-btn);
  color:var(--ink-2);text-align:left;font-size:13px;}
.side-pub:hover{background:var(--wash);color:var(--ink);}
.side-pub.on{background:var(--press-soft);color:var(--ink);font-weight:600;}
.side-pub .dot{width:8px;height:8px;border-radius:2px;flex:0 0 auto;margin-left:5px;}

.main{flex:1;min-width:0;overflow-y:auto;background:var(--paper);}
.pane{padding:28px 32px 80px;max-width:920px;}
.phead{display:flex;align-items:flex-start;gap:16px;}
.phead h1{font-size:28px;font-weight:800;letter-spacing:-0.028em;margin:0;}
.psub{color:var(--ink-2);margin:7px 0 24px;max-width:62ch;line-height:1.6;}
.phead-actions{margin-left:auto;display:flex;gap:8px;flex:0 0 auto;}

.btn{display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:var(--r-pill);
  border:1px solid var(--line);background:var(--paper);font-size:13px;font-weight:500;}
.btn:hover{background:var(--wash);}
.btn.primary{background:var(--press);border-color:var(--press);color:#fff;font-weight:600;}
.btn.primary:hover{background:var(--press-2);}
.btn.danger-fill{background:var(--danger);border-color:var(--danger);color:#fff;font-weight:600;}
.btn.danger-fill:hover{background:#9A211A;}
.btn.danger{color:var(--danger);border-color:var(--danger);}
.btn.danger:hover{background:var(--danger-soft);}
.btn.lg{padding:9px 18px;font-size:13.5px;font-weight:700;}
.btn.sm{padding:5px 11px;font-size:12.5px;font-weight:600;}
.btn[disabled]{background:var(--rule);border-color:var(--rule);color:var(--ink-3);cursor:not-allowed;}

.connect{display:flex;align-items:center;gap:7px;padding:6px 12px;border:1px solid var(--press);
  border-radius:var(--r-pill);font-weight:600;font-size:13px;background:var(--press);color:#fff;}
.connect:hover{background:var(--press-2);}
.connect.linked{border-color:var(--line);background:var(--paper);color:var(--ink);font-weight:400;}
.connect.linked:hover{background:var(--wash);}

.irow{display:flex;align-items:center;gap:13px;width:100%;min-height:62px;text-align:left;
  padding:11px 4px;border-bottom:1px solid var(--rule);}
.irow:hover{background:var(--wash);}
.irow-body{min-width:0;flex:1;}
.irow-title{font-weight:700;letter-spacing:-0.008em;font-size:15px;}
.irow-meta{margin-top:3px;color:var(--ink-3);font-size:12.5px;}
.irow-right{margin-left:auto;flex:0 0 auto;}
.imark{width:40px;height:40px;border-radius:var(--r-slot);display:flex;align-items:center;justify-content:center;
  color:#fff;font-weight:700;font-size:17px;flex:0 0 auto;}
.stag{display:inline-flex;align-items:center;padding:3px 10px;border-radius:var(--r-pill);
  font-size:11.5px;font-weight:600;}
.stag-draft{background:var(--rule);color:var(--ink-2);}
.stag-live{background:var(--seal-soft);color:var(--ink);}

.empty{padding:28px 4px 8px;max-width:36rem;}
.empty h3{margin:0 0 8px;font-size:17px;font-weight:700;letter-spacing:-0.02em;}
.empty p{margin:0 0 20px;color:var(--ink-2);font-size:14.5px;line-height:1.6;max-width:46ch;}
.empty .acts{display:flex;align-items:center;gap:10px;flex-wrap:wrap;}

.field{margin-bottom:22px;max-width:36rem;}
.field-l{display:block;font-size:12.5px;font-weight:600;color:var(--ink-3);margin-bottom:7px;}
.inp{display:block;width:100%;border:none;border-bottom:1px solid var(--line);background:none;
  padding:0 0 6px;outline:none;}
.inp:focus{border-bottom-color:var(--ink);}
.fld-h{font-size:12.5px;color:var(--ink-3);margin-top:7px;line-height:1.45;}

.ed{display:flex;align-items:flex-start;gap:0;}
.ed-main{flex:1;min-width:0;padding-right:34px;}
.ed-rail{width:260px;flex:0 0 260px;border-left:1px solid var(--rule);padding-left:24px;}
.ti{width:100%;border:none;background:none;font-size:31px;font-weight:800;letter-spacing:-0.028em;line-height:1.18;padding:0;margin-bottom:16px;}
.ti::placeholder{color:var(--ink-3);opacity:.55;}
.bodyin{color:var(--ink-2);font-size:17px;line-height:1.55;max-width:64ch;}
.run{display:flex;flex-direction:column;gap:10px;margin-top:8px;}
.rstep{display:flex;align-items:center;gap:10px;font-size:13px;color:var(--ink-3);}
.rstep.on{color:var(--ink);font-weight:600;}
.rstep .dot{width:8px;height:8px;border-radius:50%;background:var(--rule);flex:0 0 auto;}
.rstep.on .dot{background:var(--press);}
.rstep.done .dot{background:var(--ink);}

.modal-wrap{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;
  background:rgba(15,20,25,.42);padding:20px;}
.modal{background:var(--paper);border-radius:var(--r-btn);width:100%;max-width:470px;
  border:1px solid var(--rule);overflow:hidden;}
.modal-h{padding:19px 22px 0;font-size:16.5px;font-weight:700;letter-spacing:-0.008em;}
.modal-b{padding:10px 22px 18px;color:var(--ink-2);line-height:1.62;}
.modal-f{display:flex;justify-content:flex-end;gap:8px;padding:14px 22px;background:var(--wash);
  border-top:1px solid var(--rule);}

.spec-h{font-size:21px;font-weight:700;letter-spacing:-0.02em;margin:0 0 8px;}
.spec-lede{color:var(--ink-2);line-height:1.6;max-width:64ch;margin:0 0 28px;}
.grid{display:grid;grid-template-columns:repeat(3,1fr);border:1px solid var(--rule);}
.cell{padding:16px 18px;border-right:1px solid var(--rule);border-bottom:1px solid var(--rule);}
.cell:nth-child(3n){border-right:none;}
.cell h4{margin:0 0 6px;font-size:12.5px;font-weight:700;}
.cell p{margin:0;font-size:13px;line-height:1.5;color:var(--ink-2);}
.rowline{display:flex;align-items:baseline;gap:16px;padding:11px 0;border-bottom:1px solid var(--rule);font-size:13px;}
.rowline .k{width:148px;flex:0 0 auto;font-family:var(--font-mono);font-size:11.5px;color:var(--ink-3);}
.pubrow{display:flex;flex-wrap:wrap;gap:10px;margin:12px 0 0;}
.pubchip{display:flex;align-items:center;gap:8px;padding:6px 10px 6px 6px;border:1px solid var(--rule);border-radius:var(--r-btn);}
.pubchip i{width:22px;height:22px;border-radius:6px;display:block;}
.pair{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:10px;}
.law{border-left:3px solid var(--seal);padding:4px 0 4px 16px;margin:0 0 22px;font-size:15px;font-weight:600;max-width:54ch;line-height:1.45;}
.warn{border-left:3px solid var(--line);padding:2px 0 2px 16px;margin:18px 0 0;color:var(--ink-2);font-size:13.5px;line-height:1.55;max-width:62ch;}
.warn.hot{border-left-color:var(--danger);}

@media (max-width:920px){
  .side{display:none;}
  .pane{padding:20px 16px 60px;}
  .grid{grid-template-columns:1fr;}
  .cell{border-right:none;}
  .ed{flex-direction:column;}
  .ed-main{padding-right:0;}
  .ed-rail{width:100%;flex:1 1 auto;border-left:none;border-top:1px solid var(--rule);padding-left:0;padding-top:22px;margin-top:28px;}
}
`;

function Seal({ size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden>
      <polygon points="5 1.2 11 1.2 14.8 5 14.8 11 11 14.8 5 14.8 1.2 11 1.2 5" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="8" cy="8" r="1.7" fill="currentColor" />
    </svg>
  );
}

function AppFrame({ page, children }) {
  const nav = page === 'empty' || page === 'list' || page === 'publish' ? 'posts'
    : page === 'form' ? 'pubs' : null;
  return (
    <div className="shell">
      <nav className="side">
        <div className="side-zone">
          <div className="zone-label">Your workspace</div>
          <button className={'navitem' + (nav === 'pubs' ? ' on' : '')} type="button">
            <BookOpen size={15} /><span>Publications</span><span className="ct">3</span>
          </button>
          {PUBS.slice(0, 3).concat(PUBS[4]).map((p) => (
            <button key={p.name} className={'side-pub' + (p.token === '--pub-5' && page === 'form' ? ' on' : '')} type="button">
              <span className="dot" style={{ background: p.hex }} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
            </button>
          ))}
          <button className={'navitem' + (nav === 'posts' ? ' on' : '')} type="button" style={{ marginTop: 4 }}>
            <FileText size={15} /><span>Posts</span><span className="ct">{page === 'empty' ? '0' : '4'}</span>
          </button>
          <button className="navitem" type="button">
            <Users size={15} /><span>Identities</span><span className="ct">2</span>
          </button>
          <button className="navitem" type="button">
            <FolderOpen size={15} /><span>Files</span>
          </button>
        </div>
        <div className="side-zone util">
          <button className="navitem" type="button">
            <Trash2 size={15} /><span>Trash</span>
          </button>
          <button className="navitem" type="button">
            <Settings size={15} /><span>Settings</span>
          </button>
        </div>
      </nav>
      <div className="main">{children}</div>
    </div>
  );
}

function Specimen({ theme, t }) {
  return (
    <div className="pane" style={{ maxWidth: 880 }}>
      <h2 className="spec-h">{t.name} · {t.fill}</h2>
      <p className="spec-lede">{t.blurb} Hue {t.hue}. White on fill {t.contrast}:1. {t.near}</p>
      <p className="law">Blue is the seal. Red is danger. --press is the verb in the tool — and only the verb.</p>

      <div className="rowline"><span className="k">Fill / hover / soft</span>
        <span style={{ display: 'flex', gap: 8 }}>
          <i style={{ width: 36, height: 36, borderRadius: 8, background: t.fill }} />
          <i style={{ width: 36, height: 36, borderRadius: 8, background: t.hover }} />
          <i style={{ width: 36, height: 36, borderRadius: 8, background: t.soft, boxShadow: 'inset 0 0 0 1px var(--rule)' }} />
        </span>
      </div>
      <div className="rowline"><span className="k">Pills</span>
        <span className="pair">
          <button className="btn primary lg" type="button">Publish</button>
          <button className="btn primary" type="button">Bring one in</button>
          <button className="btn primary sm" type="button">Connect</button>
          <button className="btn lg" type="button">New post</button>
          <button className="btn primary lg" type="button" disabled>Uploading</button>
        </span>
      </div>
      <div className="rowline"><span className="k">12.5px on fill</span>
        <span className="btn primary sm">Small type must still read</span>
      </div>
      <div className="rowline"><span className="k">Selected</span>
        <span style={{ display: 'flex', gap: 8 }}>
          <span className="navitem on" style={{ width: 200 }}><FileText size={15} /><span>Posts</span><span className="ct">4</span></span>
          <span className="navitem" style={{ width: 200 }}><BookOpen size={15} /><span>Publications</span></span>
        </span>
      </div>
      <div className="rowline"><span className="k">Beside the seal</span>
        <span className="pair">
          <span className="stag stag-live" style={{ color: 'var(--ink)' }}><Seal /> Published</span>
          <button className="btn primary sm" type="button">Publish</button>
          <span style={{ color: 'var(--seal)', display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
            <Seal /> You can check this
          </span>
        </span>
      </div>
      <div className="rowline"><span className="k">Beside danger</span>
        <span className="pair">
          <button className="btn primary" type="button">Publish</button>
          <button className="btn danger" type="button">Move to trash</button>
          <button className="btn danger-fill" type="button">Delete permanently</button>
        </span>
      </div>
      <div className="rowline" style={{ alignItems: 'flex-start' }}><span className="k">Beside --pub-*</span>
        <span>
          <div className="pubrow">
            {PUBS.map((p) => (
              <span key={p.token} className="pubchip">
                <i style={{ background: p.hex }} />
                <span style={{ fontSize: 12.5 }}>{p.name}</span>
                <span className="mono" style={{ color: 'var(--ink-3)' }}>{p.token}</span>
              </span>
            ))}
          </div>
          <p className="warn">--pub-5 is Moss #3F5414 (hue 80). Plum #7A2E8F is retired so this mark cannot sit on --press.</p>
        </span>
      </div>

      <div style={{ marginTop: 36 }}>
        <h3 style={{ fontSize: 15, fontWeight: 700, letterSpacing: '-0.02em', margin: '0 0 12px' }}>All five, same pill</h3>
        <div className="pair">
          {Object.entries(THEMES).map(([k, x]) => (
            <button key={k} type="button" className="btn lg" style={{ background: x.fill, borderColor: x.fill, color: '#fff', fontWeight: 700 }}>
              {x.name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function EmptyPage() {
  return (
    <div className="pane">
      <div className="phead"><h1>Posts</h1></div>
      <div className="empty">
        <h3>No posts yet</h3>
        <p>A post is a draft on this device until you seal it. Sealing writes a permanent record.</p>
        <div className="acts">
          <button className="btn primary lg" type="button">Bring one in</button>
          <button className="btn lg" type="button">New post</button>
        </div>
      </div>
    </div>
  );
}

function ListPage() {
  return (
    <div className="pane">
      <div className="phead">
        <div><h1>Posts</h1></div>
        <div className="phead-actions">
          <button className="btn" type="button">Import</button>
          <button className="btn primary" type="button"><Plus size={14} />New post</button>
        </div>
      </div>
      <p className="psub">Every post you have started, across all publications.</p>
      {POSTS.map((o) => {
        const pub = PUBS[o.pub];
        return (
          <div key={o.title} className="irow">
            <div className="imark" style={{ background: pub.hex }}>{pub.name[0]}</div>
            <div className="irow-body">
              <div className="irow-title">{o.title}</div>
              <div className="irow-meta">
                <span style={{ color: pub.hex, fontWeight: 600 }}>{pub.name}</span>
                <span> · {o.meta}</span>
              </div>
            </div>
            <div className="irow-right">
              <span className={'stag ' + (o.state === 'Draft' ? 'stag-draft' : 'stag-live')}>
                {o.state === 'Published' && <span style={{ display: 'inline-flex', marginRight: 5, color: 'var(--seal)' }}><Seal size={13} /></span>}
                {o.state}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function PublishPage({ dialog, setDialog }) {
  return (
    <div className="pane" style={{ maxWidth: 1080 }}>
      <div className="phead">
        <div><h1 style={{ fontSize: 22 }}>The bond that built nothing</h1></div>
        <div className="phead-actions">
          <button className="btn" type="button">Unpublish</button>
          <button className="btn primary" type="button" onClick={() => setDialog('run')}>Publish</button>
        </div>
      </div>
      <div className="ed" style={{ marginTop: 28 }}>
        <div className="ed-main">
          <div className="ti">The bond that built nothing</div>
          <div className="bodyin">
            The county approved forty-one million dollars in 2019 for a transit center that has, as of this month, produced one retaining wall and a fenced lot.
          </div>
        </div>
        <div className="ed-rail">
          <div className="field-l">Publication</div>
          <div className="pubchip" style={{ marginBottom: 18 }}>
            <i style={{ background: PUBS[0].hex }} />
            <span>The Ledger</span>
          </div>
          <div className="field-l">Last sealed</div>
          <div style={{ fontSize: 13, color: 'var(--ink-2)', marginBottom: 18 }}>14 Mar 2026 · v4</div>
          <button className="btn danger sm" type="button" onClick={() => setDialog('delete')}>Move to trash</button>
        </div>
      </div>

      {dialog === 'run' && (
        <div className="modal-wrap" onClick={() => setDialog(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-h">Publishing</div>
            <div className="modal-b">
              The snapshot that left this page is the one being sealed. Edits after this are the next record.
              <div className="run">
                <div className="rstep done"><i className="dot" />Preparing</div>
                <div className="rstep on"><i className="dot" />Uploading</div>
                <div className="rstep"><i className="dot" />Attesting</div>
              </div>
            </div>
            <div className="modal-f">
              <button className="btn" type="button" onClick={() => setDialog(null)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
      {dialog === 'delete' && (
        <div className="modal-wrap" onClick={() => setDialog(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-h">Move to trash</div>
            <div className="modal-b">
              This removes the draft from this device. Anything already published stays on the network.
            </div>
            <div className="modal-f">
              <button className="btn" type="button" onClick={() => setDialog(null)}>Cancel</button>
              <button className="btn danger-fill" type="button" onClick={() => setDialog(null)}>Move to trash</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function FormPage() {
  return (
    <div className="pane">
      <div className="phead">
        <div><h1>Night Desk</h1></div>
        <div className="phead-actions">
          <button className="btn primary" type="button">Publish</button>
        </div>
      </div>
      <p className="psub">A title whose accent is --pub-5 Moss. The mark and the Publish pill must not agree.</p>
      <div className="field">
        <label className="field-l">Name</label>
        <input className="inp" defaultValue="Night Desk" />
      </div>
      <div className="field">
        <label className="field-l">Address</label>
        <input className="inp mono" defaultValue="night-desk" />
        <div className="fld-h">permapress.xyz/night-desk — the path the public page will live at.</div>
      </div>
      <div className="field">
        <label className="field-l">Feed</label>
        <input className="inp" placeholder="https://" />
        <div className="fld-h">Premium maps RSS to the Post schema. Connecting the map is the commit of the pipeline.</div>
      </div>
      <div className="pair" style={{ marginTop: 8 }}>
        <button className="btn primary lg" type="button">Connect the map</button>
        <button className="btn lg" type="button">Bring one in</button>
      </div>
    </div>
  );
}

export default function App() {
  const [theme, setTheme] = useState('fuchsia');
  const [page, setPage] = useState('empty');
  const [dialog, setDialog] = useState(null);
  const t = THEMES[theme];

  const vars = {
    '--press': t.fill,
    '--press-2': t.hover,
    '--press-soft': t.soft,
  };

  return (
    <div className="pp" style={vars}>
      <style>{STYLES}</style>
      <div className="studybar">
        <div className="studybar-top">
          <div className="study-title">--press <em>candidates</em></div>
          <div className="pages">
            {PAGES.map((p) => (
              <button key={p.id} type="button" className={'pagebtn' + (page === p.id ? ' on' : '')} onClick={() => { setPage(p.id); setDialog(null); }}>
                {p.label}
              </button>
            ))}
          </div>
          <button className="connect linked" type="button"><Wallet size={14} />0x8f42…3a12</button>
        </div>
        <div className="themes">
          {Object.entries(THEMES).map(([k, x]) => (
            <button key={k} type="button" className={'themebtn' + (theme === k ? ' on' : '')} onClick={() => setTheme(k)}>
              <i className="sw" style={{ background: x.fill }} />
              {x.name}
            </button>
          ))}
        </div>
      </div>

      {page === 'specimen' ? (
        <div className="main"><Specimen theme={theme} t={t} /></div>
      ) : (
        <AppFrame page={page}>
          {page === 'empty' && <EmptyPage />}
          {page === 'list' && <ListPage />}
          {page === 'publish' && <PublishPage dialog={dialog} setDialog={setDialog} />}
          {page === 'form' && <FormPage />}
        </AppFrame>
      )}
    </div>
  );
}
