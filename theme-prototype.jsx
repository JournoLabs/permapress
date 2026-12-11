import React, { useState, useMemo, useEffect, useRef, useContext, createContext } from 'react';
import {
  BookOpen, FileText, Users, FolderOpen, Trash2, Settings, Globe, Plus,
  ChevronRight, ChevronDown, Wallet, Search, RotateCcw, Lock, X, Check,
  HardDrive, File, Image, Home, Copy, History, AlertTriangle, ArrowLeft,
  Eye, Pencil, Link2, BadgeCheck, Sparkles, Palette
} from 'lucide-react';

/* ================================================================== */
/*  THEMES                                                             */
/* ================================================================== */

const THEMES = {
  press: {
    name: 'Press',
    blurb: 'White chrome, cool hairlines, serif reading surface.',
    dots: ['#15171A', '#FFFFFF', '#0F4C81'],
    pubs: ['#1E5E4B', '#9B3B54', '#1C5C7A', '#5B4B8A', '#8A5A1E', '#25292E'],
    avatar: (h) => `hsl(${h} 42% 42%)`,
  },
  bbs: {
    name: 'BBS',
    blurb: 'ANSI on black. Square corners, mono everything.',
    dots: ['#55FFFF', '#0A0A0A', '#FFB000'],
    pubs: ['#55FF55', '#FF55FF', '#55FFFF', '#FFFF55', '#FF7755', '#AAAAAA'],
    avatar: (h) => `hsl(${h} 70% 26%)`,
  },
  github: {
    name: 'GitHub',
    blurb: 'Canvas grays, 6px radii, system sans throughout.',
    dots: ['#0969DA', '#F6F8FA', '#1A7F37'],
    pubs: ['#1A7F37', '#CF222E', '#0969DA', '#8250DF', '#BC4C00', '#57606A'],
    avatar: (h) => `hsl(${h} 38% 44%)`,
  },
  x: {
    name: 'X',
    blurb: 'Pill buttons, hairline feed, one loud blue.',
    dots: ['#1D9BF0', '#FFFFFF', '#0F1419'],
    pubs: ['#00BA7C', '#F91880', '#1D9BF0', '#7856FF', '#FF7A00', '#536471'],
    avatar: (h) => `hsl(${h} 62% 46%)`,
  },
};

const ThemeCtx = createContext('press');
const useTheme = () => useContext(ThemeCtx);

/* ================================================================== */
/*  Styles                                                             */
/* ================================================================== */

const STYLES = `
@import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;450;500;600&family=IBM+Plex+Mono:wght@400;500;600&family=Newsreader:opsz,wght@6..72,400;6..72,500;6..72,600&family=Inter:wght@400;500;600;700;800&family=VT323&display=swap');

/* ---------- default theme: PRESS ---------- */
.pp{
  --paper:#FFFFFF; --chrome:#FFFFFF; --chrome-2:#F0F2F5; --hover:#F8FAFB;
  --ink:#15171A; --ink-2:#4A5560; --ink-3:#8D96A0;
  --rule:#E6EAEE; --rule-2:#EFF2F4;
  --accent:#0F4C81; --accent-2:#17629F; --accent-soft:#E8F0F7; --on-accent:#FFFFFF;
  --publish:#1C8A5B;
  --net-bg:#EDF1F5; --net-card:#F8FAFC; --net-ink:#33414E; --net-ink-2:#66757F;
  --net-line:#C2CFD9; --net-hover:#E3EAF1;
  --danger:#B3311F; --danger-soft:#FCEEEB; --ok:#1C8A5B;
  --shadow:0 1px 2px rgba(21,23,26,.06);
  --shadow-lg:0 14px 36px rgba(21,23,26,.13),0 2px 6px rgba(21,23,26,.05);
  --r-btn:7px; --r-card:10px; --r-pill:12px; --r-mark:14px; --r-lg:24px; --bw:1px;
  --font-ui:'IBM Plex Sans',system-ui,sans-serif;
  --font-display:'Newsreader',Georgia,serif;
  --font-read:'Newsreader',Georgia,serif;
  --font-mono:'IBM Plex Mono',ui-monospace,monospace;
  --caps:none; --caps-ls:0;
  --display-w:600; --display-ls:-0.02em;

  font-family:var(--font-ui);font-size:14px;color:var(--ink);background:var(--chrome);
  height:100vh;display:flex;flex-direction:column;overflow:hidden;-webkit-font-smoothing:antialiased;
}

/* Press: no gray shell. Lists are unboxed. The only tinted surface is the network. */
.pp.t-press .rows{border:none;border-radius:0;background:transparent;overflow:visible;}
.pp.t-press .main.net .rows{border:none;background:transparent;}
.pp.t-press .row{padding:16px 14px 16px 20px;border-bottom:1px solid var(--rule-2);}
.pp.t-press .row:last-child{border-bottom:1px solid var(--rule-2);}
.pp.t-press .navitem.on{background:var(--chrome-2);box-shadow:none;}
.pp.t-press .navitem.on svg{color:var(--accent);}
.pp.t-press .side-zone.net .navitem.on{background:#D8E2EB;}
.pp.t-press .phead h1{font-size:28px;letter-spacing:-0.028em;}
.pp.t-press .pane{padding:32px 36px 90px;}
.pp.t-press .psub{margin-bottom:30px;}
.pp.t-press .slabel{margin-top:40px;}
.pp.t-press .btn.primary{background:var(--ink);border-color:var(--ink);}
.pp.t-press .btn.primary:hover{background:#2C3138;}
.pp.t-press .pop,.pp.t-press .modal{border-color:transparent;box-shadow:var(--shadow-lg);}
.pp.t-press .empty{background:var(--hover);border-style:solid;border-color:var(--rule);}
.pp.t-press .previewbar{background:var(--hover);}
.pp.t-press .netstrip{background:var(--net-hover);}

/* ---------- BBS ---------- */
.pp.t-bbs{
  --paper:#0A0C10; --chrome:#05070A; --chrome-2:#16202B; --hover:#111A22;
  --ink:#D8E6E2; --ink-2:#7FA8A2; --ink-3:#4E7A78;
  --rule:#1E3540; --rule-2:#16262E;
  --accent:#FFB000; --accent-2:#FFC63D; --accent-soft:#241A00; --on-accent:#0A0C10;
  --net-bg:#04121A; --net-card:#071A24; --net-ink:#55FFFF; --net-ink-2:#3FA9A9;
  --net-line:#17505C; --net-hover:#0B2530;
  --danger:#FF5555; --danger-soft:#2A0E0E; --ok:#55FF55; --publish:#55FF55;
  --shadow:0 0 0 1px #1E3540; --shadow-lg:0 0 0 1px #55FFFF,0 0 24px rgba(85,255,255,.18);
  --r-btn:0; --r-card:0; --r-pill:0; --r-mark:0; --r-lg:0; --bw:1px;
  --font-ui:'IBM Plex Mono',ui-monospace,monospace;
  --font-display:'VT323',ui-monospace,monospace;
  --font-read:'IBM Plex Mono',ui-monospace,monospace;
  --font-mono:'IBM Plex Mono',ui-monospace,monospace;
  --caps:uppercase; --caps-ls:.08em;
  --display-w:400; --display-ls:0.01em;
  font-size:13.5px;
}
.pp.t-bbs .main{
  background-image:repeating-linear-gradient(to bottom,rgba(255,255,255,.017) 0 1px,transparent 1px 3px);
}
.pp.t-bbs .zone-label,.pp.t-bbs .field-l,.pp.t-bbs .fhead,.pp.t-bbs .sset-h{
  text-transform:uppercase;letter-spacing:.09em;}
.pp.t-bbs .masthead h1,.pp.t-bbs .article h1,.pp.t-bbs .profile h1{line-height:.95;}
.pp.t-bbs .abody{font-size:14.5px;line-height:1.62;}
.pp.t-bbs .pcard h3{font-size:19px;}
.pp.t-bbs .wordmark{font-family:var(--font-display);font-size:22px;letter-spacing:.02em;}
.pp.t-bbs .btn{text-transform:uppercase;letter-spacing:.05em;font-size:12px;}
.pp.t-bbs .rows,.pp.t-bbs .ftree,.pp.t-bbs .sset{border-color:var(--net-line);}
.pp.t-bbs .navitem.on{box-shadow:inset 2px 0 0 var(--accent);}
.pp.t-bbs .av{border-radius:0;}
.pp.t-bbs .avstack .av{box-shadow:0 0 0 1px var(--paper);}

/* ---------- GITHUB ---------- */
.pp.t-github{
  --paper:#FFFFFF; --chrome:#F6F8FA; --chrome-2:#EAEEF2; --hover:#F6F8FA;
  --ink:#1F2328; --ink-2:#59636E; --ink-3:#818B98;
  --rule:#D1D9E0; --rule-2:#E4E8EC;
  --accent:#0969DA; --accent-2:#0860CA; --accent-soft:#DDF4FF; --on-accent:#FFFFFF;
  --net-bg:#EEF2F5; --net-card:#FFFFFF; --net-ink:#1F2328; --net-ink-2:#59636E;
  --net-line:#C6D0DA; --net-hover:#F0F4F8;
  --danger:#CF222E; --danger-soft:#FFEBE9; --ok:#1A7F37; --publish:#1F883D;
  --shadow:0 1px 0 rgba(31,35,40,.04); --shadow-lg:0 8px 24px rgba(31,35,40,.12);
  --r-btn:6px; --r-card:6px; --r-pill:20px; --r-mark:6px; --r-lg:6px; --bw:1px;
  --font-ui:-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans',Helvetica,Arial,sans-serif;
  --font-display:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;
  --font-read:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;
  --font-mono:ui-monospace,SFMono-Regular,'SF Mono',Menlo,monospace;
  --display-w:600; --display-ls:-0.01em;
  font-size:14px;
}
.pp.t-github .btn{background:var(--chrome);box-shadow:0 1px 0 rgba(31,35,40,.04);}
.pp.t-github .btn:hover{background:var(--chrome-2);}
.pp.t-github .btn.primary{background:#1F883D;border-color:rgba(31,35,40,.15);}
.pp.t-github .btn.primary:hover{background:#1A7F37;}
.pp.t-github .abody{font-size:16px;line-height:1.6;}
.pp.t-github .masthead h1{font-size:32px;}
.pp.t-github .article h1{font-size:32px;}
.pp.t-github .pcard h3{font-size:18px;font-weight:600;}
.pp.t-github .btn.lg{border-radius:6px;padding:7px 16px;}
.pp.t-github .cover{height:0;}
.pp.t-github .masthead,.pp.t-github .profile{margin-top:24px;}
.pp.t-github .pubmark{box-shadow:none;}
.pp.t-github .av.lg{box-shadow:0 0 0 1px var(--rule);}

/* ---------- X ---------- */
.pp.t-x{
  --paper:#FFFFFF; --chrome:#FFFFFF; --chrome-2:#EFF3F4; --hover:#F7F9F9;
  --ink:#0F1419; --ink-2:#536471; --ink-3:#8B98A5;
  --rule:#EFF3F4; --rule-2:#F2F5F6;
  --accent:#1D9BF0; --accent-2:#1A8CD8; --accent-soft:#E8F5FE; --on-accent:#FFFFFF;
  --net-bg:#F7F9F9; --net-card:#FFFFFF; --net-ink:#0F1419; --net-ink-2:#536471;
  --net-line:#DDE3E6; --net-hover:#F2F5F6;
  --danger:#F4212E; --danger-soft:#FDEBEC; --ok:#00BA7C; --publish:#00BA7C;
  --shadow:0 0 8px rgba(101,119,134,.12); --shadow-lg:0 0 16px rgba(101,119,134,.2);
  --r-btn:9999px; --r-card:16px; --r-pill:9999px; --r-mark:16px; --r-lg:9999px; --bw:1px;
  --font-ui:'Inter',-apple-system,'Segoe UI',sans-serif;
  --font-display:'Inter',-apple-system,'Segoe UI',sans-serif;
  --font-read:'Inter',-apple-system,'Segoe UI',sans-serif;
  --font-mono:ui-monospace,SFMono-Regular,Menlo,monospace;
  --display-w:800; --display-ls:-0.032em;
  font-size:14.5px;
}
.pp.t-x .rows{border:none;border-radius:0;}
.pp.t-x .row{border-bottom-color:var(--rule);padding-left:20px;}
.pp.t-x .row:last-child{border-bottom:1px solid var(--rule);}
.pp.t-x .btn{border-color:#CFD9DE;font-weight:600;}
.pp.t-x .btn.lg{font-weight:700;padding:10px 22px;}
.pp.t-x .btn.primary{background:var(--ink);border-color:var(--ink);}
.pp.t-x .btn.primary:hover{background:#272C30;}
.pp.t-x .connect{background:var(--ink);color:#fff;border-color:var(--ink);font-weight:700;}
.pp.t-x .connect:hover{background:#272C30;color:#fff;}
.pp.t-x .connect.linked{background:var(--paper);color:var(--ink);border-color:#CFD9DE;}
.pp.t-x .masthead h1{font-size:31px;}
.pp.t-x .article h1{font-size:31px;}
.pp.t-x .pcard h3{font-size:17px;font-weight:700;letter-spacing:-0.01em;}
.pp.t-x .pcard{padding:16px 12px;border-radius:0;}
.pp.t-x .pcard:hover{transform:none;background:var(--hover);}
.pp.t-x .abody{font-size:17px;line-height:1.55;}
.pp.t-x .rtab{padding:15px 16px;font-weight:600;}
.pp.t-x .rtab.on{border-bottom-width:4px;border-radius:2px;}
.pp.t-x .navitem{padding:9px 11px;font-size:15px;}
.pp.t-x .navitem.on{box-shadow:none;font-weight:700;background:var(--chrome-2);}
.pp.t-x .tag{font-weight:600;}
.pp.t-x .side{border-right-color:var(--rule);}

/* ================= shared ================= */
.pp *{box-sizing:border-box;}
.pp button{font:inherit;color:inherit;background:none;border:none;cursor:pointer;}
.pp input,.pp textarea{font:inherit;color:inherit;}
.pp :focus-visible{outline:2px solid var(--accent);outline-offset:2px;}
.mono{font-family:var(--font-mono);font-size:12px;letter-spacing:-0.01em;}

.topbar{height:52px;flex:0 0 52px;display:flex;align-items:center;gap:12px;padding:0 12px 0 16px;
  background:var(--chrome);border-bottom:var(--bw) solid var(--rule);z-index:20;}
.wordmark{display:flex;align-items:center;gap:8px;font-weight:600;font-size:15px;letter-spacing:-0.02em;
  padding-right:12px;border-right:var(--bw) solid var(--rule);height:100%;}
.wordmark em{font-style:normal;color:var(--accent);}
.wm-dot{width:9px;height:9px;border-radius:2px;background:var(--accent);}

.crumbs{display:flex;align-items:center;gap:1px;flex:1;min-width:0;overflow:hidden;}
.crumb{display:flex;align-items:center;gap:6px;padding:5px 8px;border-radius:var(--r-btn);color:var(--ink-2);
  white-space:nowrap;max-width:240px;transition:background .12s,color .12s;}
.crumb:hover{background:var(--chrome-2);color:var(--ink);}
.crumb span{overflow:hidden;text-overflow:ellipsis;}
.crumb.is-last{color:var(--ink);font-weight:500;cursor:default;}
.crumb.is-last:hover{background:none;}
.crumb.net{color:var(--net-ink);}
.crumb-sep{color:var(--ink-3);flex:0 0 auto;opacity:.7;}
.crumb-sib{display:flex;align-items:center;padding:5px 2px;border-radius:var(--r-btn);color:var(--ink-3);}
.crumb-sib:hover{background:var(--chrome-2);color:var(--ink);}
.crumb-swatch{width:8px;height:8px;border-radius:2px;flex:0 0 auto;}

.connect{display:flex;align-items:center;gap:7px;padding:6px 12px;border:var(--bw) solid var(--ink);
  border-radius:var(--r-lg);font-weight:500;font-size:13px;transition:background .14s,color .14s;}
.connect:hover{background:var(--ink);color:var(--paper);}
.connect.linked{border-color:var(--rule);background:var(--paper);font-weight:400;}
.connect.linked:hover{background:var(--chrome-2);color:var(--ink);}
.dot-ok{width:6px;height:6px;border-radius:50%;background:var(--ok);flex:0 0 auto;}

.shell{flex:1;display:flex;min-height:0;}
.side{width:216px;flex:0 0 216px;background:var(--chrome);border-right:var(--bw) solid var(--rule);
  display:flex;flex-direction:column;overflow-y:auto;}
.side-zone{padding:14px 10px 16px;}
.side-zone.net{background:var(--net-bg);border-top:var(--bw) solid var(--net-line);
  border-bottom:var(--bw) solid var(--net-line);margin-top:6px;}
.side-zone.util{margin-top:auto;padding-top:10px;padding-bottom:12px;}
.zone-label{display:flex;align-items:center;gap:6px;padding:0 8px 8px;font-size:11.5px;font-weight:500;color:var(--ink-3);}
.side-zone.net .zone-label{color:var(--net-ink-2);}
.navitem{display:flex;align-items:center;gap:9px;width:100%;padding:6px 8px;border-radius:var(--r-btn);
  color:var(--ink-2);text-align:left;transition:background .12s;}
.navitem:hover{background:var(--chrome-2);color:var(--ink);}
.side-zone.net .navitem{color:var(--net-ink);}
.side-zone.net .navitem:hover{background:var(--net-hover);}
.navitem.on{background:var(--paper);color:var(--ink);font-weight:500;box-shadow:inset 2px 0 0 var(--accent);}
.side-zone.net .navitem.on{background:var(--net-card);box-shadow:inset 2px 0 0 var(--net-line);}
.navitem .ct{margin-left:auto;font-size:11px;color:var(--ink-3);font-variant-numeric:tabular-nums;}
.side-pub{display:flex;align-items:center;gap:9px;width:100%;padding:5px 8px;border-radius:var(--r-btn);
  color:var(--ink-2);text-align:left;font-size:13px;}
.side-pub:hover{background:var(--chrome-2);color:var(--ink);}
.side-pub .sw{width:8px;height:8px;border-radius:2px;flex:0 0 auto;margin-left:5px;}

.main{flex:1;min-width:0;background:var(--paper);overflow-y:auto;}
.main.net{background:var(--net-bg);}
.netstrip{display:flex;align-items:center;gap:10px;padding:9px 28px;background:var(--net-hover);
  border-bottom:var(--bw) solid var(--net-line);color:var(--net-ink);font-size:12.5px;}
.pane{padding:26px 28px 80px;max-width:1080px;}
.pane.wide{max-width:none;}
.pane.flush{padding:0 0 80px;max-width:none;}

.phead{display:flex;align-items:flex-start;gap:16px;margin-bottom:2px;}
.phead h1{font-size:24px;font-weight:600;letter-spacing:-0.02em;margin:0;}
.psub{color:var(--ink-2);margin:7px 0 24px;max-width:62ch;line-height:1.6;}
.phead-actions{margin-left:auto;display:flex;gap:8px;flex:0 0 auto;}

.btn{display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:var(--r-btn);
  border:var(--bw) solid var(--rule);background:var(--paper);font-size:13px;font-weight:450;
  transition:background .12s,border-color .12s;}
.btn:hover{background:var(--chrome-2);}
.btn.primary{background:var(--accent);border-color:var(--accent);color:var(--on-accent);font-weight:500;}
.btn.primary:hover{background:var(--accent-2);}
.btn.publish{background:var(--publish);border-color:var(--publish);color:#fff;font-weight:500;}
.btn.publish:hover{background:var(--publish);filter:brightness(1.08);}
.main.net .btn.publish{background:var(--publish);border-color:var(--publish);color:#fff;}
.pp.t-bbs .btn.publish{color:#04140B;}
.btn.danger{color:var(--danger);border-color:var(--danger);background:transparent;}
.btn.danger:hover{background:var(--danger-soft);}
.btn.sm{padding:4px 10px;font-size:12.5px;}
.btn.lg{padding:9px 20px;font-size:14px;border-radius:var(--r-lg);font-weight:500;}
.main.net .btn{background:var(--net-card);border-color:var(--net-line);color:var(--net-ink);}
.main.net .btn:hover{background:var(--net-hover);}
.iconbtn{display:flex;align-items:center;justify-content:center;width:27px;height:27px;
  border-radius:var(--r-btn);color:var(--ink-3);}
.iconbtn:hover{background:var(--chrome-2);color:var(--ink);}
.iconbtn.danger:hover{background:var(--danger-soft);color:var(--danger);}

.seg{display:inline-flex;padding:2px;background:var(--chrome-2);border-radius:var(--r-btn);gap:2px;}
.seg button{display:flex;align-items:center;gap:6px;padding:5px 11px;border-radius:var(--r-btn);
  font-size:12.5px;color:var(--ink-2);transition:background .14s,color .14s;}
.seg button.on{background:var(--paper);color:var(--ink);font-weight:500;box-shadow:var(--shadow);}

.rail{position:absolute;left:0;top:0;bottom:0;width:4px;}
.rail-draft{background:var(--accent);}
.rail-published{background:linear-gradient(to right,var(--accent) 0 2px,var(--net-line) 2px 4px);}
.rail-network{background:var(--net-line);}

.rows{border:var(--bw) solid var(--rule);border-radius:var(--r-card);overflow:hidden;background:var(--paper);}
.main.net .rows{border-color:var(--net-line);background:var(--net-card);}
.row{position:relative;display:flex;align-items:center;gap:13px;width:100%;text-align:left;
  padding:13px 16px 13px 20px;border-bottom:var(--bw) solid var(--rule-2);transition:background .12s;}
.row:last-child{border-bottom:none;}
.row:hover{background:var(--hover);}
.main.net .row:hover{background:var(--net-hover);}
.row-body{min-width:0;flex:1;}
.row-title{font-weight:500;letter-spacing:-0.01em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.row-meta{display:flex;align-items:center;gap:7px;margin-top:3px;color:var(--ink-3);font-size:12.5px;}
.row-right{margin-left:auto;display:flex;align-items:center;gap:12px;flex:0 0 auto;}
.row-actions{display:flex;gap:2px;opacity:0;transition:opacity .12s;}
.row:hover .row-actions,.row:focus-within .row-actions{opacity:1;}

.tag{display:inline-flex;align-items:center;gap:5px;padding:2px 8px;border-radius:var(--r-pill);
  font-size:11.5px;font-weight:500;white-space:nowrap;}
.tag-draft{background:var(--accent-soft);color:var(--accent);}
.tag-published{background:var(--chrome-2);color:var(--ink-2);}
.tag-network{background:var(--net-hover);color:var(--net-ink);border:var(--bw) solid var(--net-line);}

.slabel{display:flex;align-items:center;gap:9px;margin:32px 0 11px;font-size:12.5px;font-weight:500;color:var(--ink-2);}
.slabel .ln{flex:1;height:1px;background:var(--rule);}

.reader{background:var(--paper);}
.main.net .reader{background:var(--net-card);}
.previewbar{display:flex;align-items:center;gap:10px;padding:8px 24px;background:var(--chrome);
  border-bottom:var(--bw) solid var(--rule);font-size:12.5px;color:var(--ink-2);}
.previewbar .sp{margin-left:auto;display:flex;align-items:center;gap:8px;}
.urlchip{display:inline-flex;align-items:center;gap:6px;padding:3px 9px;border-radius:var(--r-pill);
  background:var(--paper);border:var(--bw) solid var(--rule);color:var(--ink-2);}
.urlchip:hover{border-color:var(--ink-3);color:var(--ink);}

.cover{height:132px;position:relative;}
.rwrap{max-width:720px;margin:0 auto;padding:0 24px;}

.masthead{margin-top:-38px;position:relative;padding-bottom:26px;border-bottom:var(--bw) solid var(--rule);}
.pubmark{width:64px;height:64px;border-radius:var(--r-mark);display:flex;align-items:center;justify-content:center;
  color:#fff;font-family:var(--font-display);font-size:30px;font-weight:var(--display-w);
  box-shadow:0 0 0 4px var(--paper);margin-bottom:16px;}
.masthead h1{font-family:var(--font-display);font-size:38px;line-height:1.1;font-weight:var(--display-w);
  letter-spacing:var(--display-ls);margin:0 0 10px;}
.masthead p{margin:0 0 18px;font-size:16px;line-height:1.6;color:var(--ink-2);max-width:56ch;}
.mstats{display:flex;align-items:center;gap:16px;color:var(--ink-3);font-size:13px;margin-bottom:18px;}
.mstats b{color:var(--ink);font-weight:600;}
.mactions{display:flex;align-items:center;gap:10px;}

.rtabs{display:flex;gap:4px;border-bottom:var(--bw) solid var(--rule);margin-bottom:8px;}
.rtab{padding:12px;color:var(--ink-2);font-size:13.5px;border-bottom:2px solid transparent;
  margin-bottom:-1px;transition:color .14s,border-color .14s;}
.rtab:hover{color:var(--ink);}
.rtab.on{color:var(--ink);font-weight:500;}
.rtab .ct{color:var(--ink-3);margin-left:5px;font-size:12px;}

.pcard{display:block;width:100%;text-align:left;padding:22px 0;border-bottom:var(--bw) solid var(--rule-2);
  transition:transform .16s ease,background .16s;}
.pcard:hover{transform:translateX(3px);}
.pcard-k{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--ink-3);margin-bottom:7px;}
.pcard h3{font-family:var(--font-display);font-size:22px;line-height:1.25;font-weight:var(--display-w);
  letter-spacing:var(--display-ls);margin:0 0 7px;transition:color .14s;}
.pcard p{margin:0 0 12px;color:var(--ink-2);line-height:1.6;font-size:14.5px;
  display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}
.byline{display:flex;align-items:center;gap:8px;font-size:12.5px;color:var(--ink-3);}
.avstack{display:flex;}
.avstack .av{margin-left:-6px;box-shadow:0 0 0 2px var(--paper);}
.avstack .av:first-child{margin-left:0;}
.pcard.draft{opacity:.62;}

.article{padding:38px 0 0;}
.article .kicker{display:flex;align-items:center;gap:8px;margin-bottom:14px;font-size:13px;font-weight:600;}
.article h1{font-family:var(--font-display);font-size:40px;line-height:1.12;font-weight:var(--display-w);
  letter-spacing:var(--display-ls);margin:0 0 16px;max-width:20ch;}
.article .abyline{display:flex;align-items:center;gap:11px;padding:16px 0;
  border-top:var(--bw) solid var(--rule);border-bottom:var(--bw) solid var(--rule);margin-bottom:30px;}
.abody{font-family:var(--font-read);font-size:19px;line-height:1.68;max-width:64ch;white-space:pre-wrap;}
.afoot{margin-top:44px;padding-top:22px;border-top:var(--bw) solid var(--rule);display:flex;
  align-items:center;gap:12px;flex-wrap:wrap;color:var(--ink-3);font-size:12.5px;}

.av{width:22px;height:22px;border-radius:50%;display:flex;align-items:center;justify-content:center;
  font-size:9.5px;font-weight:600;color:#fff;flex:0 0 auto;}
.av.md{width:34px;height:34px;font-size:12.5px;}
.av.lg{width:78px;height:78px;font-size:27px;font-family:var(--font-display);font-weight:var(--display-w);
  box-shadow:0 0 0 4px var(--paper);}

.profile{margin-top:-40px;position:relative;padding-bottom:24px;border-bottom:var(--bw) solid var(--rule);}
.profile h1{font-family:var(--font-display);font-size:32px;font-weight:var(--display-w);
  letter-spacing:var(--display-ls);margin:16px 0 5px;}
.handle{display:inline-flex;align-items:center;gap:8px;color:var(--ink-3);margin-bottom:14px;}
.verified{display:inline-flex;align-items:center;gap:4px;color:var(--ok);font-size:12px;font-weight:500;}
.profile .bio{margin:0 0 18px;line-height:1.65;color:var(--ink-2);max-width:56ch;font-size:15px;}
.pubchip{display:inline-flex;align-items:center;gap:9px;padding:8px 14px 8px 8px;
  border:var(--bw) solid var(--rule);border-radius:var(--r-card);background:var(--paper);
  transition:border-color .14s,transform .14s;}
.pubchip:hover{border-color:var(--ink-3);transform:translateY(-1px);}
.pubchip .mk{width:30px;height:30px;border-radius:var(--r-btn);display:flex;align-items:center;
  justify-content:center;color:#fff;font-family:var(--font-display);font-weight:var(--display-w);
  font-size:15px;flex:0 0 auto;}

.ed{display:flex;align-items:flex-start;}
.ed-main{flex:1;min-width:0;padding-right:34px;}
.ed-rail{width:278px;flex:0 0 278px;border-left:var(--bw) solid var(--rule);padding-left:24px;position:sticky;top:0;}
.ti{width:100%;border:none;background:none;font-family:var(--font-display);font-size:34px;
  font-weight:var(--display-w);letter-spacing:var(--display-ls);line-height:1.18;padding:0;
  margin-bottom:16px;resize:none;}
.ti::placeholder,.bodyin::placeholder{color:var(--ink-3);opacity:.55;}
.bodyin{width:100%;border:none;background:none;font-family:var(--font-read);font-size:19px;
  line-height:1.68;resize:none;min-height:340px;max-width:64ch;padding:0;}
.field{margin-bottom:20px;}
.field-l{display:block;font-size:12px;font-weight:500;color:var(--ink-3);margin-bottom:7px;}
.inp{width:100%;padding:8px 10px;border:var(--bw) solid var(--rule);border-radius:var(--r-btn);background:var(--paper);}
.inp:focus{border-color:var(--accent);outline:none;}
.chips{display:flex;flex-wrap:wrap;gap:6px;}
.chip{display:inline-flex;align-items:center;gap:7px;padding:4px 6px 4px 4px;border:var(--bw) solid var(--rule);
  border-radius:var(--r-lg);background:var(--paper);font-size:12.5px;}
.chip .x{display:flex;color:var(--ink-3);border-radius:50%;padding:1px;}
.chip .x:hover{color:var(--danger);background:var(--danger-soft);}
.chip.add{border-style:dashed;color:var(--ink-2);padding:5px 11px 5px 9px;}
.chip.add:hover{border-color:var(--accent);color:var(--accent);}

.backdrop{position:fixed;inset:0;z-index:40;}
.pop{position:absolute;z-index:50;background:var(--paper);border:var(--bw) solid var(--rule);
  border-radius:var(--r-card);box-shadow:var(--shadow-lg);width:300px;overflow:hidden;}
.pop-search{display:flex;align-items:center;gap:8px;padding:9px 11px;border-bottom:var(--bw) solid var(--rule);}
.pop-search input{border:none;outline:none;flex:1;background:none;}
.pop-list{max-height:240px;overflow-y:auto;padding:5px;}
.pop-item{display:flex;align-items:center;gap:9px;width:100%;padding:7px 8px;border-radius:var(--r-btn);text-align:left;}
.pop-item:hover{background:var(--chrome-2);}
.pop-item.new{border-top:var(--bw) solid var(--rule);border-radius:0;color:var(--accent);font-weight:500;
  margin-top:5px;padding-top:10px;}
.pop-form{padding:12px;}
.modal-wrap{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;
  background:rgba(10,12,16,.42);padding:20px;}
.modal{background:var(--paper);border-radius:var(--r-card);width:100%;max-width:470px;
  box-shadow:var(--shadow-lg);overflow:hidden;border:var(--bw) solid var(--rule);}
.modal-h{padding:19px 22px 0;font-size:16.5px;font-weight:600;}
.modal-b{padding:10px 22px 18px;color:var(--ink-2);line-height:1.62;}
.modal-f{display:flex;justify-content:flex-end;gap:8px;padding:14px 22px;background:var(--hover);
  border-top:var(--bw) solid var(--rule);}

.quota{height:6px;border-radius:3px;background:var(--chrome-2);overflow:hidden;margin:9px 0 5px;max-width:340px;}
.quota i{display:block;height:100%;background:var(--accent);}
.ftree{display:flex;border:var(--bw) solid var(--rule);border-radius:var(--r-card);overflow:hidden;}
.ftree-l{width:200px;flex:0 0 200px;border-right:var(--bw) solid var(--rule);padding:8px;background:var(--hover);}
.ftree-r{flex:1;min-width:0;}
.frow{display:flex;align-items:center;gap:10px;width:100%;padding:9px 16px;text-align:left;
  border-bottom:var(--bw) solid var(--rule-2);}
.frow:last-child{border-bottom:none;}
.frow:hover{background:var(--hover);}
.fhead{display:flex;gap:10px;padding:9px 16px;border-bottom:var(--bw) solid var(--rule);background:var(--hover);
  color:var(--ink-3);font-size:12px;font-weight:500;}
.sset{border:var(--bw) solid var(--rule);border-radius:var(--r-card);overflow:hidden;margin-bottom:18px;background:var(--paper);}
.sset-h{padding:12px 16px;border-bottom:var(--bw) solid var(--rule);font-weight:600;background:var(--hover);}
.srow{display:flex;align-items:center;gap:20px;padding:15px 16px;border-bottom:var(--bw) solid var(--rule-2);}
.srow:last-child{border-bottom:none;}
.srow-b{flex:1;min-width:0;}
.srow-b p{margin:3px 0 0;color:var(--ink-3);font-size:12.5px;line-height:1.5;max-width:56ch;}
.sw2{width:38px;height:22px;border-radius:12px;background:var(--chrome-2);position:relative;flex:0 0 auto;
  transition:background .15s;border:var(--bw) solid var(--rule);}
.sw2 i{position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:var(--paper);
  box-shadow:0 1px 2px rgba(0,0,0,.25);transition:transform .15s;}
.sw2.on{background:var(--accent);border-color:var(--accent);}
.sw2.on i{transform:translateX(16px);}

.empty{border:var(--bw) dashed var(--rule);border-radius:var(--r-card);padding:36px 24px;text-align:center;}
.empty h3{margin:0 0 6px;font-size:15px;font-weight:600;}
.empty p{margin:0 auto 16px;color:var(--ink-2);max-width:44ch;line-height:1.55;}
.note{display:flex;gap:9px;padding:11px 13px;border:var(--bw) solid var(--rule);
  border-left:3px solid var(--net-line);border-radius:var(--r-btn);background:var(--hover);
  color:var(--ink-2);font-size:12.5px;line-height:1.55;margin-top:14px;}
.vhist{font-size:12.5px;color:var(--ink-2);}
.vhist div{display:flex;gap:10px;padding:5px 0;border-bottom:var(--bw) solid var(--rule-2);}
.vhist div:last-child{border-bottom:none;}

.themerow{display:flex;align-items:center;gap:11px;width:100%;padding:9px 10px;
  border-radius:var(--r-btn);text-align:left;}
.themerow:hover{background:var(--chrome-2);}
.themedots{display:flex;flex:0 0 auto;}
.themedots i{width:14px;height:14px;border-radius:3px;margin-left:-4px;
  box-shadow:0 0 0 1.5px var(--paper);display:block;}
.themedots i:first-child{margin-left:0;}

@media (max-width:920px){
  .side{width:56px;flex:0 0 56px;}
  .side .lbl,.side .ct,.zone-label span,.side-pubs{display:none;}
  .navitem{justify-content:center;}
  .ed{flex-direction:column;}
  .ed-main{padding-right:0;}
  .ed-rail{width:100%;flex:1 1 auto;border-left:none;border-top:var(--bw) solid var(--rule);
    padding-left:0;padding-top:22px;margin-top:28px;position:static;}
  .pane{padding:20px 16px 60px;}
  .masthead h1,.article h1{font-size:30px;}
}
@media (prefers-reduced-motion:reduce){.pp *{transition:none!important;}}
`;

/* ================================================================== */
/*  Data                                                               */
/* ================================================================== */

const uid = (p) => p + '-' + Math.random().toString(36).slice(2, 8);
const hash = () => '0x' + Math.random().toString(16).slice(2, 6) + '…' + Math.random().toString(16).slice(2, 6);

const SEED = {
  identities: [
    { id: 'i1', name: 'Mara Ellison', handle: 'mara.eth', followers: '892', origin: 'local', state: 'published', hash: '0x4c1a…9f02', bio: 'Investigative reporter covering housing and municipal finance. Six years at the Oregonian before that. I file a lot of records requests and I keep the receipts.' },
    { id: 'i2', name: 'Dev Okonkwo', handle: 'devo.eth', followers: '204', origin: 'local', state: 'draft', bio: 'Data desk. Maps, records requests, spreadsheets that bite.' },
    { id: 'i3', name: 'The Ledger Desk', handle: 'ledgerdesk.eth', followers: '1,410', origin: 'local', state: 'published', hash: '0x77b3…21ce', bio: 'Shared byline for collaborative investigations at The Ledger.' },
    { id: 'i4', name: 'Rosa Bandini', handle: 'rbandini.eth', followers: '5,318', origin: 'network', state: 'published', hash: '0x9d40…7a15', bio: 'Reporting on displacement and the coastline across the Adriatic. Based in Trieste.' },
    { id: 'i5', name: 'Kaito Vance', handle: 'kaito.eth', followers: '2,077', origin: 'network', state: 'published', hash: '0x2ef8…b330', bio: 'Freelance. Climate infrastructure, grid failure, and what gets rebuilt.' },
  ],
  publications: [
    { id: 'p1', title: 'The Ledger', ci: 0, slug: 'the-ledger', readers: '1,204', origin: 'local', state: 'published', hash: '0x81aa…4b07', desc: 'Municipal money, followed to the end of the paper trail. Published from Portland, twice a month, whenever the records come back.' },
    { id: 'p2', title: 'Field Notes', ci: 1, slug: 'field-notes', readers: '38', origin: 'local', state: 'draft', desc: 'Loose reporting, published as it happens. Half of this is thinking out loud.' },
    { id: 'p3', title: 'Salt Line', ci: 2, slug: 'salt-line', readers: '9,640', origin: 'network', state: 'published', hash: '0x0b5c…d918', desc: 'Coastal reporting from the Adriatic — water, money, and the towns caught between them.' },
  ],
  posts: [
    { id: 'o1', pub: 'p1', title: 'The bond that built nothing', authors: ['i1'], origin: 'local', state: 'published', version: 4, hash: '0x3fa1…c087', updated: '2 days ago', date: '14 Mar 2026', body: "The county approved forty-one million dollars in 2019 for a transit center that has, as of this month, produced one retaining wall and a fenced lot.\n\nWhat follows is a reconstruction of where the money went, assembled from six years of contractor invoices obtained through public records requests, three of which took a lawsuit to pry loose.\n\nThe short version is that eleven million went to a design firm that produced four rounds of drawings, each one for a smaller building than the last. The final set describes a structure roughly the size of the trailer the project managers were working out of." },
    { id: 'o2', pub: 'p1', title: 'Records request log — Q1', authors: ['i1', 'i2'], origin: 'local', state: 'draft', version: 1, updated: '4 hours ago', date: 'Draft', body: 'A running log of every request filed this quarter, what came back, and what did not.\n\nStill deciding whether to publish the ones that are still pending.' },
    { id: 'o3', pub: 'p2', title: 'Notes from the vacancy hearing', authors: ['i2'], origin: 'local', state: 'draft', version: 1, updated: '11 minutes ago', date: 'Draft', body: "Three hours of testimony. Two people from the assessor's office. Nobody from the developer, which everyone noticed and nobody said out loud." },
    { id: 'o4', pub: 'p1', title: 'What the assessor knew', authors: ['i1', 'i3'], origin: 'local', state: 'published', version: 2, hash: '0x6c22…19ab', updated: '3 weeks ago', date: '21 Feb 2026', body: 'Internal valuations circulated eight months before the sale closed, and they were not close to the number that ended up on the deed.\n\nThe gap is about nine hundred thousand dollars, and the people who signed off on it have offered four different explanations for it.' },
    { id: 'o5', pub: 'p3', title: 'The harbour that moved', authors: ['i4'], origin: 'network', state: 'published', version: 3, hash: '0xa731…5e2d', updated: 'Sealed 12 Mar 2026', date: '12 Mar 2026', body: 'Every winter the town of Cesenatico measures the distance from the church steps to the waterline. In 1994 it was ninety-one metres.\n\nThis January the measurement was taken twice, because the first result was assumed to be an error. It was not an error.\n\nThe town has a plan for this, drafted in 2011, which assumed the change would arrive around 2050. The plan is being read again now, by different people, in a different mood.' },
    { id: 'o6', pub: 'p3', title: 'Substations at sea level', authors: ['i4', 'i5'], origin: 'network', state: 'published', version: 1, hash: '0xc508…8830', updated: 'Sealed 2 Mar 2026', date: '2 Mar 2026', body: 'The grid was designed for a coastline that no longer exists.\n\nSeventeen substations along this stretch sit below the hundred-year flood line as it was drawn in 1978. Under the line as it is drawn today, that number is forty-one.' },
  ],
};

const FILES = {
  '/': [{ n: 'posts', k: 'folder', c: 6 }, { n: 'media', k: 'folder', c: 12 }, { n: 'identities', k: 'folder', c: 3 }, { n: '.seed', k: 'folder', c: 4 }],
  '/posts': [
    { n: 'the-bond-that-built-nothing.md', k: 'doc', s: '38 KB', m: '2 days ago' },
    { n: 'records-request-log-q1.md', k: 'doc', s: '4 KB', m: '4 hours ago' },
    { n: 'notes-vacancy-hearing.md', k: 'doc', s: '2 KB', m: '11 min ago' },
    { n: 'what-the-assessor-knew.md', k: 'doc', s: '21 KB', m: '3 weeks ago' },
  ],
  '/media': [
    { n: 'transit-center-lot.jpg', k: 'img', s: '2.4 MB', m: '2 days ago' },
    { n: 'invoice-scan-014.png', k: 'img', s: '880 KB', m: '5 days ago' },
    { n: 'hearing-audio.m4a', k: 'doc', s: '46 MB', m: '11 min ago' },
  ],
  '/identities': [
    { n: 'mara-ellison.json', k: 'doc', s: '1 KB', m: '1 month ago' },
    { n: 'dev-okonkwo.json', k: 'doc', s: '1 KB', m: '6 days ago' },
    { n: 'the-ledger-desk.json', k: 'doc', s: '1 KB', m: '1 month ago' },
  ],
  '/.seed': [
    { n: 'index.sqlite', k: 'doc', s: '11 MB', m: 'just now' },
    { n: 'pending-attestations.json', k: 'doc', s: '3 KB', m: 'just now' },
    { n: 'keystore.enc', k: 'doc', s: '2 KB', m: '1 month ago' },
  ],
};

/* ================================================================== */
/*  Helpers                                                            */
/* ================================================================== */

const railClass = (it) =>
  it.origin === 'network' ? 'rail rail-network'
    : it.state === 'published' ? 'rail rail-published' : 'rail rail-draft';

const hueOf = (s) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360; return h; };
const initials = (n) => n.split(' ').filter(Boolean).map((w) => w[0]).slice(0, 2).join('');
const readTime = (b) => Math.max(1, Math.round(b.split(/\s+/).length / 200)) + ' min read';
const slugOf = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function usePubColor() {
  const t = useTheme();
  return (p) => (p ? THEMES[t].pubs[p.ci % THEMES[t].pubs.length] : 'var(--accent)');
}

function Avatar({ name, size }) {
  const t = useTheme();
  return (
    <span className={'av' + (size ? ' ' + size : '')} style={{ background: THEMES[t].avatar(hueOf(name)) }}>
      {initials(name)}
    </span>
  );
}

function StateTag({ item }) {
  if (item.origin === 'network') return <span className="tag tag-network"><Lock size={11} strokeWidth={2.2} />From network</span>;
  if (item.state === 'published') return <span className="tag tag-published"><Check size={11} strokeWidth={2.4} />Published</span>;
  return <span className="tag tag-draft">Draft</span>;
}

const Empty = ({ title, body, action }) => <div className="empty"><h3>{title}</h3><p>{body}</p>{action}</div>;

function Modal({ title, children, onClose, footer }) {
  return (
    <div className="modal-wrap" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-h">{title}</div>
        <div className="modal-b">{children}</div>
        <div className="modal-f">{footer}</div>
      </div>
    </div>
  );
}

function Popover({ children, onClose, style }) {
  return (<>
    <div className="backdrop" onClick={onClose} />
    <div className="pop" style={style} onClick={(e) => e.stopPropagation()}>{children}</div>
  </>);
}

const Segmented = ({ value, onChange, options }) => (
  <div className="seg">
    {options.map((o) => (
      <button key={o.v} className={value === o.v ? 'on' : ''} onClick={() => onChange(o.v)}>{o.icon}{o.label}</button>
    ))}
  </div>
);

const Tabs = ({ value, onChange, items }) => (
  <div className="rtabs">
    {items.map((t) => (
      <button key={t.v} className={'rtab' + (value === t.v ? ' on' : '')} onClick={() => onChange(t.v)}
        style={value === t.v ? { borderBottomColor: t.color || 'var(--ink)' } : undefined}>
        {t.label}{t.count != null && <span className="ct">{t.count}</span>}
      </button>
    ))}
  </div>
);

/* ================================================================== */
/*  App                                                                */
/* ================================================================== */

export default function App() {
  const [theme, setTheme] = useState('press');
  const [db, setDb] = useState(SEED);
  const [trash, setTrash] = useState([]);
  const [route, setRoute] = useState({ view: 'publications' });
  const [wallet, setWallet] = useState(null);
  const [modal, setModal] = useState(null);
  const [dir, setDir] = useState('/');
  const [prefs, setPrefs] = useState({ offline: true, autopin: false, telemetry: false });

  const go = (r) => setRoute(r);
  const net = route.view.startsWith('net');

  const post = (id) => db.posts.find((p) => p.id === id);
  const pub = (id) => db.publications.find((p) => p.id === id);
  const ident = (id) => db.identities.find((p) => p.id === id);
  const postsIn = (pid) => db.posts.filter((p) => p.pub === pid);
  const postsBy = (iid) => db.posts.filter((p) => p.authors.includes(iid));
  const pubsOf = (iid) => db.publications.filter((p) => postsIn(p.id).some((o) => o.authors.includes(iid)));

  const patch = (kind, id, next) => setDb((d) => ({ ...d, [kind]: d[kind].map((x) => (x.id === id ? { ...x, ...next } : x)) }));
  const add = (kind, obj) => { setDb((d) => ({ ...d, [kind]: [obj, ...d[kind]] })); return obj; };
  const remove = (kind, id) => {
    const item = db[kind].find((x) => x.id === id);
    setTrash((t) => [{ kind, item, when: 'just now' }, ...t]);
    setDb((d) => ({ ...d, [kind]: d[kind].filter((x) => x.id !== id) }));
  };
  const restore = (i) => {
    const e = trash[i];
    setDb((d) => ({ ...d, [e.kind]: [e.item, ...d[e.kind]] }));
    setTrash((t) => t.filter((_, k) => k !== i));
  };

  const pal = THEMES[theme].pubs;
  const crumbs = useMemo(() => {
    const root = net
      ? { label: 'Network', icon: <Globe size={13} />, to: { view: 'netDiscover' }, net: true }
      : { label: 'Workspace', icon: <Home size={13} />, to: { view: 'publications' } };
    const c = [root];
    const v = route.view;
    const localPubs = db.publications.filter((x) => x.origin === 'local');
    const simple = { publications: 'Publications', posts: 'Posts', identities: 'Identities', files: 'Files', trash: 'Trash', settings: 'Settings', netDiscover: 'Discover' };
    if (simple[v]) c.push({ label: simple[v], to: { view: v } });

    if (v === 'publication' || v === 'netPublication') {
      const p = pub(route.id);
      c.push(net ? { label: 'Discover', to: { view: 'netDiscover' } } : { label: 'Publications', to: { view: 'publications' } });
      c.push({
        label: p ? p.title : '—', swatch: p && pal[p.ci % pal.length], net,
        siblings: !net && localPubs.map((x) => ({ label: x.title, to: { view: 'publication', id: x.id } })),
      });
    }
    if (v === 'post' || v === 'netPost') {
      const p = post(route.id);
      const parent = p && pub(p.pub);
      c.push(net ? { label: 'Discover', to: { view: 'netDiscover' } } : { label: 'Publications', to: { view: 'publications' } });
      if (parent) c.push({
        label: parent.title, swatch: pal[parent.ci % pal.length], net,
        to: { view: net ? 'netPublication' : 'publication', id: parent.id },
        siblings: !net && localPubs.map((x) => ({ label: x.title, to: { view: 'publication', id: x.id } })),
      });
      c.push({
        label: (p && p.title) || 'Untitled', net,
        siblings: (parent ? postsIn(parent.id) : db.posts.filter((x) => x.origin === 'local'))
          .map((x) => ({ label: x.title || 'Untitled', to: { view: net ? 'netPost' : 'post', id: x.id } })),
      });
    }
    if (v === 'identity' || v === 'netIdentity') {
      const p = ident(route.id);
      c.push(net ? { label: 'Discover', to: { view: 'netDiscover' } } : { label: 'Identities', to: { view: 'identities' } });
      c.push({
        label: (p && p.name) || '—', net,
        siblings: !net && db.identities.filter((x) => x.origin === 'local').map((x) => ({ label: x.name, to: { view: 'identity', id: x.id } })),
      });
    }
    if (v === 'files' && dir !== '/') dir.split('/').filter(Boolean).forEach((s) => c.push({ label: s, mono: true }));
    return c;
  }, [route, db, dir, net, theme]);

  const shared = { db, go, add, patch, remove, setModal, pub, post, ident, postsIn, postsBy, pubsOf, wallet };

  return (
    <ThemeCtx.Provider value={theme}>
      <div className={'pp t-' + theme}>
        <style>{STYLES}</style>

        <div className="topbar">
          <div className="wordmark"><span className="wm-dot" />Perma<em>Press</em></div>
          <Breadcrumbs crumbs={crumbs} go={go} />
          <ThemePicker theme={theme} setTheme={setTheme} />
          <Connect wallet={wallet} setWallet={setWallet} identities={db.identities.filter((i) => i.origin === 'local')} />
        </div>

        <div className="shell">
          <Sidebar route={route} go={go} db={db} trashCount={trash.length} setDir={setDir} />
          <div className={'main' + (net ? ' net' : '')}>
            {net && (
              <div className="netstrip">
                <Lock size={13} />
                <span>Published by someone else. You can read it and save a copy — you can't change it.</span>
              </div>
            )}
            {route.view === 'publications' && <PublicationsView {...shared} />}
            {route.view === 'publication' && <PublicationPage {...shared} p={pub(route.id)} />}
            {route.view === 'netPublication' && <PublicationPage {...shared} p={pub(route.id)} net />}
            {route.view === 'posts' && <PostsView {...shared} />}
            {route.view === 'post' && <PostEditor {...shared} p={post(route.id)} />}
            {route.view === 'netPost' && <NetPostPage {...shared} p={post(route.id)} />}
            {route.view === 'identities' && <IdentitiesView {...shared} />}
            {route.view === 'identity' && <IdentityPage {...shared} p={ident(route.id)} />}
            {route.view === 'netIdentity' && <IdentityPage {...shared} p={ident(route.id)} net />}
            {route.view === 'netDiscover' && <DiscoverView {...shared} />}
            {route.view === 'files' && <FilesView dir={dir} setDir={setDir} />}
            {route.view === 'trash' && <TrashView {...{ trash, restore, setTrash, setModal }} />}
            {route.view === 'settings' && <SettingsView {...{ prefs, setPrefs, wallet, setWallet, theme, setTheme }} />}
          </div>
        </div>
        {modal}
      </div>
    </ThemeCtx.Provider>
  );
}

/* ================================================================== */
/*  Chrome                                                             */
/* ================================================================== */

function ThemePicker({ theme, setTheme }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ position: 'relative' }}>
      <button className="iconbtn" title="Theme" onClick={() => setOpen(!open)}
        style={{ width: 30, height: 30 }}><Palette size={16} /></button>
      {open && (
        <Popover onClose={() => setOpen(false)} style={{ top: 36, right: 0, left: 'auto', width: 268 }}>
          <div className="pop-list">
            {Object.entries(THEMES).map(([k, t]) => (
              <button key={k} className="themerow" onClick={() => { setTheme(k); setOpen(false); }}>
                <span className="themedots">{t.dots.map((d, i) => <i key={i} style={{ background: d }} />)}</span>
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: 'block', fontWeight: 500 }}>{t.name}</span>
                  <span style={{ display: 'block', color: 'var(--ink-3)', fontSize: 12, lineHeight: 1.4 }}>{t.blurb}</span>
                </span>
                {theme === k && <Check size={14} style={{ marginLeft: 'auto', flex: '0 0 auto' }} />}
              </button>
            ))}
          </div>
        </Popover>
      )}
    </div>
  );
}

function Breadcrumbs({ crumbs, go }) {
  const [open, setOpen] = useState(null);
  return (
    <div className="crumbs">
      {crumbs.map((c, i) => {
        const last = i === crumbs.length - 1;
        return (
          <React.Fragment key={i}>
            {i > 0 && <ChevronRight size={13} className="crumb-sep" />}
            <button className={'crumb' + (last ? ' is-last' : '') + (c.net ? ' net' : '')}
              onClick={() => c.to && go(c.to)} disabled={!c.to}>
              {c.icon}
              {c.swatch && <span className="crumb-swatch" style={{ background: c.swatch }} />}
              <span className={c.mono ? 'mono' : ''}>{c.label}</span>
            </button>
            {c.siblings && c.siblings.length > 1 && (
              <div style={{ position: 'relative' }}>
                <button className="crumb-sib" aria-label="Switch" onClick={() => setOpen(open === i ? null : i)}>
                  <ChevronDown size={12} />
                </button>
                {open === i && (
                  <Popover onClose={() => setOpen(null)} style={{ top: 26, left: -8, width: 252 }}>
                    <div className="pop-list">
                      {c.siblings.map((s, k) => (
                        <button key={k} className="pop-item" onClick={() => { go(s.to); setOpen(null); }}>
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.label}</span>
                          {s.label === c.label && <Check size={13} style={{ marginLeft: 'auto', flex: '0 0 auto' }} />}
                        </button>
                      ))}
                    </div>
                  </Popover>
                )}
              </div>
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}

function Connect({ wallet, setWallet, identities }) {
  const [open, setOpen] = useState(false);
  if (!wallet) return <button className="connect" onClick={() => setWallet('0x8f42…3a12')}><Wallet size={14} />Connect wallet</button>;
  return (
    <div style={{ position: 'relative' }}>
      <button className="connect linked" onClick={() => setOpen(!open)}>
        <span className="dot-ok" /><span className="mono">{wallet}</span><ChevronDown size={13} />
      </button>
      {open && (
        <Popover onClose={() => setOpen(false)} style={{ top: 34, right: 0, left: 'auto' }}>
          <div style={{ padding: '11px 13px', borderBottom: '1px solid var(--rule)' }}>
            <div style={{ fontSize: 12, color: 'var(--ink-3)', marginBottom: 3 }}>Signing as</div>
            <div className="mono" style={{ fontSize: 13 }}>{wallet}</div>
          </div>
          <div className="pop-list">
            <div style={{ fontSize: 12, color: 'var(--ink-3)', padding: '4px 8px' }}>Identities on this wallet</div>
            {identities.map((i) => (
              <div key={i.id} className="pop-item" style={{ cursor: 'default' }}>
                <Avatar name={i.name} /><span>{i.name}</span>
                <span className="mono" style={{ marginLeft: 'auto', color: 'var(--ink-3)' }}>{i.handle}</span>
              </div>
            ))}
          </div>
          <div style={{ padding: 8, borderTop: '1px solid var(--rule)' }}>
            <button className="btn sm" style={{ width: '100%', justifyContent: 'center' }}
              onClick={() => { setWallet(null); setOpen(false); }}>Disconnect</button>
          </div>
        </Popover>
      )}
    </div>
  );
}

function Sidebar({ route, go, db, trashCount, setDir }) {
  const on = (...v) => v.includes(route.view);
  const color = usePubColor();
  const localCount = (k) => db[k].filter((x) => x.origin === 'local').length;
  const myPubs = db.publications.filter((p) => p.origin === 'local');
  return (
    <nav className="side">
      <div className="side-zone">
        <div className="zone-label"><span>Your workspace</span></div>
        <button className={'navitem' + (on('publications', 'publication') ? ' on' : '')} onClick={() => go({ view: 'publications' })}>
          <BookOpen size={15} /><span className="lbl">Publications</span><span className="ct">{localCount('publications')}</span>
        </button>
        <div className="side-pubs">
          {myPubs.map((p) => (
            <button key={p.id} className="side-pub" onClick={() => go({ view: 'publication', id: p.id })}>
              <span className="sw" style={{ background: color(p) }} />
              <span className="lbl" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.title}</span>
            </button>
          ))}
        </div>
        <button className={'navitem' + (on('posts', 'post') ? ' on' : '')} onClick={() => go({ view: 'posts' })} style={{ marginTop: 4 }}>
          <FileText size={15} /><span className="lbl">Posts</span><span className="ct">{localCount('posts')}</span>
        </button>
        <button className={'navitem' + (on('identities', 'identity') ? ' on' : '')} onClick={() => go({ view: 'identities' })}>
          <Users size={15} /><span className="lbl">Identities</span><span className="ct">{localCount('identities')}</span>
        </button>
        <button className={'navitem' + (on('files') ? ' on' : '')} onClick={() => { setDir('/'); go({ view: 'files' }); }}>
          <FolderOpen size={15} /><span className="lbl">Files</span>
        </button>
      </div>
      <div className="side-zone net">
        <div className="zone-label"><Globe size={12} /><span>Network</span></div>
        <button className={'navitem' + (on('netDiscover', 'netPost', 'netPublication', 'netIdentity') ? ' on' : '')}
          onClick={() => go({ view: 'netDiscover' })}>
          <Search size={15} /><span className="lbl">Discover</span>
        </button>
      </div>
      <div className="side-zone util">
        <button className={'navitem' + (on('trash') ? ' on' : '')} onClick={() => go({ view: 'trash' })}>
          <Trash2 size={15} /><span className="lbl">Trash</span>{trashCount > 0 && <span className="ct">{trashCount}</span>}
        </button>
        <button className={'navitem' + (on('settings') ? ' on' : '')} onClick={() => go({ view: 'settings' })}>
          <Settings size={15} /><span className="lbl">Settings</span>
        </button>
      </div>
    </nav>
  );
}

/* ================================================================== */
/*  Reader pieces                                                      */
/* ================================================================== */

const PreviewBar = ({ url, right }) => (
  <div className="previewbar">
    <Eye size={13} />
    <span>This is the page anyone sees, signed in or not.</span>
    <div className="sp">
      <button className="urlchip mono"><Link2 size={12} />{url}</button>
      {right}
    </div>
  </div>
);

function PostCard({ o, db, color, onClick, showDraft }) {
  const authors = o.authors.map((i) => db.identities.find((x) => x.id === i)).filter(Boolean);
  const [hover, setHover] = useState(false);
  return (
    <button className={'pcard' + (o.state === 'draft' && showDraft ? ' draft' : '')} onClick={onClick}
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      <div className="pcard-k">
        <span>{o.date}</span><span>·</span><span>{readTime(o.body)}</span>
        {o.state === 'draft' && showDraft && <><span>·</span><span className="tag tag-draft">Draft</span></>}
      </div>
      <h3 style={hover ? { color } : undefined}>{o.title || 'Untitled'}</h3>
      <p>{o.body}</p>
      <div className="byline">
        <span className="avstack">{authors.map((a) => <Avatar key={a.id} name={a.name} />)}</span>
        <span>{authors.map((a) => a.name).join(', ') || 'No author yet'}</span>
      </div>
    </button>
  );
}

/* ================================================================== */
/*  Publication page                                                   */
/* ================================================================== */

function PublicationPage({ p, db, go, add, patch, remove, postsIn, net }) {
  const [mode, setMode] = useState('reader');
  const [tab, setTab] = useState('posts');
  const [newOpen, setNewOpen] = useState(false);
  const t = useTheme();
  const color = usePubColor();
  if (!p) return <div className="pane"><Empty title="Publication not found" body="It may have been moved to Trash." /></div>;

  const c = color(p);
  const posts = postsIn(p.id);
  const published = posts.filter((o) => o.state === 'published');
  const writers = [...new Set(posts.flatMap((o) => o.authors))].map((i) => db.identities.find((x) => x.id === i)).filter(Boolean);
  const url = 'permapress.xyz/' + (p.slug || slugOf(p.title));
  const openPost = (o) => go({ view: net ? 'netPost' : 'post', id: o.id });
  const switcher = (
    <Segmented value={mode} onChange={setMode}
      options={[{ v: 'reader', label: 'Reader view', icon: <Eye size={13} /> }, { v: 'manage', label: 'Manage', icon: <Pencil size={13} /> }]} />
  );

  const createPost = (title) => {
    const o = { id: uid('o'), pub: p.id, title, authors: [], origin: 'local', state: 'draft', version: 1, updated: 'just now', date: 'Draft', body: '' };
    add('posts', o); setNewOpen(false); go({ view: 'post', id: o.id });
  };

  if (mode === 'manage' && !net) {
    return (
      <div className="pane">
        <div className="phead">
          <div><h1>{p.title}</h1></div>
          <div className="phead-actions" style={{ position: 'relative' }}>
            {switcher}
            <button className="btn primary" onClick={() => setNewOpen(true)}><Plus size={14} />New post</button>
            {newOpen && <InlineCreate label="Post title" placeholder="Untitled post" onCancel={() => setNewOpen(false)} onCreate={createPost} />}
          </div>
        </div>
        <p className="psub">Drafts live here and nowhere else. Nothing on this screen is visible at {url} until you publish it.</p>

        <div className="field" style={{ maxWidth: 460 }}>
          <label className="field-l">Publication name</label>
          <input className="inp" value={p.title} onChange={(e) => patch('publications', p.id, { title: e.target.value })} />
        </div>
        <div className="field" style={{ maxWidth: 560 }}>
          <label className="field-l">Description</label>
          <textarea className="inp" rows={3} style={{ resize: 'vertical' }} value={p.desc}
            onChange={(e) => patch('publications', p.id, { desc: e.target.value })} />
        </div>
        <div className="field">
          <label className="field-l">Accent colour</label>
          <div style={{ display: 'flex', gap: 8 }}>
            {THEMES[t].pubs.map((hex, i) => (
              <button key={i} aria-label={'Colour ' + (i + 1)} onClick={() => patch('publications', p.id, { ci: i })}
                style={{
                  width: 30, height: 30, borderRadius: 'var(--r-btn)', background: hex,
                  boxShadow: p.ci === i ? '0 0 0 2px var(--paper),0 0 0 4px ' + hex : 'none',
                }} />
            ))}
          </div>
        </div>

        <div className="slabel">All posts <div className="ln" /></div>
        {posts.length === 0
          ? <Empty title="Nothing here yet" body="Start a post and it will show up in this publication."
            action={<button className="btn primary" onClick={() => setNewOpen(true)}><Plus size={14} />New post</button>} />
          : <div className="rows">
            {posts.map((o) => (
              <button key={o.id} className="row" onClick={() => go({ view: 'post', id: o.id })}>
                <span className={railClass(o)} />
                <div className="row-body">
                  <div className="row-title">{o.title || 'Untitled'}</div>
                  <div className="row-meta">
                    <span>{o.authors.map((i) => (db.identities.find((x) => x.id === i) || {}).name).filter(Boolean).join(', ') || 'No author'}</span>
                    <span>·</span><span>{o.updated}</span>
                  </div>
                </div>
                <div className="row-right">
                  <StateTag item={o} />
                  <div className="row-actions">
                    <span role="button" tabIndex={0} className="iconbtn danger" title="Move to Trash"
                      onClick={(e) => { e.stopPropagation(); remove('posts', o.id); }}><Trash2 size={14} /></span>
                  </div>
                </div>
              </button>
            ))}
          </div>}

        <button className="btn danger" style={{ marginTop: 20 }}
          onClick={() => { remove('publications', p.id); go({ view: 'publications' }); }}>
          <Trash2 size={14} />Move publication to Trash
        </button>
      </div>
    );
  }

  return (
    <div className="pane flush">
      <div className="reader">
        {!net && <PreviewBar url={url} right={switcher} />}
        <div className="cover" style={{ background: `linear-gradient(115deg,${c} 0%,${c}D9 48%,${c}8C 100%)` }} />
        <div className="rwrap">
          <div className="masthead">
            <div className="pubmark" style={{ background: c }}>{p.title[0]}</div>
            <h1>{p.title}</h1>
            <p>{p.desc}</p>
            <div className="mstats">
              <span><b>{p.readers}</b> readers</span>
              <span><b>{published.length}</b> published</span>
              <span><b>{writers.length}</b> {writers.length === 1 ? 'writer' : 'writers'}</span>
            </div>
            <div className="mactions">
              <button className="btn lg" style={{ background: c, borderColor: c, color: '#fff', fontWeight: 500 }}>Subscribe</button>
              <button className="btn lg"><Link2 size={14} />Copy link</button>
            </div>
          </div>

          <Tabs value={tab} onChange={setTab} items={[
            { v: 'posts', label: 'Posts', count: net ? posts.length : published.length, color: c },
            { v: 'writers', label: 'Writers', count: writers.length, color: c },
            { v: 'about', label: 'About', color: c },
          ]} />

          {tab === 'posts' && (
            (net ? posts : published).length === 0
              ? <div style={{ padding: '30px 0' }}>
                <Empty title="Nothing published yet"
                  body={'Readers who land on ' + url + ' see an empty publication. Publish a post to fill it.'}
                  action={<button className="btn primary" onClick={() => setMode('manage')}><Pencil size={14} />Go to Manage</button>} />
              </div>
              : (net ? posts : published).map((o) => (
                <PostCard key={o.id} o={o} db={db} color={c} onClick={() => openPost(o)} />
              ))
          )}

          {tab === 'writers' && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, padding: '22px 0' }}>
              {writers.map((w) => (
                <button key={w.id} className="pubchip"
                  onClick={() => go({ view: w.origin === 'network' ? 'netIdentity' : 'identity', id: w.id })}>
                  <Avatar name={w.name} size="md" />
                  <span style={{ textAlign: 'left' }}>
                    <span style={{ display: 'block', fontWeight: 500 }}>{w.name}</span>
                    <span className="mono" style={{ color: 'var(--ink-3)' }}>{w.handle}</span>
                  </span>
                </button>
              ))}
            </div>
          )}

          {tab === 'about' && (
            <div style={{ padding: '24px 0', maxWidth: '58ch', lineHeight: 1.7, color: 'var(--ink-2)' }}>
              <p>{p.desc}</p>
              <div className="afoot" style={{ marginTop: 26 }}>
                <Lock size={13} />
                <span>Every post here is stored on IPFS and Arweave and indexed on Ethereum.</span>
                {p.hash && <span className="mono">{p.hash}</span>}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ================================================================== */
/*  Identity page                                                      */
/* ================================================================== */

function IdentityPage({ p, db, go, patch, remove, postsBy, pubsOf, net, setModal }) {
  const [mode, setMode] = useState('profile');
  const [tab, setTab] = useState('posts');
  const t = useTheme();
  const color = usePubColor();
  if (!p) return <div className="pane"><Empty title="Identity not found" body="It may have been moved to Trash." /></div>;

  const mine = postsBy(p.id);
  const published = mine.filter((o) => o.state === 'published');
  const pubs = pubsOf(p.id);
  const url = 'permapress.xyz/@' + p.handle.replace('.eth', '');
  const switcher = (
    <Segmented value={mode} onChange={setMode}
      options={[{ v: 'profile', label: 'Public profile', icon: <Eye size={13} /> }, { v: 'edit', label: 'Edit', icon: <Pencil size={13} /> }]} />
  );

  if (mode === 'edit' && !net) {
    return (
      <div className="pane" style={{ maxWidth: 660 }}>
        <div className="phead">
          <div><h1>{p.name}</h1></div>
          <div className="phead-actions">{switcher}</div>
        </div>
        <p className="psub">Everything on this screen is public the moment you attest the identity. There is no private half.</p>
        <div className="field">
          <label className="field-l">Display name</label>
          <input className="inp" value={p.name} onChange={(e) => patch('identities', p.id, { name: e.target.value })} />
        </div>
        <div className="field">
          <label className="field-l">Handle</label>
          <input className="inp mono" value={p.handle} onChange={(e) => patch('identities', p.id, { handle: e.target.value })} />
        </div>
        <div className="field">
          <label className="field-l">Bio</label>
          <textarea className="inp" rows={4} style={{ resize: 'vertical' }} value={p.bio}
            placeholder="Appears under the byline on every post signed with this identity."
            onChange={(e) => patch('identities', p.id, { bio: e.target.value })} />
        </div>
        {p.state === 'published'
          ? <div className="note"><BadgeCheck size={15} style={{ flex: '0 0 auto', color: 'var(--ok)' }} />
            <span>Attested on Ethereum as <span className="mono">{p.hash}</span>. Edits update your local copy; attest again to update the public record.</span></div>
          : <button className="btn publish" onClick={() => setModal(
            <Modal title="Attest this identity" onClose={() => setModal(null)}
              footer={<><button className="btn" onClick={() => setModal(null)}>Cancel</button>
                <button className="btn publish" onClick={() => { patch('identities', p.id, { state: 'published', hash: hash() }); setModal(null); }}>Attest on Ethereum</button></>}>
              This links {p.name} to your wallet with an onchain attestation, so readers can verify that posts
              signed with this identity really came from you. Until then it works fine locally, but the byline
              can't be checked by anyone.
            </Modal>
          )}><BadgeCheck size={14} />Attest on Ethereum</button>}
        <div style={{ marginTop: 26 }}>
          <button className="btn danger" onClick={() => { remove('identities', p.id); go({ view: 'identities' }); }}>
            <Trash2 size={14} />Move to Trash
          </button>
        </div>
      </div>
    );
  }

  const h = hueOf(p.name);
  const a1 = THEMES[t].avatar(h);
  const a2 = THEMES[t].avatar((h + 40) % 360);
  return (
    <div className="pane flush">
      <div className="reader">
        {!net && <PreviewBar url={url} right={switcher} />}
        <div className="cover" style={{ height: 116, background: `linear-gradient(115deg,${a1} 0%,${a2} 100%)` }} />
        <div className="rwrap">
          <div className="profile">
            <Avatar name={p.name} size="lg" />
            <h1>{p.name}</h1>
            <div className="handle">
              <span className="mono">{p.handle}</span>
              {p.state === 'published'
                ? <span className="verified"><BadgeCheck size={14} />Verified onchain</span>
                : <span className="tag tag-draft">Not attested yet</span>}
            </div>
            <p className="bio">{p.bio || 'No bio yet.'}</p>
            <div className="mstats">
              <span><b>{p.followers}</b> followers</span>
              <span><b>{net ? mine.length : published.length}</b> posts</span>
              <span><b>{pubs.length}</b> {pubs.length === 1 ? 'publication' : 'publications'}</span>
            </div>
            <div className="mactions">
              <button className="btn lg primary">Follow</button>
              <button className="btn lg"><Link2 size={14} />Copy link</button>
            </div>
          </div>

          <Tabs value={tab} onChange={setTab} items={[
            { v: 'posts', label: 'Posts', count: net ? mine.length : published.length },
            { v: 'pubs', label: 'Publications', count: pubs.length },
            { v: 'about', label: 'About' },
          ]} />

          {tab === 'posts' && (
            (net ? mine : published).length === 0
              ? <div style={{ padding: '28px 0' }}>
                <Empty title="Nothing published under this name yet"
                  body="Once a post signed with this identity goes to the network, it shows up here for everyone." />
              </div>
              : (net ? mine : published).map((o) => {
                const parent = db.publications.find((x) => x.id === o.pub);
                const pc = color(parent);
                return (
                  <div key={o.id}>
                    {parent && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginTop: 20, fontSize: 12.5, color: pc, fontWeight: 600 }}>
                        <span style={{ width: 8, height: 8, borderRadius: 2, background: pc }} />{parent.title}
                      </div>
                    )}
                    <PostCard o={o} db={db} color={pc}
                      onClick={() => go({ view: o.origin === 'network' ? 'netPost' : 'post', id: o.id })} />
                  </div>
                );
              })
          )}

          {tab === 'pubs' && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, padding: '22px 0' }}>
              {pubs.map((x) => (
                <button key={x.id} className="pubchip"
                  onClick={() => go({ view: x.origin === 'network' ? 'netPublication' : 'publication', id: x.id })}>
                  <span className="mk" style={{ background: color(x) }}>{x.title[0]}</span>
                  <span style={{ textAlign: 'left' }}>
                    <span style={{ display: 'block', fontWeight: 500 }}>{x.title}</span>
                    <span style={{ color: 'var(--ink-3)', fontSize: 12.5 }}>{x.readers} readers</span>
                  </span>
                </button>
              ))}
              {pubs.length === 0 && <div style={{ color: 'var(--ink-3)', padding: '12px 0' }}>Not writing for any publication yet.</div>}
            </div>
          )}

          {tab === 'about' && (
            <div style={{ padding: '24px 0', maxWidth: '58ch', lineHeight: 1.7, color: 'var(--ink-2)' }}>
              <p>{p.bio || 'No bio yet.'}</p>
              <div className="afoot" style={{ marginTop: 24 }}>
                {p.state === 'published'
                  ? <><BadgeCheck size={13} style={{ color: 'var(--ok)' }} /><span>Attested on Ethereum</span><span className="mono">{p.hash}</span></>
                  : <><AlertTriangle size={13} /><span>This identity has no onchain attestation, so bylines signed with it can't be verified.</span></>}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ================================================================== */
/*  Article                                                            */
/* ================================================================== */

function NetPostPage({ p, db, go, setModal }) {
  const color = usePubColor();
  if (!p) return <div className="pane"><Empty title="Not found" body="This post isn't in the index." /></div>;
  const parent = db.publications.find((x) => x.id === p.pub);
  const c = color(parent);
  const authors = p.authors.map((i) => db.identities.find((x) => x.id === i)).filter(Boolean);
  return (
    <div className="pane flush">
      <div className="reader">
        <div className="rwrap">
          <article className="article">
            {parent && (
              <button className="kicker" style={{ color: c }} onClick={() => go({ view: 'netPublication', id: parent.id })}>
                <span style={{ width: 9, height: 9, borderRadius: 2, background: c }} />{parent.title}
              </button>
            )}
            <h1>{p.title}</h1>
            <div className="abyline">
              <span className="avstack">{authors.map((a) => <Avatar key={a.id} name={a.name} size="md" />)}</span>
              <span>
                <span style={{ display: 'block' }}>
                  {authors.map((a, i) => (
                    <React.Fragment key={a.id}>
                      {i > 0 && ', '}
                      <button style={{ fontWeight: 600 }} onClick={() => go({ view: 'netIdentity', id: a.id })}>{a.name}</button>
                    </React.Fragment>
                  ))}
                </span>
                <span style={{ color: 'var(--ink-3)', fontSize: 12.5 }}>{p.date} · {readTime(p.body)}</span>
              </span>
              <button className="btn sm" style={{ marginLeft: 'auto' }}
                onClick={() => setModal(
                  <Modal title="Save a copy to your workspace" onClose={() => setModal(null)}
                    footer={<><button className="btn" onClick={() => setModal(null)}>Cancel</button>
                      <button className="btn primary" onClick={() => setModal(null)}>Save copy</button></>}>
                    This copies the text into your workspace as a new draft, with the original seed recorded as its
                    source. The version on the network is unchanged — nothing you do here can alter it.
                  </Modal>
                )}><Copy size={13} />Save a copy</button>
            </div>
            <div className="abody">{p.body}</div>
            <div className="afoot">
              <Lock size={13} /><span>Version {p.version}, sealed on the network</span>
              <span className="mono">{p.hash}</span><span>IPFS · Arweave · Ethereum</span>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}

/* ================================================================== */
/*  Workspace lists                                                    */
/* ================================================================== */

function InlineCreate({ label, placeholder, onCreate, onCancel }) {
  const [v, setV] = useState('');
  const ref = useRef(null);
  useEffect(() => { ref.current && ref.current.focus(); }, []);
  return (
    <Popover onClose={onCancel} style={{ top: 38, right: 0, left: 'auto', width: 300 }}>
      <div className="pop-form">
        <label className="field-l">{label}</label>
        <input ref={ref} className="inp" placeholder={placeholder} value={v} onChange={(e) => setV(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && v.trim()) onCreate(v.trim()); }} />
        <div style={{ display: 'flex', gap: 8, marginTop: 12, justifyContent: 'flex-end' }}>
          <button className="btn sm" onClick={onCancel}>Cancel</button>
          <button className="btn sm primary" disabled={!v.trim()} onClick={() => v.trim() && onCreate(v.trim())}>Create</button>
        </div>
      </div>
    </Popover>
  );
}

function PublicationsView({ db, go, remove, add, postsIn }) {
  const mine = db.publications.filter((p) => p.origin === 'local');
  const following = db.publications.filter((p) => p.origin === 'network');
  const [newOpen, setNewOpen] = useState(false);
  const color = usePubColor();
  const create = (title) => {
    const p = { id: uid('p'), title, desc: '', origin: 'local', state: 'draft', readers: '0', slug: slugOf(title), ci: Math.floor(Math.random() * 6) };
    add('publications', p); setNewOpen(false); go({ view: 'publication', id: p.id });
  };
  const Mark = ({ p }) => (
    <span className="pubmark" style={{
      background: color(p), width: 34, height: 34, borderRadius: 'var(--r-btn)',
      fontSize: 16, boxShadow: 'none', margin: 0,
    }}>{p.title[0]}</span>
  );
  return (
    <div className="pane">
      <div className="phead">
        <div><h1>Publications</h1></div>
        <div className="phead-actions" style={{ position: 'relative' }}>
          <button className="btn primary" onClick={() => setNewOpen(true)}><Plus size={14} />New publication</button>
          {newOpen && <InlineCreate label="Publication title" placeholder="Untitled publication" onCancel={() => setNewOpen(false)} onCreate={create} />}
        </div>
      </div>
      <p className="psub">Each one is a real page on the web with its own address. Open it to see what readers see.</p>
      <div className="rows">
        {mine.map((p) => (
          <button key={p.id} className="row" onClick={() => go({ view: 'publication', id: p.id })}>
            <span className={railClass(p)} /><Mark p={p} />
            <div className="row-body">
              <div className="row-title">{p.title}</div>
              <div className="row-meta">
                <span className="mono">permapress.xyz/{p.slug || slugOf(p.title)}</span>
                <span>·</span><span>{postsIn(p.id).length} posts</span>
                <span>·</span><span>{p.readers} readers</span>
              </div>
            </div>
            <div className="row-right">
              <StateTag item={p} />
              <div className="row-actions">
                <span role="button" tabIndex={0} className="iconbtn danger" title="Move to Trash"
                  onClick={(e) => { e.stopPropagation(); remove('publications', p.id); }}><Trash2 size={14} /></span>
              </div>
            </div>
          </button>
        ))}
      </div>
      <div className="slabel"><Globe size={13} />Following on the network<div className="ln" /></div>
      <div className="rows">
        {following.map((p) => (
          <button key={p.id} className="row" onClick={() => go({ view: 'netPublication', id: p.id })}>
            <span className={railClass(p)} /><Mark p={p} />
            <div className="row-body">
              <div className="row-title">{p.title}</div>
              <div className="row-meta"><span>{p.readers} readers</span><span>·</span><span className="mono">{p.hash}</span></div>
            </div>
            <div className="row-right"><StateTag item={p} /></div>
          </button>
        ))}
      </div>
    </div>
  );
}

function PostsView({ db, go, remove, add, pub }) {
  const mine = db.posts.filter((p) => p.origin === 'local');
  const [newOpen, setNewOpen] = useState(false);
  const color = usePubColor();
  const create = (title) => {
    const o = { id: uid('o'), pub: null, title, authors: [], origin: 'local', state: 'draft', version: 1, updated: 'just now', date: 'Draft', body: '' };
    add('posts', o); setNewOpen(false); go({ view: 'post', id: o.id });
  };
  return (
    <div className="pane">
      <div className="phead">
        <div><h1>Posts</h1></div>
        <div className="phead-actions" style={{ position: 'relative' }}>
          <button className="btn primary" onClick={() => setNewOpen(true)}><Plus size={14} />New post</button>
          {newOpen && <InlineCreate label="Post title" placeholder="Untitled post" onCancel={() => setNewOpen(false)} onCreate={create} />}
        </div>
      </div>
      <p className="psub">Every post you've started, across all publications.</p>
      <div className="rows">
        {mine.map((o) => {
          const parent = pub(o.pub);
          const c = color(parent);
          return (
            <button key={o.id} className="row" onClick={() => go({ view: 'post', id: o.id })}>
              <span className={railClass(o)} />
              <div className="row-body">
                <div className="row-title">{o.title || 'Untitled'}</div>
                <div className="row-meta">
                  {parent
                    ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: c, fontWeight: 600 }}>
                      <span style={{ width: 7, height: 7, borderRadius: 2, background: c }} />{parent.title}
                    </span>
                    : <span>Unfiled</span>}
                  <span>·</span>
                  <span>{o.authors.map((i) => (db.identities.find((x) => x.id === i) || {}).name).filter(Boolean).join(', ') || 'No author'}</span>
                  <span>·</span><span>{o.updated}</span>
                </div>
              </div>
              <div className="row-right">
                <StateTag item={o} />
                <div className="row-actions">
                  <span role="button" tabIndex={0} className="iconbtn danger" title="Move to Trash"
                    onClick={(e) => { e.stopPropagation(); remove('posts', o.id); }}><Trash2 size={14} /></span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function IdentitiesView({ db, go, remove, add, postsBy }) {
  const mine = db.identities.filter((p) => p.origin === 'local');
  const seen = db.identities.filter((p) => p.origin === 'network');
  const [newOpen, setNewOpen] = useState(false);
  const create = (name) => {
    const i = { id: uid('i'), name, handle: slugOf(name) + '.eth', bio: '', followers: '0', origin: 'local', state: 'draft' };
    add('identities', i); setNewOpen(false); go({ view: 'identity', id: i.id });
  };
  const Row = ({ i, net }) => (
    <button className="row" onClick={() => go({ view: net ? 'netIdentity' : 'identity', id: i.id })}>
      <span className={railClass(i)} />
      <Avatar name={i.name} size="md" />
      <div className="row-body">
        <div className="row-title">{i.name}</div>
        <div className="row-meta">
          <span className="mono">{i.handle}</span><span>·</span>
          <span>{postsBy(i.id).length} posts</span><span>·</span><span>{i.followers} followers</span>
        </div>
      </div>
      <div className="row-right">
        {i.state === 'published' && !net && <span className="verified"><BadgeCheck size={13} />Verified</span>}
        <StateTag item={i} />
        {!net && <div className="row-actions">
          <span role="button" tabIndex={0} className="iconbtn danger" title="Move to Trash"
            onClick={(e) => { e.stopPropagation(); remove('identities', i.id); }}><Trash2 size={14} /></span>
        </div>}
      </div>
    </button>
  );
  return (
    <div className="pane">
      <div className="phead">
        <div><h1>Identities</h1></div>
        <div className="phead-actions" style={{ position: 'relative' }}>
          <button className="btn primary" onClick={() => setNewOpen(true)}><Plus size={14} />New identity</button>
          {newOpen && <InlineCreate label="Display name" placeholder="e.g. Mara Ellison" onCancel={() => setNewOpen(false)} onCreate={create} />}
        </div>
      </div>
      <p className="psub">The names you publish under. Each one has a public profile readers can follow — a real name, a desk byline, a pseudonym.</p>
      <div className="rows">{mine.map((i) => <Row key={i.id} i={i} />)}</div>
      <div className="slabel"><Globe size={13} />Writers you've encountered<div className="ln" /></div>
      <div className="rows">{seen.map((i) => <Row key={i.id} i={i} net />)}</div>
    </div>
  );
}

/* ================================================================== */
/*  Post editor                                                        */
/* ================================================================== */

function PostEditor({ p, db, patch, add, go, setModal, remove }) {
  const [mode, setMode] = useState('write');
  const [authorOpen, setAuthorOpen] = useState(false);
  const [pubOpen, setPubOpen] = useState(false);
  const color = usePubColor();
  if (!p) return <div className="pane"><Empty title="Post not found" body="It may have been moved to Trash." /></div>;

  const authors = p.authors.map((i) => db.identities.find((x) => x.id === i)).filter(Boolean);
  const parent = db.publications.find((x) => x.id === p.pub);
  const c = color(parent);
  const url = 'permapress.xyz/' + (parent ? (parent.slug || slugOf(parent.title)) : 'unfiled') + '/' + slugOf(p.title || 'untitled');

  const publish = () => setModal(
    <Modal title="Publish to the network" onClose={() => setModal(null)}
      footer={<><button className="btn" onClick={() => setModal(null)}>Cancel</button>
        <button className="btn publish" onClick={() => {
          patch('posts', p.id, { state: 'published', hash: hash(), updated: 'just now', date: '1 Apr 2026' });
          setModal(null);
        }}>Publish version {p.version}</button></>}>
      This writes version {p.version} to IPFS and Arweave and records it on Ethereum. Once it lands, that version
      is permanent — you can publish corrections as new versions, but you can't take this one back.
      {authors.length === 0 && (
        <div className="note" style={{ borderLeftColor: 'var(--danger)' }}>
          <AlertTriangle size={15} style={{ flex: '0 0 auto', color: 'var(--danger)' }} />
          <span>This post has no author. Add an identity first, or the byline will be blank forever.</span>
        </div>
      )}
    </Modal>
  );

  const switcher = (
    <Segmented value={mode} onChange={setMode}
      options={[{ v: 'write', label: 'Write', icon: <Pencil size={13} /> }, { v: 'preview', label: 'Preview', icon: <Eye size={13} /> }]} />
  );

  if (mode === 'preview') {
    return (
      <div className="pane flush">
        <div className="reader">
          <PreviewBar url={url} right={switcher} />
          <div className="rwrap">
            <article className="article">
              {parent && (
                <div className="kicker" style={{ color: c }}>
                  <span style={{ width: 9, height: 9, borderRadius: 2, background: c }} />{parent.title}
                </div>
              )}
              <h1>{p.title || 'Untitled'}</h1>
              <div className="abyline">
                <span className="avstack">{authors.map((a) => <Avatar key={a.id} name={a.name} size="md" />)}</span>
                <span>
                  <span style={{ display: 'block', fontWeight: 600 }}>{authors.map((a) => a.name).join(', ') || 'No author yet'}</span>
                  <span style={{ color: 'var(--ink-3)', fontSize: 12.5 }}>{p.date} · {readTime(p.body || ' ')}</span>
                </span>
              </div>
              <div className="abody">{p.body || 'Nothing written yet.'}</div>
              {p.state !== 'published' && (
                <div className="afoot">
                  <Sparkles size={13} /><span>Not published. This page doesn't exist for anyone else yet.</span>
                </div>
              )}
            </article>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pane wide">
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 18 }}>{switcher}</div>
      <div className="ed">
        <div className="ed-main">
          <textarea className="ti" rows={1} value={p.title} placeholder="Untitled post"
            onChange={(e) => patch('posts', p.id, { title: e.target.value, updated: 'just now' })} />
          <textarea className="bodyin" value={p.body} placeholder="Start writing. Everything saves to this device as you type."
            onChange={(e) => patch('posts', p.id, { body: e.target.value, updated: 'just now' })} />
        </div>

        <aside className="ed-rail">
          <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 22 }}>
            <StateTag item={p} />
            <span style={{ color: 'var(--ink-3)', fontSize: 12.5 }}>Saved {p.updated}</span>
          </div>

          <div className="field">
            <label className="field-l">Publication</label>
            <div style={{ position: 'relative' }}>
              <button className="btn sm" style={{ width: '100%', justifyContent: 'space-between' }} onClick={() => setPubOpen(true)}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  {parent && <span style={{ width: 8, height: 8, borderRadius: 2, background: c }} />}
                  {parent ? parent.title : 'Unfiled'}
                </span>
                <ChevronDown size={13} />
              </button>
              {pubOpen && (
                <PickerPopover onClose={() => setPubOpen(false)}
                  items={db.publications.filter((x) => x.origin === 'local').map((x) => ({ id: x.id, label: x.title, color: color(x) }))}
                  onPick={(id) => { patch('posts', p.id, { pub: id }); setPubOpen(false); }}
                  newLabel="Create a publication" newFieldLabel="Publication title"
                  onCreate={(title) => {
                    const np = { id: uid('p'), title, desc: '', origin: 'local', state: 'draft', readers: '0', slug: slugOf(title), ci: 3 };
                    add('publications', np); patch('posts', p.id, { pub: np.id }); setPubOpen(false);
                  }} />
              )}
            </div>
          </div>

          <div className="field">
            <label className="field-l">Authors</label>
            <div className="chips">
              {authors.map((a) => (
                <span key={a.id} className="chip">
                  <Avatar name={a.name} />{a.name}
                  <button className="x" aria-label={'Remove ' + a.name}
                    onClick={() => patch('posts', p.id, { authors: p.authors.filter((x) => x !== a.id) })}><X size={12} /></button>
                </span>
              ))}
              <div style={{ position: 'relative' }}>
                <button className="chip add" onClick={() => setAuthorOpen(true)}><Plus size={12} />Add author</button>
                {authorOpen && (
                  <PickerPopover onClose={() => setAuthorOpen(false)}
                    items={db.identities.filter((x) => x.origin === 'local' && !p.authors.includes(x.id))
                      .map((x) => ({ id: x.id, label: x.name, sub: x.handle }))}
                    onPick={(id) => { patch('posts', p.id, { authors: [...p.authors, id] }); setAuthorOpen(false); }}
                    newLabel="Create an identity" newFieldLabel="Display name"
                    onCreate={(name) => {
                      const ni = { id: uid('i'), name, handle: slugOf(name) + '.eth', bio: '', followers: '0', origin: 'local', state: 'draft' };
                      add('identities', ni);
                      patch('posts', p.id, { authors: [...p.authors, ni.id] });
                      setAuthorOpen(false);
                    }} />
                )}
              </div>
            </div>
          </div>

          {p.state === 'published' && (
            <div className="field">
              <label className="field-l">Versions on the network</label>
              <div className="vhist">
                {Array.from({ length: p.version }, (_, k) => p.version - k).map((v) => (
                  <div key={v}><span className="mono">v{v}</span>
                    <span className="mono" style={{ color: 'var(--ink-3)' }}>{v === p.version ? p.hash : hash()}</span></div>
                ))}
              </div>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 26 }}>
            {p.state === 'published'
              ? <button className="btn publish" onClick={() => { patch('posts', p.id, { version: p.version + 1 }); publish(); }}>
                Publish version {p.version + 1}</button>
              : <button className="btn publish" onClick={publish}><Globe size={14} />Publish to network</button>}
            <button className="btn danger" onClick={() => { remove('posts', p.id); go({ view: 'posts' }); }}>
              <Trash2 size={14} />Move to Trash</button>
          </div>

          {p.state === 'published' && (
            <div className="note"><History size={15} style={{ flex: '0 0 auto' }} />
              <span>You're editing a working copy. Version {p.version} stays on the network exactly as published until you publish a new one.</span></div>
          )}
        </aside>
      </div>
    </div>
  );
}

function PickerPopover({ items, onPick, onCreate, onClose, newLabel, newFieldLabel }) {
  const [q, setQ] = useState('');
  const [mode, setMode] = useState('list');
  const [v, setV] = useState('');
  const ref = useRef(null);
  useEffect(() => { ref.current && ref.current.focus(); }, [mode]);
  const shown = items.filter((i) => i.label.toLowerCase().includes(q.toLowerCase()));
  return (
    <Popover onClose={onClose} style={{ top: 30, left: 0 }}>
      {mode === 'list' ? (
        <>
          <div className="pop-search">
            <Search size={14} style={{ color: 'var(--ink-3)' }} />
            <input ref={ref} placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="pop-list">
            {shown.map((i) => (
              <button key={i.id} className="pop-item" onClick={() => onPick(i.id)}>
                {i.color
                  ? <span style={{ width: 20, height: 20, borderRadius: 'var(--r-btn)', background: i.color, flex: '0 0 auto' }} />
                  : <Avatar name={i.label} />}
                <span>{i.label}</span>
                {i.sub && <span className="mono" style={{ marginLeft: 'auto', color: 'var(--ink-3)' }}>{i.sub}</span>}
              </button>
            ))}
            {shown.length === 0 && <div style={{ padding: '10px 8px', color: 'var(--ink-3)' }}>Nothing matches “{q}”.</div>}
            <button className="pop-item new" onClick={() => { setV(q); setMode('new'); }}><Plus size={14} />{newLabel}</button>
          </div>
        </>
      ) : (
        <div className="pop-form">
          <label className="field-l">{newFieldLabel}</label>
          <input ref={ref} className="inp" value={v} onChange={(e) => setV(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && v.trim()) onCreate(v.trim()); }} />
          <div style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 8, lineHeight: 1.5 }}>
            Created as a draft in your workspace. You can fill in the rest later.
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 12, justifyContent: 'flex-end' }}>
            <button className="btn sm" onClick={() => setMode('list')}><ArrowLeft size={13} />Back</button>
            <button className="btn sm primary" disabled={!v.trim()} onClick={() => v.trim() && onCreate(v.trim())}>Create and add</button>
          </div>
        </div>
      )}
    </Popover>
  );
}

/* ================================================================== */
/*  Discover                                                           */
/* ================================================================== */

function DiscoverView({ db, go }) {
  const posts = db.posts.filter((p) => p.origin === 'network');
  const pubs = db.publications.filter((p) => p.origin === 'network');
  const writers = db.identities.filter((p) => p.origin === 'network');
  const color = usePubColor();
  return (
    <div className="pane">
      <div className="phead"><div><h1>Discover</h1></div></div>
      <p className="psub">Anything written to Seed Protocol, by anyone, in any client. PermaPress shows you one
        curated slice of it — point the app at a different index in Settings.</p>

      <div className="slabel">Publications<div className="ln" /></div>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        {pubs.map((p) => (
          <button key={p.id} className="pubchip" style={{ padding: 14, width: 300, alignItems: 'flex-start', gap: 12 }}
            onClick={() => go({ view: 'netPublication', id: p.id })}>
            <span className="mk" style={{ background: color(p), width: 40, height: 40, fontSize: 20 }}>{p.title[0]}</span>
            <span style={{ textAlign: 'left', minWidth: 0 }}>
              <span style={{ display: 'block', fontWeight: 600, marginBottom: 3 }}>{p.title}</span>
              <span style={{ display: 'block', color: 'var(--net-ink-2)', fontSize: 12.5 }}>{p.readers} readers</span>
            </span>
          </button>
        ))}
      </div>

      <div className="slabel">Recent posts<div className="ln" /></div>
      <div className="rows">
        {posts.map((o) => {
          const parent = db.publications.find((x) => x.id === o.pub);
          return (
            <button key={o.id} className="row" onClick={() => go({ view: 'netPost', id: o.id })}>
              <span className={railClass(o)} />
              <div className="row-body">
                <div className="row-title">{o.title}</div>
                <div className="row-meta">
                  {parent && <span style={{ color: color(parent), fontWeight: 600 }}>{parent.title}</span>}
                  <span>·</span>
                  <span>{o.authors.map((i) => (db.identities.find((x) => x.id === i) || {}).name).filter(Boolean).join(', ')}</span>
                  <span>·</span><span>{o.date}</span>
                </div>
              </div>
              <div className="row-right"><span className="mono">v{o.version}</span></div>
            </button>
          );
        })}
      </div>

      <div className="slabel">Writers<div className="ln" /></div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        {writers.map((w) => (
          <button key={w.id} className="pubchip" onClick={() => go({ view: 'netIdentity', id: w.id })}>
            <Avatar name={w.name} size="md" />
            <span style={{ textAlign: 'left' }}>
              <span style={{ display: 'block', fontWeight: 600 }}>{w.name}</span>
              <span style={{ color: 'var(--net-ink-2)', fontSize: 12.5 }}>{w.followers} followers</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ================================================================== */
/*  Files, Trash, Settings                                             */
/* ================================================================== */

function FilesView({ dir, setDir }) {
  const items = FILES[dir] || [];
  return (
    <div className="pane">
      <div className="phead"><div><h1>Files</h1></div></div>
      <p className="psub">Everything PermaPress keeps in this browser's origin-private file system. Drafts, media,
        and the local index — readable by this app on this device only.</p>
      <div style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--ink-2)' }}>
          <HardDrive size={14} /><span>142 MB used of 2 GB</span>
        </div>
        <div className="quota"><i style={{ width: '7%' }} /></div>
        <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>Clearing site data in your browser erases all of this. Published versions stay on the network.</div>
      </div>
      <div className="ftree">
        <div className="ftree-l">
          {Object.keys(FILES).map((d) => (
            <button key={d} className={'navitem' + (dir === d ? ' on' : '')} onClick={() => setDir(d)}>
              <FolderOpen size={14} /><span className="mono">{d === '/' ? '/' : d.slice(1)}</span>
            </button>
          ))}
        </div>
        <div className="ftree-r">
          <div className="fhead"><span style={{ flex: 1 }}>Name</span><span style={{ width: 90 }}>Size</span><span style={{ width: 100 }}>Modified</span></div>
          {items.map((f) => (
            <button key={f.n} className="frow" onClick={() => f.k === 'folder' && setDir('/' + f.n)}>
              {f.k === 'folder' ? <FolderOpen size={15} style={{ color: 'var(--ink-3)' }} />
                : f.k === 'img' ? <Image size={15} style={{ color: 'var(--ink-3)' }} />
                  : <File size={15} style={{ color: 'var(--ink-3)' }} />}
              <span className="mono" style={{ flex: 1, textAlign: 'left' }}>{f.n}</span>
              <span className="mono" style={{ width: 90, color: 'var(--ink-3)' }}>{f.k === 'folder' ? f.c + ' items' : f.s}</span>
              <span style={{ width: 100, color: 'var(--ink-3)', fontSize: 12.5 }}>{f.m || '—'}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function TrashView({ trash, restore, setTrash, setModal }) {
  const label = { publications: 'Publication', posts: 'Post', identities: 'Identity' };
  return (
    <div className="pane">
      <div className="phead"><div><h1>Trash</h1></div></div>
      <p className="psub">Items stay here until you empty the Trash. Restoring puts them back exactly where they were.</p>
      {trash.length === 0
        ? <Empty title="Trash is empty" body="Anything you delete from your workspace lands here first." />
        : <>
          <div className="rows">
            {trash.map((e, i) => (
              <div key={i} className="row" style={{ cursor: 'default' }}>
                <span className={railClass(e.item)} />
                <div className="row-body">
                  <div className="row-title">{e.item.title || e.item.name}</div>
                  <div className="row-meta"><span>{label[e.kind]}</span><span>·</span><span>Deleted {e.when}</span></div>
                </div>
                <div className="row-right"><button className="btn sm" onClick={() => restore(i)}><RotateCcw size={13} />Restore</button></div>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 18 }}>
            <button className="btn danger" onClick={() => setModal(
              <Modal title="Empty the Trash" onClose={() => setModal(null)}
                footer={<><button className="btn" onClick={() => setModal(null)}>Cancel</button>
                  <button className="btn danger" onClick={() => { setTrash([]); setModal(null); }}>Empty Trash</button></>}>
                This deletes {trash.length} {trash.length === 1 ? 'item' : 'items'} from this device for good.
                <div className="note"><Lock size={15} style={{ flex: '0 0 auto' }} />
                  <span>Anything already published stays on the network. Emptying the Trash removes your local copy — it does not unpublish, and it can't.</span></div>
              </Modal>
            )}><Trash2 size={14} />Empty Trash</button>
          </div>
        </>}
    </div>
  );
}

function SettingsView({ prefs, setPrefs, wallet, setWallet, theme, setTheme }) {
  const T = ({ k }) => (
    <button className={'sw2' + (prefs[k] ? ' on' : '')} role="switch" aria-checked={prefs[k]}
      onClick={() => setPrefs({ ...prefs, [k]: !prefs[k] })}><i /></button>
  );
  return (
    <div className="pane" style={{ maxWidth: 760 }}>
      <div className="phead"><div><h1>Settings</h1></div></div>
      <p className="psub">PermaPress runs on your device by default. Everything that leaves it is listed here.</p>

      <div className="sset">
        <div className="sset-h">Appearance</div>
        {Object.entries(THEMES).map(([k, t]) => (
          <div className="srow" key={k}>
            <span className="themedots">{t.dots.map((d, i) => <i key={i} style={{ background: d }} />)}</span>
            <div className="srow-b"><div>{t.name}</div><p>{t.blurb}</p></div>
            {theme === k
              ? <span className="tag tag-published"><Check size={11} strokeWidth={2.4} />In use</span>
              : <button className="btn" onClick={() => setTheme(k)}>Use</button>}
          </div>
        ))}
      </div>

      <div className="sset">
        <div className="sset-h">Wallet</div>
        <div className="srow">
          <div className="srow-b">
            <div>{wallet ? 'Connected' : 'Not connected'}</div>
            <p>{wallet ? 'Used to sign identity attestations and publish onchain.' : 'You can write and store posts without a wallet. You need one to publish.'}</p>
          </div>
          {wallet ? <button className="btn" onClick={() => setWallet(null)}>Disconnect</button>
            : <button className="btn primary" onClick={() => setWallet('0x8f42…3a12')}><Wallet size={14} />Connect wallet</button>}
        </div>
      </div>

      <div className="sset">
        <div className="sset-h">Publishing</div>
        <div className="srow">
          <div className="srow-b"><div>Work offline first</div><p>Keep drafts on this device and only reach the network when you publish.</p></div>
          <T k="offline" />
        </div>
        <div className="srow">
          <div className="srow-b"><div>Pin published posts to your own IPFS node</div><p>Adds redundancy beyond the default storage providers.</p></div>
          <T k="autopin" />
        </div>
        <div className="srow">
          <div className="srow-b"><div>Index source</div><p>Where Discover pulls network content from. Point this anywhere that speaks Seed Protocol.</p></div>
          <input className="inp mono" style={{ width: 240 }} defaultValue="index.seedprotocol.io" />
        </div>
      </div>

      <div className="sset">
        <div className="sset-h">Storage</div>
        <div className="srow">
          <div className="srow-b"><div>Local files</div><p>142 MB in this browser's origin-private file system.</p></div>
          <button className="btn">Open Files</button>
        </div>
        <div className="srow">
          <div className="srow-b"><div>Export workspace</div><p>Download every draft, identity, and media file as a folder you can move to another device.</p></div>
          <button className="btn">Export</button>
        </div>
      </div>

      <div className="sset">
        <div className="sset-h">Privacy</div>
        <div className="srow">
          <div className="srow-b"><div>Send anonymous usage data</div><p>Off by default. PermaPress doesn't phone home unless a feature can't work without it.</p></div>
          <T k="telemetry" />
        </div>
      </div>
    </div>
  );
}