import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  BookOpen, FileText, Users, FolderOpen, Trash2, Settings, Globe, Plus,
  ChevronRight, ChevronDown, Wallet, Search, RotateCcw, Lock, X, Check,
  HardDrive, File, Image, Home, Copy, History, AlertTriangle, ArrowLeft,
  Eye, Pencil, Link2, Menu
} from 'lucide-react';

/* ================================================================== */
/*  Imprint tokens                                                     */
/* ================================================================== */

const PUB_COLORS = ['#0D7E57', '#C81E5A', '#5A45D6', '#A8620E', '#3F5414', '#4E4B45'];

/* ================================================================== */
/*  Styles                                                             */
/* ================================================================== */

const STYLES = `
@import url('https://cdn.jsdelivr.net/npm/@fontsource-variable/geist@5/index.min.css');
@import url('https://cdn.jsdelivr.net/npm/@fontsource-variable/geist-mono@5/index.min.css');

.pp{
  --paper:#FFFFFF; --rule:#EFF3F4; --wash:#F7F9F9;
  --ink:#0F1419; --ink-2:#536471; --ink-3:#6A7783; --line:#7F8D9A;
  --seal:#0F6FDE; --seal-soft:#E9F1FD;
  --danger:#B3261E; --danger-soft:#FBE9E7;
  --r-pill:9999px; --r-media:16px; --r-slot:10px; --r-btn:8px; --r-card:8px; --bw:1px;
  --row-h:62px; --slot:40px; --seal-min:15px;
  --font-ui:'Geist Variable','Geist',-apple-system,'Segoe UI',sans-serif;
  --font-mono:'Geist Mono Variable','Geist Mono',ui-monospace,monospace;
  font-family:var(--font-ui);font-size:14.5px;color:var(--ink);background:var(--paper);
  height:100vh;display:flex;flex-direction:column;overflow:hidden;-webkit-font-smoothing:antialiased;
}
.pp *{box-sizing:border-box;}
.pp button{font:inherit;color:inherit;background:none;border:none;cursor:pointer;}
.pp input,.pp textarea{font:inherit;color:inherit;}
.pp :focus-visible{outline:2px solid var(--seal);outline-offset:2px;}
.mono{font-family:var(--font-mono);font-size:12px;letter-spacing:-0.01em;font-variant-numeric:tabular-nums;}

.topbar{height:52px;flex:0 0 52px;display:flex;align-items:center;gap:12px;padding:0 16px;
  background:var(--paper);border-bottom:var(--bw) solid var(--rule);z-index:20;}
.menu-btn{display:none;align-items:center;justify-content:center;width:36px;height:36px;border-radius:var(--r-btn);color:var(--ink-2);}
.menu-btn:hover{background:var(--wash);color:var(--ink);}
.wordmark{display:flex;align-items:center;gap:8px;font-weight:700;font-size:15px;letter-spacing:-0.02em;padding-right:12px;
  border-right:var(--bw) solid var(--rule);height:100%;flex:0 0 auto;}
.wm-dot{width:9px;height:9px;border-radius:2px;background:var(--ink);}

.crumbs{display:flex;align-items:center;gap:1px;flex:1;min-width:0;overflow:hidden;}
.crumb{display:flex;align-items:center;gap:6px;padding:5px 8px;border-radius:var(--r-btn);color:var(--ink-2);
  white-space:nowrap;max-width:240px;transition:background .12s,color .12s;}
.crumb:hover{background:var(--wash);color:var(--ink);}
.crumb span{overflow:hidden;text-overflow:ellipsis;}
.crumb.is-last{color:var(--ink);font-weight:500;cursor:default;}
.crumb.is-last:hover{background:none;}
.crumb-sep{color:var(--ink-3);flex:0 0 auto;opacity:.7;}
.crumb-sib{display:flex;align-items:center;padding:5px 2px;border-radius:var(--r-btn);color:var(--ink-3);}
.crumb-sib:hover{background:var(--wash);color:var(--ink);}
.crumb-swatch{width:8px;height:8px;border-radius:2px;flex:0 0 auto;}

.connect{display:flex;align-items:center;gap:7px;padding:6px 12px;border:var(--bw) solid var(--ink);
  border-radius:var(--r-pill);font-weight:500;font-size:13px;transition:background .14s,color .14s;}
.connect:hover{background:var(--ink);color:var(--paper);}
.connect.linked{border-color:var(--line);background:var(--paper);font-weight:400;}
.connect.linked:hover{background:var(--wash);color:var(--ink);}

.shell{flex:1;display:flex;min-height:0;}
.side{width:240px;flex:0 0 240px;background:var(--paper);border-right:var(--bw) solid var(--rule);
  display:flex;flex-direction:column;overflow-y:auto;}
.side-zone{padding:14px 12px 16px;}
.side-zone.net{background:var(--wash);border-top:var(--bw) solid var(--rule);
  border-bottom:var(--bw) solid var(--rule);margin-top:6px;}
.side-zone.util{margin-top:auto;padding-top:10px;padding-bottom:12px;}
.zone-label{display:flex;align-items:center;gap:6px;padding:0 8px 8px;font-size:11.5px;font-weight:500;color:var(--ink-3);}
.navitem{display:flex;align-items:center;gap:9px;width:100%;padding:7px 10px;border-radius:var(--r-btn);
  color:var(--ink-2);text-align:left;transition:background .12s;}
.navitem:hover{background:var(--wash);color:var(--ink);}
.navitem.on{background:var(--wash);color:var(--ink);font-weight:600;}
.navitem .ct{margin-left:auto;font-size:11px;color:var(--ink-3);font-variant-numeric:tabular-nums;}
.side-pub{display:flex;align-items:center;gap:9px;width:100%;padding:5px 10px;border-radius:var(--r-btn);
  color:var(--ink-2);text-align:left;font-size:13px;}
.side-pub:hover{background:var(--wash);color:var(--ink);}
.side-pub .sw{width:8px;height:8px;border-radius:2px;flex:0 0 auto;margin-left:5px;}

.main{flex:1;min-width:0;background:var(--paper);overflow-y:auto;}
.netstrip{display:flex;align-items:center;gap:10px;padding:9px 28px;background:var(--wash);
  border-bottom:var(--bw) solid var(--rule);color:var(--ink-2);font-size:12.5px;}
.pane{padding:28px 32px 80px;max-width:1080px;}
.pane.wide{max-width:none;}
.pane.flush{padding:0 0 80px;max-width:none;}

.phead{display:flex;align-items:flex-start;gap:16px;margin-bottom:2px;}
.phead h1{font-size:28px;font-weight:800;letter-spacing:-0.028em;margin:0;}
.psub{color:var(--ink-2);margin:7px 0 24px;max-width:62ch;line-height:1.6;}
.phead-actions{margin-left:auto;display:flex;gap:8px;flex:0 0 auto;}

.btn{display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:var(--r-pill);
  border:var(--bw) solid var(--line);background:var(--paper);font-size:13px;font-weight:500;
  transition:background .12s,border-color .12s;}
.btn:hover{background:var(--wash);}
.btn.primary{background:var(--ink);border-color:var(--ink);color:var(--paper);font-weight:600;}
.btn.primary:hover{background:#272C30;}
.btn.outline{border-color:var(--line);}
.btn.danger{color:var(--danger);border-color:var(--danger);background:transparent;}
.btn.danger:hover{background:var(--danger-soft);}
.btn.sm{padding:4px 10px;font-size:12.5px;}
.btn.lg{padding:9px 20px;font-size:14px;border-radius:var(--r-pill);font-weight:600;}
.iconbtn{display:flex;align-items:center;justify-content:center;width:27px;height:27px;
  border-radius:var(--r-btn);color:var(--ink-3);}
.iconbtn:hover{background:var(--wash);color:var(--ink);}
.iconbtn.danger:hover{background:var(--danger-soft);color:var(--danger);}

.seg{display:inline-flex;padding:2px;background:var(--wash);border-radius:var(--r-btn);gap:2px;}
.seg button{display:flex;align-items:center;gap:6px;padding:5px 11px;border-radius:var(--r-btn);
  font-size:12.5px;color:var(--ink-2);transition:background .14s,color .14s;}
.seg button.on{background:var(--paper);color:var(--ink);font-weight:600;}

.irow{display:flex;align-items:center;gap:13px;width:100%;min-height:var(--row-h);text-align:left;
  padding:11px 16px 11px 20px;border-bottom:var(--bw) solid var(--rule);transition:background .12s;}
.irow:last-child{border-bottom:none;}
.irow:hover{background:var(--wash);}
.irow-body{min-width:0;flex:1;}
.irow-title{font-weight:700;letter-spacing:-0.008em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:15px;}
.irow-meta{display:flex;align-items:center;gap:7px;margin-top:3px;color:var(--ink-3);font-size:12.5px;flex-wrap:wrap;}
.irow-right{margin-left:auto;display:flex;align-items:center;gap:10px;flex:0 0 auto;}
.irow-actions{display:flex;gap:2px;opacity:0;transition:opacity .12s;}
.irow:hover .irow-actions,.irow:focus-within .irow-actions{opacity:1;}
.irow-slot{flex:0 0 var(--slot);width:var(--slot);height:var(--slot);}

.imark{display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;flex:0 0 auto;
  background:var(--pub, #4E4B45);overflow:hidden;}
.imark.pub,.imark.post{width:var(--slot);height:var(--slot);border-radius:var(--r-slot);font-size:17px;}
.imark.identity{width:var(--slot);height:var(--slot);border-radius:50%;font-size:13px;}
.imark.media{width:var(--slot);height:var(--slot);border-radius:var(--r-media);}
.imark.sm{width:34px;height:34px;font-size:12px;}
.imark.lg{width:64px;height:64px;font-size:28px;border-radius:14px;}
.imark.identity.lg{border-radius:50%;}

.name-row{display:inline-flex;align-items:center;gap:6px;min-width:0;}
.seal{display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;color:var(--seal);}
.seal svg{display:block;}

.stag{display:inline-flex;align-items:center;gap:5px;padding:3px 10px;border-radius:var(--r-pill);
  font-size:11.5px;font-weight:600;white-space:nowrap;}
.stag-draft{background:var(--rule);color:var(--ink-2);}
.stag-sealed{background:var(--seal-soft);color:var(--ink);}
.stag-live{background:var(--seal-soft);color:var(--ink);}
.stag-fact{color:var(--ink-3);font-size:12.5px;font-weight:500;}
.act-pill{display:inline-flex;align-items:center;padding:5px 12px;border-radius:var(--r-pill);
  border:var(--bw) solid var(--line);background:var(--paper);font-size:12.5px;font-weight:600;
  color:var(--ink);transition:background .12s;}
.act-pill:hover{background:var(--wash);}

.slabel{display:flex;align-items:center;gap:9px;margin:32px 0 11px;font-size:12.5px;font-weight:600;color:var(--ink-2);}
.slabel .ln{flex:1;height:1px;background:var(--rule);}

.reader{background:var(--paper);}
.previewbar{display:flex;align-items:center;gap:10px;padding:8px 24px;background:var(--wash);
  border-bottom:var(--bw) solid var(--rule);font-size:12.5px;color:var(--ink-2);}
.previewbar .sp{margin-left:auto;display:flex;align-items:center;gap:8px;}
.urlchip{display:inline-flex;align-items:center;gap:6px;padding:3px 9px;border-radius:var(--r-pill);
  background:var(--paper);border:var(--bw) solid var(--line);color:var(--ink-2);}
.urlchip:hover{border-color:var(--ink-3);color:var(--ink);}

.cover{height:0;}
.rwrap{max-width:720px;margin:0 auto;padding:0 24px;}
.masthead{margin-top:24px;position:relative;padding-bottom:26px;border-bottom:var(--bw) solid var(--rule);}
.masthead h1{font-size:31px;line-height:1.1;font-weight:800;letter-spacing:-0.028em;margin:0 0 10px;}
.masthead p{margin:0 0 18px;font-size:16px;line-height:1.6;color:var(--ink-2);max-width:56ch;}
.mstats{display:flex;align-items:center;gap:16px;color:var(--ink-3);font-size:13px;margin-bottom:18px;}
.mstats b{color:var(--ink);font-weight:600;}
.mactions{display:flex;align-items:center;gap:10px;}

.rtabs{display:flex;gap:4px;border-bottom:var(--bw) solid var(--rule);margin-bottom:8px;}
.rtab{padding:12px;color:var(--ink-2);font-size:13.5px;border-bottom:2px solid transparent;
  margin-bottom:-1px;transition:color .14s,border-color .14s;}
.rtab:hover{color:var(--ink);}
.rtab.on{color:var(--ink);font-weight:600;border-bottom-color:var(--ink);}
.rtab .ct{color:var(--ink-3);margin-left:5px;font-size:12px;}

.pcard{display:block;width:100%;text-align:left;padding:20px 0;border-bottom:var(--bw) solid var(--rule);}
.pcard-k{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--ink-3);margin-bottom:7px;}
.pcard h3{font-size:17px;line-height:1.25;font-weight:700;letter-spacing:-0.008em;margin:0 0 7px;}
.pcard p{margin:0 0 12px;color:var(--ink-2);line-height:1.6;font-size:14.5px;
  display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}
.pcard-media{width:100%;aspect-ratio:16/9;border-radius:var(--r-media);background:var(--wash);margin-bottom:14px;object-fit:cover;}
.byline{display:flex;align-items:center;gap:8px;font-size:12.5px;color:var(--ink-3);}
.avstack{display:flex;}
.avstack .imark.identity{margin-left:-6px;box-shadow:0 0 0 2px var(--paper);}
.avstack .imark.identity:first-child{margin-left:0;}

.article{padding:38px 0 0;}
.article .kicker{display:flex;align-items:center;gap:8px;margin-bottom:14px;font-size:13px;font-weight:600;}
.article h1{font-size:31px;line-height:1.12;font-weight:800;letter-spacing:-0.028em;margin:0 0 16px;max-width:20ch;}
.article .abyline{display:flex;align-items:center;gap:11px;padding:16px 0;
  border-top:var(--bw) solid var(--rule);border-bottom:var(--bw) solid var(--rule);margin-bottom:30px;}
.abody{font-size:17px;line-height:1.55;max-width:64ch;white-space:pre-wrap;}
.afoot{margin-top:44px;padding-top:22px;border-top:var(--bw) solid var(--rule);display:flex;
  align-items:center;gap:12px;flex-wrap:wrap;color:var(--ink-3);font-size:12.5px;}

.profile{margin-top:24px;position:relative;padding-bottom:24px;border-bottom:var(--bw) solid var(--rule);}
.profile h1{font-size:32px;font-weight:800;letter-spacing:-0.028em;margin:16px 0 5px;}
.handle{display:inline-flex;align-items:center;gap:8px;color:var(--ink-3);margin-bottom:14px;}
.profile .bio{margin:0 0 18px;line-height:1.65;color:var(--ink-2);max-width:56ch;font-size:15px;}
.pubchip{display:inline-flex;align-items:center;gap:9px;padding:8px 14px 8px 8px;
  border:var(--bw) solid var(--line);border-radius:var(--r-card);background:var(--paper);}
.pubchip:hover{background:var(--wash);}

.ed{display:flex;align-items:flex-start;}
.ed-main{flex:1;min-width:0;padding-right:34px;}
.ed-rail{width:278px;flex:0 0 278px;border-left:var(--bw) solid var(--rule);padding-left:24px;position:sticky;top:0;}
.ti{width:100%;border:none;background:none;font-size:31px;font-weight:800;letter-spacing:-0.028em;line-height:1.18;padding:0;
  margin-bottom:16px;resize:none;}
.ti::placeholder,.bodyin::placeholder{color:var(--ink-3);opacity:.55;}
.bodyin{width:100%;border:none;background:none;font-size:17px;line-height:1.55;resize:none;min-height:340px;max-width:64ch;padding:0;}
.field{margin-bottom:20px;}
.field-l{display:block;font-size:12px;font-weight:500;color:var(--ink-3);margin-bottom:7px;}
.inp{width:100%;padding:8px 10px;border:var(--bw) solid var(--line);border-radius:var(--r-btn);background:var(--paper);}
.inp:focus{border-color:var(--ink-3);outline:none;}
.chips{display:flex;flex-wrap:wrap;gap:6px;}
.chip{display:inline-flex;align-items:center;gap:7px;padding:4px 6px 4px 4px;border:var(--bw) solid var(--line);
  border-radius:var(--r-pill);background:var(--paper);font-size:12.5px;}
.chip .x{display:flex;color:var(--ink-3);border-radius:50%;padding:1px;}
.chip .x:hover{color:var(--danger);background:var(--danger-soft);}
.chip.add{border-style:dashed;color:var(--ink-2);padding:5px 11px 5px 9px;}
.chip.add:hover{border-color:var(--ink-3);color:var(--ink);}

.backdrop{position:fixed;inset:0;z-index:40;background:rgba(15,20,25,.32);}
.pop{position:absolute;z-index:50;background:var(--paper);border:var(--bw) solid var(--rule);
  border-radius:var(--r-card);box-shadow:0 8px 24px rgba(15,20,25,.12);width:300px;overflow:hidden;}
.pop-search{display:flex;align-items:center;gap:8px;padding:9px 11px;border-bottom:var(--bw) solid var(--rule);}
.pop-search input{border:none;outline:none;flex:1;background:none;}
.pop-list{max-height:240px;overflow-y:auto;padding:5px;}
.pop-item{display:flex;align-items:center;gap:9px;width:100%;padding:7px 8px;border-radius:var(--r-btn);text-align:left;}
.pop-item:hover{background:var(--wash);}
.pop-item.new{border-top:var(--bw) solid var(--rule);border-radius:0;color:var(--ink);font-weight:600;
  margin-top:5px;padding-top:10px;}
.pop-form{padding:12px;}
.modal-wrap{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;
  background:rgba(15,20,25,.42);padding:20px;}
.modal{background:var(--paper);border-radius:var(--r-card);width:100%;max-width:470px;
  box-shadow:0 8px 24px rgba(15,20,25,.12);overflow:hidden;border:var(--bw) solid var(--rule);}
.modal-h{padding:19px 22px 0;font-size:16.5px;font-weight:700;letter-spacing:-0.008em;}
.modal-b{padding:10px 22px 18px;color:var(--ink-2);line-height:1.62;}
.modal-f{display:flex;justify-content:flex-end;gap:8px;padding:14px 22px;background:var(--wash);
  border-top:var(--bw) solid var(--rule);}

.quota{height:6px;border-radius:3px;background:var(--wash);overflow:hidden;margin:9px 0 5px;max-width:340px;}
.quota i{display:block;height:100%;background:var(--ink);}
.ftree{display:flex;border:var(--bw) solid var(--rule);border-radius:var(--r-card);overflow:hidden;}
.ftree-l{width:200px;flex:0 0 200px;border-right:var(--bw) solid var(--rule);padding:8px;background:var(--wash);}
.ftree-r{flex:1;min-width:0;}
.frow{display:flex;align-items:center;gap:10px;width:100%;padding:9px 16px;text-align:left;
  border-bottom:var(--bw) solid var(--rule);}
.frow:last-child{border-bottom:none;}
.frow:hover{background:var(--wash);}
.fhead{display:flex;gap:10px;padding:9px 16px;border-bottom:var(--bw) solid var(--rule);background:var(--wash);
  color:var(--ink-3);font-size:12px;font-weight:500;}
.sset{border:var(--bw) solid var(--rule);border-radius:var(--r-card);overflow:hidden;margin-bottom:18px;background:var(--paper);}
.sset-h{padding:12px 16px;border-bottom:var(--bw) solid var(--rule);font-weight:700;background:var(--wash);}
.srow{display:flex;align-items:center;gap:20px;padding:15px 16px;border-bottom:var(--bw) solid var(--rule);}
.srow:last-child{border-bottom:none;}
.srow-b{flex:1;min-width:0;}
.srow-b p{margin:3px 0 0;color:var(--ink-3);font-size:12.5px;line-height:1.5;max-width:56ch;}
.sw2{width:38px;height:22px;border-radius:12px;background:var(--wash);position:relative;flex:0 0 auto;
  transition:background .15s;border:var(--bw) solid var(--line);}
.sw2 i{position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:var(--paper);
  box-shadow:0 1px 2px rgba(0,0,0,.15);transition:transform .15s;}
.sw2.on{background:var(--ink);border-color:var(--ink);}
.sw2.on i{transform:translateX(16px);}

.empty{border:var(--bw) dashed var(--line);border-radius:var(--r-card);padding:36px 24px;text-align:center;background:var(--wash);}
.empty h3{margin:0 0 6px;font-size:15px;font-weight:700;}
.empty p{margin:0 auto 16px;color:var(--ink-2);max-width:44ch;line-height:1.55;}
.note{display:flex;gap:9px;padding:11px 13px;border:var(--bw) solid var(--rule);
  border-left:3px solid var(--line);border-radius:var(--r-btn);background:var(--wash);
  color:var(--ink-2);font-size:12.5px;line-height:1.55;margin-top:14px;}
.vhist{font-size:12.5px;color:var(--ink-2);}
.vhist div{display:flex;gap:10px;padding:5px 0;border-bottom:var(--bw) solid var(--rule);}
.vhist div:last-child{border-bottom:none;}

.trash-group{margin-bottom:28px;}
.trash-group-h{font-size:12px;font-weight:700;color:var(--ink-3);text-transform:uppercase;letter-spacing:.04em;margin:0 0 8px;padding:0 20px;}

.toast{position:fixed;bottom:24px;left:50%;transform:translateX(-50%);z-index:80;
  display:flex;align-items:center;gap:12px;padding:12px 16px;background:var(--ink);color:var(--paper);
  border-radius:var(--r-card);font-size:13px;font-weight:500;box-shadow:0 8px 24px rgba(15,20,25,.2);}
.toast button{color:var(--paper);text-decoration:underline;font-weight:600;}

.sheet{position:fixed;inset:0;z-index:70;display:flex;}
.sheet-back{flex:1;background:rgba(15,20,25,.32);}
.sheet-panel{width:min(300px,88vw);background:var(--paper);border-right:var(--bw) solid var(--rule);
  display:flex;flex-direction:column;overflow-y:auto;padding-bottom:16px;}
.sheet-foot{margin-top:auto;padding:16px;border-top:var(--bw) solid var(--rule);}

@media (max-width:920px){
  .menu-btn{display:flex;}
  .side{display:none;}
  .side.open{display:flex;position:fixed;inset:0 auto 0 0;z-index:71;width:min(300px,88vw);
    box-shadow:8px 0 24px rgba(15,20,25,.12);}
  .wordmark{border-right:none;padding-right:0;}
  .ed{flex-direction:column;}
  .ed-main{padding-right:0;}
  .ed-rail{width:100%;flex:1 1 auto;border-left:none;border-top:var(--bw) solid var(--rule);
    padding-left:0;padding-top:22px;margin-top:28px;position:static;}
  .pane{padding:20px 16px 60px;}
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
    { id: 'i1', name: 'Mara Ellison', handle: 'mara.eth', origin: 'local', state: 'attested', hash: '0x4c1a…9f02', bio: 'Investigative reporter covering housing and municipal finance. Six years at the Oregonian before that. I file a lot of records requests and I keep the receipts.' },
    { id: 'i2', name: 'Dev Okonkwo', handle: 'devo.eth', origin: 'local', state: 'draft', bio: 'Data desk. Maps, records requests, spreadsheets that bite.' },
    { id: 'i3', name: 'The Ledger Desk', handle: 'ledgerdesk.eth', origin: 'local', state: 'attested', hash: '0x77b3…21ce', bio: 'Shared byline for collaborative investigations at The Ledger.' },
    { id: 'i4', name: 'Rosa Bandini', handle: 'rbandini.eth', origin: 'network', state: 'attested', hash: '0x9d40…7a15', bio: 'Reporting on displacement and the coastline across the Adriatic. Based in Trieste.' },
    { id: 'i5', name: 'Kaito Vance', handle: 'kaito.eth', origin: 'network', state: 'attested', hash: '0x2ef8…b330', bio: 'Freelance. Climate infrastructure, grid failure, and what gets rebuilt.' },
  ],
  publications: [
    { id: 'p1', title: 'The Ledger', ci: 0, slug: 'the-ledger', origin: 'local', state: 'live', hash: '0x81aa…4b07', pendingChanges: 2, desc: 'Municipal money, followed to the end of the paper trail. Published from Portland, twice a month, whenever the records come back.' },
    { id: 'p2', title: 'Field Notes', ci: 1, slug: 'field-notes', origin: 'local', state: 'draft', desc: 'Loose reporting, published as it happens. Half of this is thinking out loud.' },
    { id: 'p3', title: 'Salt Line', ci: 2, slug: 'salt-line', origin: 'network', state: 'live', hash: '0x0b5c…d918', desc: 'Coastal reporting from the Adriatic — water, money, and the towns caught between them.' },
  ],
  posts: [
    { id: 'o1', pub: 'p1', title: 'The bond that built nothing', authors: ['i1'], origin: 'local', state: 'sealed', version: 4, hash: '0x3fa1…c087', updated: '2 days ago', date: '14 Mar 2026', body: "The county approved forty-one million dollars in 2019 for a transit center that has, as of this month, produced one retaining wall and a fenced lot.\n\nWhat follows is a reconstruction of where the money went, assembled from six years of contractor invoices obtained through public records requests, three of which took a lawsuit to pry loose.\n\nThe short version is that eleven million went to a design firm that produced four rounds of drawings, each one for a smaller building than the last. The final set describes a structure roughly the size of the trailer the project managers were working out of." },
    { id: 'o2', pub: 'p1', title: 'Records request log — Q1', authors: ['i1', 'i2'], origin: 'local', state: 'draft', version: 1, updated: '4 hours ago', date: 'Draft', body: 'A running log of every request filed this quarter, what came back, and what did not.\n\nStill deciding whether to publish the ones that are still pending.' },
    { id: 'o3', pub: 'p2', title: 'Notes from the vacancy hearing', authors: ['i2'], origin: 'local', state: 'draft', version: 1, updated: '11 minutes ago', date: 'Draft', body: "Three hours of testimony. Two people from the assessor's office. Nobody from the developer, which everyone noticed and nobody said out loud." },
    { id: 'o4', pub: 'p1', title: 'What the assessor knew', authors: ['i1', 'i3'], origin: 'local', state: 'sealed', version: 2, hash: '0x6c22…19ab', updated: '3 weeks ago', date: '21 Feb 2026', body: 'Internal valuations circulated eight months before the sale closed, and they were not close to the number that ended up on the deed.\n\nThe gap is about nine hundred thousand dollars, and the people who signed off on it have offered four different explanations for it.' },
    { id: 'o5', pub: 'p3', title: 'The harbour that moved', authors: ['i4'], origin: 'network', state: 'sealed', version: 3, hash: '0xa731…5e2d', updated: 'Sealed 12 Mar 2026', date: '12 Mar 2026', body: 'Every winter the town of Cesenatico measures the distance from the church steps to the waterline. In 1994 it was ninety-one metres.\n\nThis January the measurement was taken twice, because the first result was assumed to be an error. It was not an error.\n\nThe town has a plan for this, drafted in 2011, which assumed the change would arrive around 2050. The plan is being read again now, by different people, in a different mood.' },
    { id: 'o6', pub: 'p3', title: 'Substations at sea level', authors: ['i4', 'i5'], origin: 'network', state: 'sealed', version: 1, hash: '0xc508…8830', updated: 'Sealed 2 Mar 2026', date: '2 Mar 2026', body: 'The grid was designed for a coastline that no longer exists.\n\nSeventeen substations along this stretch sit below the hundred-year flood line as it was drawn in 1978. Under the line as it is drawn today, that number is forty-one.' },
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

const hueOf = (s) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360; return h; };
const skipSealHue = (h) => { while (h >= 190 && h <= 225) h = (h + 30) % 360; return h; };
const identityHue = (name) => skipSealHue(hueOf(name));
const identityColor = (name) => `hsl(${identityHue(name)} 62% 40%)`;
const initials = (n) => n.split(' ').filter(Boolean).map((w) => w[0]).slice(0, 2).join('');
const markLetter = (title) => {
  const t = title.replace(/^(the|a|an)\s+/i, '').trim();
  return (t[0] || '?').toUpperCase();
};
const readTime = (b) => Math.max(1, Math.round((b || '').split(/\s+/).length / 200)) + ' min read';
const slugOf = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const pubAccent = (p) => (p ? PUB_COLORS[p.ci % PUB_COLORS.length] : PUB_COLORS[5]);

function Seal({ size = 15, label = 'Attested on network' }) {
  const s = Math.max(size, 15);
  const dot = s * 0.22;
  return (
    <span className="seal" style={{ width: s, height: s }} aria-label={label} role="img">
      <svg width={s} height={s} viewBox="0 0 15 15" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M7.5 1L13.5 4.2V10.8L7.5 14L1.5 10.8V4.2L7.5 1Z" fill="currentColor" />
        <circle cx="7.5" cy="7.5" r={dot / 2} fill="var(--paper)" />
      </svg>
    </span>
  );
}

function Mark({ kind = 'pub', title, name, accent, size, className = '', style: styleProp }) {
  const cls = 'imark ' + (kind === 'identity' ? 'identity' : kind === 'media' ? 'media' : 'pub') + (size ? ' ' + size : '') + (className ? ' ' + className : '');
  const label = kind === 'identity' ? initials(name || '') : markLetter(title || '');
  const style = kind === 'identity'
    ? { background: identityColor(name || ''), ...styleProp }
    : accent ? { '--pub': accent, ...styleProp } : styleProp;
  return <span className={cls} style={style}>{label}</span>;
}

function State({ kind, item, postsBy, onAction }) {
  if (kind === 'publication') {
    if (item.pendingChanges > 0) {
      return <button type="button" className="act-pill" onClick={(e) => { e.stopPropagation(); onAction?.('publish', item); }}>Publish {item.pendingChanges} changes</button>;
    }
    if (item.state === 'live') return <span className="stag stag-live"><Seal size={15} />Live</span>;
    return null;
  }
  if (kind === 'post') {
    if (item.state === 'sealed') return <span className="stag stag-sealed">Sealed</span>;
    if (item.state === 'draft') return <span className="stag stag-draft">Draft</span>;
    return null;
  }
  if (kind === 'identity') {
    if (item.state === 'attested') {
      const n = postsBy ? postsBy(item.id).filter((o) => o.state === 'sealed').length : 0;
      return <span className="stag-fact">{n} posts signed</span>;
    }
    return <button type="button" className="act-pill" onClick={(e) => { e.stopPropagation(); onAction?.('attest', item); }}>Attest</button>;
  }
  return null;
}

function IRow({ children, onClick, className = '' }) {
  const Tag = onClick ? 'button' : 'div';
  return <Tag type={onClick ? 'button' : undefined} className={'irow' + (className ? ' ' + className : '')} onClick={onClick}>{children}</Tag>;
}
IRow.Mark = ({ children }) => <div className="irow-slot">{children}</div>;
IRow.Body = ({ title, meta }) => (
  <div className="irow-body">
    {title && <div className="irow-title">{title}</div>}
    {meta && <div className="irow-meta">{meta}</div>}
  </div>
);
IRow.State = ({ children }) => <div className="irow-right">{children}</div>;
IRow.Menu = ({ children }) => <div className="irow-actions">{children}</div>;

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
        style={value === t.v ? { borderBottomColor: 'var(--ink)' } : undefined}>
        {t.label}{t.count != null && <span className="ct">{t.count}</span>}
      </button>
    ))}
  </div>
);

/* ================================================================== */
/*  App                                                                */
/* ================================================================== */

export default function App() {
  const [db, setDb] = useState(SEED);
  const [trash, setTrash] = useState([]);
  const [route, setRoute] = useState({ view: 'publications' });
  const [wallet, setWallet] = useState(null);
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState(null);
  const [dir, setDir] = useState('/');
  const [navOpen, setNavOpen] = useState(false);
  const [prefs, setPrefs] = useState({ offline: true, autopin: false, telemetry: false });

  const go = (r) => { setRoute(r); setNavOpen(false); };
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
    const entry = { kind, item, when: 'just now' };
    setTrash((t) => [entry, ...t]);
    setDb((d) => ({ ...d, [kind]: d[kind].filter((x) => x.id !== id) }));
    setToast({ message: 'Moved to Trash', undo: () => {
      setDb((d) => ({ ...d, [kind]: [item, ...d[kind]] }));
      setTrash((t) => t.filter((e) => e.item.id !== id));
      setToast(null);
    }});
    window.setTimeout(() => setToast((t) => (t?.message === 'Moved to Trash' ? null : t)), 5000);
  };
  const restore = (i) => {
    const e = trash[i];
    setDb((d) => ({ ...d, [e.kind]: [e.item, ...d[e.kind]] }));
    setTrash((t) => t.filter((_, k) => k !== i));
  };

  const crumbs = useMemo(() => {
    const root = net
      ? { label: 'Network', icon: <Globe size={13} />, to: { view: 'netDiscover' } }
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
        label: p ? p.title : '—', swatch: p && pubAccent(p), net,
        siblings: !net && localPubs.map((x) => ({ label: x.title, to: { view: 'publication', id: x.id } })),
      });
    }
    if (v === 'post' || v === 'netPost') {
      const p = post(route.id);
      const parent = p && pub(p.pub);
      c.push(net ? { label: 'Discover', to: { view: 'netDiscover' } } : { label: 'Publications', to: { view: 'publications' } });
      if (parent) c.push({
        label: parent.title, swatch: pubAccent(parent), net,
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
  }, [route, db, dir, net]);

  const shared = { db, go, add, patch, remove, setModal, pub, post, ident, postsIn, postsBy, pubsOf, wallet };

  return (
    <div className="pp">
      <style>{STYLES}</style>

      <div className="topbar">
        <button className="menu-btn" aria-label="Open menu" onClick={() => setNavOpen(true)}><Menu size={18} /></button>
        <div className="wordmark"><span className="wm-dot" />PermaPress</div>
        <Breadcrumbs crumbs={crumbs} go={go} />
        <Connect wallet={wallet} setWallet={setWallet} identities={db.identities.filter((i) => i.origin === 'local')} />
      </div>

      <div className="shell">
        {navOpen && <div className="sheet" onClick={() => setNavOpen(false)}>
          <div className="sheet-back" />
          <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
            <Sidebar route={route} go={go} db={db} trashCount={trash.length} setDir={setDir} mobile wallet={wallet} />
          </div>
        </div>}
        <Sidebar route={route} go={go} db={db} trashCount={trash.length} setDir={setDir} />
        <div className="main">
          {net && (
            <div className="netstrip">
              <Lock size={13} />
              <span>Published by someone else. You can read it and save a copy — you can't change it.</span>
            </div>
          )}
          {route.view === 'publications' && <PublicationsView {...shared} postsBy={postsBy} />}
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
          {route.view === 'settings' && <SettingsView {...{ prefs, setPrefs, wallet, setWallet }} />}
        </div>
      </div>
      {modal}
      {toast && (
        <div className="toast">
          <span>{toast.message}</span>
          {toast.undo && <button type="button" onClick={toast.undo}>Undo</button>}
        </div>
      )}
    </div>
  );
}

/* ================================================================== */
/*  Chrome                                                             */
/* ================================================================== */

function Breadcrumbs({ crumbs, go }) {
  const [open, setOpen] = useState(null);
  return (
    <div className="crumbs">
      {crumbs.map((c, i) => {
        const last = i === crumbs.length - 1;
        return (
          <React.Fragment key={i}>
            {i > 0 && <ChevronRight size={13} className="crumb-sep" />}
            <button className={'crumb' + (last ? ' is-last' : '')}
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
        <span className="mono">{wallet}</span><ChevronDown size={13} />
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
                <Mark kind="identity" name={i.name} size="sm" /><span>{i.name}</span>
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

function Sidebar({ route, go, db, trashCount, setDir, mobile, wallet }) {
  const on = (...v) => v.includes(route.view);
  const localCount = (k) => db[k].filter((x) => x.origin === 'local').length;
  const myPubs = db.publications.filter((p) => p.origin === 'local');
  return (
    <nav className={'side' + (mobile ? ' open' : '')}>
      <div className="side-zone">
        <div className="zone-label"><span>Your workspace</span></div>
        <button className={'navitem' + (on('publications', 'publication') ? ' on' : '')} onClick={() => go({ view: 'publications' })}>
          <BookOpen size={15} /><span className="lbl">Publications</span><span className="ct">{localCount('publications')}</span>
        </button>
        <div className="side-pubs">
          {myPubs.map((p) => (
            <button key={p.id} className="side-pub" onClick={() => go({ view: 'publication', id: p.id })}>
              <span className="sw" style={{ background: pubAccent(p) }} />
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
      {mobile && wallet && (
        <div className="sheet-foot">
          <div style={{ fontSize: 12, color: 'var(--ink-3)', marginBottom: 4 }}>Wallet</div>
          <div className="mono" style={{ fontSize: 13 }}>{wallet}</div>
        </div>
      )}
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

function PostCard({ o, db, parent, onClick, reader }) {
  const authors = o.authors.map((i) => db.identities.find((x) => x.id === i)).filter(Boolean);
  const accent = parent ? pubAccent(parent) : null;
  return (
    <button className="pcard" onClick={onClick}>
      {reader && <div className="pcard-media" style={{ background: 'var(--wash)' }} />}
      <div className="pcard-k">
        <span>{o.date}</span><span>·</span><span>{readTime(o.body)}</span>
        {o.state === 'draft' && <><span>·</span><span className="stag stag-draft">Draft</span></>}
      </div>
      <h3>{o.title || 'Untitled'}</h3>
      <p>{o.body}</p>
      <div className="byline">
        <span className="avstack">{authors.map((a) => <Mark key={a.id} kind="identity" name={a.name} size="sm" />)}</span>
        <span>{authors.map((a) => a.name).join(', ') || 'No author yet'}</span>
        {parent && <><span>·</span><span style={{ color: accent, fontWeight: 600 }}>{parent.title}</span></>}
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
  if (!p) return <div className="pane"><Empty title="Publication not found" body="It may have been moved to Trash." /></div>;

  const accent = pubAccent(p);
  const posts = postsIn(p.id);
  const sealed = posts.filter((o) => o.state === 'sealed');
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
        <p className="psub">Drafts live here and nowhere else. Nothing on this screen is visible at {url} until you seal it.</p>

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
            {PUB_COLORS.map((hex, i) => (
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
          : posts.map((o) => (
            <IRow key={o.id} onClick={() => go({ view: 'post', id: o.id })}>
              <IRow.Mark><Mark kind="pub" title={p.title} accent={accent} /></IRow.Mark>
              <IRow.Body
                title={o.title || 'Untitled'}
                meta={<>{o.authors.map((i) => (db.identities.find((x) => x.id === i) || {}).name).filter(Boolean).join(', ') || 'No author'}<span>·</span><span>{o.updated}</span></>}
              />
              <IRow.State>
                <State kind="post" item={o} />
                <IRow.Menu>
                  <span role="button" tabIndex={0} className="iconbtn danger" title="Move to Trash"
                    onClick={(e) => { e.stopPropagation(); remove('posts', o.id); }}><Trash2 size={14} /></span>
                </IRow.Menu>
              </IRow.State>
            </IRow>
          ))}

        <button className="btn danger" style={{ marginTop: 20 }}
          onClick={() => { remove('publications', p.id); go({ view: 'publications' }); }}>
          <Trash2 size={14} />Move to Trash
        </button>
      </div>
    );
  }

  return (
    <div className="pane flush">
      <div className="reader">
        {!net && <PreviewBar url={url} right={switcher} />}
        <div className="rwrap">
          <div className="masthead">
            <Mark kind="pub" title={p.title} accent={accent} size="lg" />
            <h1>{p.title}</h1>
            <p>{p.desc}</p>
            <div className="mstats">
              <span><b>{sealed.length}</b> sealed</span>
              <span><b>{writers.length}</b> {writers.length === 1 ? 'writer' : 'writers'}</span>
            </div>
            <div className="mactions">
              <button className="btn lg primary">Subscribe</button>
              <button className="btn lg outline"><Link2 size={14} />Copy link</button>
            </div>
          </div>

          <Tabs value={tab} onChange={setTab} items={[
            { v: 'posts', label: 'Posts', count: net ? posts.length : sealed.length },
            { v: 'writers', label: 'Writers', count: writers.length },
            { v: 'about', label: 'About' },
          ]} />

          {tab === 'posts' && (
            (net ? posts : sealed).length === 0
              ? <div style={{ padding: '30px 0' }}>
                <Empty title="Nothing sealed yet"
                  body={'Readers who land on ' + url + ' see an empty publication. Seal a post to fill it.'}
                  action={!net && <button className="btn primary" onClick={() => setMode('manage')}><Pencil size={14} />Go to Manage</button>} />
              </div>
              : (net ? posts : sealed).map((o) => (
                <PostCard key={o.id} o={o} db={db} parent={p} onClick={() => openPost(o)} reader />
              ))
          )}

          {tab === 'writers' && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, padding: '22px 0' }}>
              {writers.map((w) => (
                <button key={w.id} className="pubchip"
                  onClick={() => go({ view: w.origin === 'network' ? 'netIdentity' : 'identity', id: w.id })}>
                  <Mark kind="identity" name={w.name} size="sm" />
                  <span style={{ textAlign: 'left' }}>
                    <span style={{ display: 'block', fontWeight: 600 }}>{w.name}</span>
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
  if (!p) return <div className="pane"><Empty title="Identity not found" body="It may have been moved to Trash." /></div>;

  const mine = postsBy(p.id);
  const sealed = mine.filter((o) => o.state === 'sealed');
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
        {p.state === 'attested'
          ? <div className="note"><Seal size={15} />
            <span>Attested on Ethereum as <span className="mono">{p.hash}</span>. Edits update your local copy; attest again to update the public record.</span></div>
          : <button className="btn primary" onClick={() => setModal(
            <Modal title="Attest this identity" onClose={() => setModal(null)}
              footer={<><button className="btn" onClick={() => setModal(null)}>Cancel</button>
                <button className="btn primary" onClick={() => { patch('identities', p.id, { state: 'attested', hash: hash() }); setModal(null); }}>Attest on Ethereum</button></>}>
              This links {p.name} to your wallet with an onchain attestation, so readers can verify that posts
              signed with this identity really came from you.
            </Modal>
          )}>Attest on Ethereum</button>}
        <div style={{ marginTop: 26 }}>
          <button className="btn danger" onClick={() => { remove('identities', p.id); go({ view: 'identities' }); }}>
            <Trash2 size={14} />Move to Trash
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="pane flush">
      <div className="reader">
        {!net && <PreviewBar url={url} right={switcher} />}
        <div className="rwrap">
          <div className="profile">
            <Mark kind="identity" name={p.name} size="lg" />
            <h1><span className="name-row">{p.name}{p.state === 'attested' && <Seal size={15} />}</span></h1>
            <div className="handle"><span className="mono">{p.handle}</span></div>
            <p className="bio">{p.bio || 'No bio yet.'}</p>
            <div className="mstats">
              <span><b>{net ? mine.length : sealed.length}</b> posts</span>
              <span><b>{pubs.length}</b> {pubs.length === 1 ? 'publication' : 'publications'}</span>
            </div>
            <div className="mactions">
              <button className="btn lg primary">Follow</button>
              <button className="btn lg outline"><Link2 size={14} />Copy link</button>
            </div>
          </div>

          <Tabs value={tab} onChange={setTab} items={[
            { v: 'posts', label: 'Posts', count: net ? mine.length : sealed.length },
            { v: 'pubs', label: 'Publications', count: pubs.length },
            { v: 'about', label: 'About' },
          ]} />

          {tab === 'posts' && (
            (net ? mine : sealed).length === 0
              ? <div style={{ padding: '28px 0' }}>
                <Empty title="Nothing sealed under this name yet"
                  body="Once a post signed with this identity goes to the network, it shows up here for everyone." />
              </div>
              : (net ? mine : sealed).map((o) => {
                const parent = db.publications.find((x) => x.id === o.pub);
                return (
                  <PostCard key={o.id} o={o} db={db} parent={parent} reader
                    onClick={() => go({ view: o.origin === 'network' ? 'netPost' : 'post', id: o.id })} />
                );
              })
          )}

          {tab === 'pubs' && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, padding: '22px 0' }}>
              {pubs.map((x) => (
                <button key={x.id} className="pubchip"
                  onClick={() => go({ view: x.origin === 'network' ? 'netPublication' : 'publication', id: x.id })}>
                  <Mark kind="pub" title={x.title} accent={pubAccent(x)} size="sm" />
                  <span style={{ textAlign: 'left' }}>
                    <span style={{ display: 'block', fontWeight: 600 }}>{x.title}</span>
                    <span className="mono" style={{ color: 'var(--ink-3)', fontSize: 12.5 }}>permapress.xyz/{x.slug}</span>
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
                {p.state === 'attested'
                  ? <><Seal size={15} /><span>Attested on Ethereum</span><span className="mono">{p.hash}</span></>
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
  if (!p) return <div className="pane"><Empty title="Not found" body="This post isn't in the index." /></div>;
  const parent = db.publications.find((x) => x.id === p.pub);
  const accent = parent ? pubAccent(parent) : null;
  const authors = p.authors.map((i) => db.identities.find((x) => x.id === i)).filter(Boolean);
  return (
    <div className="pane flush">
      <div className="reader">
        <div className="rwrap">
          <article className="article">
            {parent && (
              <button className="kicker" style={{ color: accent }} onClick={() => go({ view: 'netPublication', id: parent.id })}>
                <Mark kind="pub" title={parent.title} accent={accent} size="sm" style={{ width: 20, height: 20, fontSize: 11 }} />{parent.title}
              </button>
            )}
            <h1>{p.title}</h1>
            <div className="abyline">
              <span className="avstack">{authors.map((a) => <Mark key={a.id} kind="identity" name={a.name} size="sm" />)}</span>
              <span>
                <span style={{ display: 'block' }}>
                  {authors.map((a, i) => (
                    <React.Fragment key={a.id}>
                      {i > 0 && ', '}
                      <button className="name-row" style={{ fontWeight: 600 }} onClick={() => go({ view: 'netIdentity', id: a.id })}>
                        {a.name}{a.state === 'attested' && <Seal size={15} />}
                      </button>
                    </React.Fragment>
                  ))}
                </span>
                <span style={{ color: 'var(--ink-3)', fontSize: 12.5 }}>{p.date} · {readTime(p.body)}</span>
              </span>
              <button className="btn sm outline" style={{ marginLeft: 'auto' }}
                onClick={() => setModal(
                  <Modal title="Save a copy to your workspace" onClose={() => setModal(null)}
                    footer={<><button className="btn" onClick={() => setModal(null)}>Cancel</button>
                      <button className="btn primary" onClick={() => setModal(null)}>Save copy</button></>}>
                    This copies the text into your workspace as a new draft. The version on the network is unchanged.
                  </Modal>
                )}><Copy size={13} />Save a copy</button>
            </div>
            <div className="abody">{p.body}</div>
            <div className="afoot">
              <Lock size={13} /><span>Version {p.version}, sealed on the network</span>
              <span className="mono">{p.hash}</span>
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

function PublicationsView({ db, go, remove, add, postsIn, setModal }) {
  const mine = db.publications.filter((p) => p.origin === 'local');
  const following = db.publications.filter((p) => p.origin === 'network');
  const [newOpen, setNewOpen] = useState(false);
  const create = (title) => {
    const p = { id: uid('p'), title, desc: '', origin: 'local', state: 'draft', slug: slugOf(title), ci: Math.floor(Math.random() * 6) };
    add('publications', p); setNewOpen(false); go({ view: 'publication', id: p.id });
  };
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
      {mine.map((p) => (
        <IRow key={p.id} onClick={() => go({ view: 'publication', id: p.id })}>
          <IRow.Mark><Mark kind="pub" title={p.title} accent={pubAccent(p)} /></IRow.Mark>
          <IRow.Body
            title={p.title}
            meta={<><span className="mono">permapress.xyz/{p.slug || slugOf(p.title)}</span><span>·</span><span>{postsIn(p.id).length} posts</span></>}
          />
          <IRow.State>
            <State kind="publication" item={p} onAction={(action) => action === 'publish' && setModal(
              <Modal title="Publish changes" onClose={() => setModal(null)}
                footer={<><button className="btn" onClick={() => setModal(null)}>Cancel</button>
                  <button className="btn primary" onClick={() => setModal(null)}>Publish {p.pendingChanges} changes</button></>}>
                Publish pending changes to the network for {p.title}.
              </Modal>
            )} />
            <IRow.Menu>
              <span role="button" tabIndex={0} className="iconbtn danger" title="Move to Trash"
                onClick={(e) => { e.stopPropagation(); remove('publications', p.id); }}><Trash2 size={14} /></span>
            </IRow.Menu>
          </IRow.State>
        </IRow>
      ))}
      <div className="slabel"><Globe size={13} />Following on the network<div className="ln" /></div>
      {following.map((p) => (
        <IRow key={p.id} onClick={() => go({ view: 'netPublication', id: p.id })}>
          <IRow.Mark><Mark kind="pub" title={p.title} accent={pubAccent(p)} /></IRow.Mark>
          <IRow.Body title={p.title} meta={<span className="mono">{p.hash}</span>} />
          <IRow.State><span className="stag stag-live"><Seal size={15} />Live</span></IRow.State>
        </IRow>
      ))}
    </div>
  );
}

function PostsView({ db, go, remove, add, pub }) {
  const mine = db.posts.filter((p) => p.origin === 'local');
  const [newOpen, setNewOpen] = useState(false);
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
      {mine.map((o) => {
        const parent = pub(o.pub);
        const accent = parent ? pubAccent(parent) : null;
        return (
          <IRow key={o.id} onClick={() => go({ view: 'post', id: o.id })}>
            <IRow.Mark>
              {parent ? <Mark kind="pub" title={parent.title} accent={accent} /> : <div className="imark pub" style={{ background: 'var(--wash)', color: 'var(--ink-3)' }}>—</div>}
            </IRow.Mark>
            <IRow.Body
              title={o.title || 'Untitled'}
              meta={<>
                {parent ? <span style={{ color: accent, fontWeight: 600 }}>{parent.title}</span> : <span>Unfiled</span>}
                <span>·</span>
                <span>{o.authors.map((i) => (db.identities.find((x) => x.id === i) || {}).name).filter(Boolean).join(', ') || 'No author'}</span>
                <span>·</span><span>{o.updated}</span>
              </>}
            />
            <IRow.State>
              <State kind="post" item={o} />
              <IRow.Menu>
                <span role="button" tabIndex={0} className="iconbtn danger" title="Move to Trash"
                  onClick={(e) => { e.stopPropagation(); remove('posts', o.id); }}><Trash2 size={14} /></span>
              </IRow.Menu>
            </IRow.State>
          </IRow>
        );
      })}
    </div>
  );
}

function IdentitiesView({ db, go, remove, add, postsBy, setModal }) {
  const mine = db.identities.filter((p) => p.origin === 'local');
  const seen = db.identities.filter((p) => p.origin === 'network');
  const [newOpen, setNewOpen] = useState(false);
  const create = (name) => {
    const i = { id: uid('i'), name, handle: slugOf(name) + '.eth', bio: '', origin: 'local', state: 'draft' };
    add('identities', i); setNewOpen(false); go({ view: 'identity', id: i.id });
  };
  const IdentityRow = ({ i, network }) => (
    <IRow onClick={() => go({ view: network ? 'netIdentity' : 'identity', id: i.id })}>
      <IRow.Mark><Mark kind="identity" name={i.name} /></IRow.Mark>
      <IRow.Body
        title={<span className="name-row">{i.name}{i.state === 'attested' && <Seal size={15} />}</span>}
        meta={<><span className="mono">{i.handle}</span>{network && <><span>·</span><span className="mono">{i.hash}</span></>}</>}
      />
      <IRow.State>
        {network
          ? <span className="stag-fact">{postsBy(i.id).filter((o) => o.state === 'sealed').length} posts signed</span>
          : <State kind="identity" item={i} postsBy={postsBy} onAction={() => setModal(
            <Modal title="Attest this identity" onClose={() => setModal(null)}
              footer={<><button className="btn" onClick={() => setModal(null)}>Cancel</button>
                <button className="btn primary" onClick={() => setModal(null)}>Attest on Ethereum</button></>}>
              Link {i.name} to your wallet with an onchain attestation.
            </Modal>
          )} />}
        {!network && <IRow.Menu>
          <span role="button" tabIndex={0} className="iconbtn danger" title="Move to Trash"
            onClick={(e) => { e.stopPropagation(); remove('identities', i.id); }}><Trash2 size={14} /></span>
        </IRow.Menu>}
      </IRow.State>
    </IRow>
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
      <p className="psub">The names you publish under. Each one has a public profile — a real name, a desk byline, a pseudonym.</p>
      {mine.map((i) => <IdentityRow key={i.id} i={i} />)}
      <div className="slabel"><Globe size={13} />Writers you've encountered<div className="ln" /></div>
      {seen.map((i) => <IdentityRow key={i.id} i={i} network />)}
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
  if (!p) return <div className="pane"><Empty title="Post not found" body="It may have been moved to Trash." /></div>;

  const authors = p.authors.map((i) => db.identities.find((x) => x.id === i)).filter(Boolean);
  const parent = db.publications.find((x) => x.id === p.pub);
  const accent = parent ? pubAccent(parent) : null;
  const url = 'permapress.xyz/' + (parent ? (parent.slug || slugOf(parent.title)) : 'unfiled') + '/' + slugOf(p.title || 'untitled');

  const publish = () => setModal(
    <Modal title="Seal on the network" onClose={() => setModal(null)}
      footer={<><button className="btn" onClick={() => setModal(null)}>Cancel</button>
        <button className="btn primary" onClick={() => {
          patch('posts', p.id, { state: 'sealed', hash: hash(), updated: 'just now', date: '1 Apr 2026' });
          setModal(null);
        }}>Seal version {p.version}</button></>}>
      This writes version {p.version} to IPFS and Arweave and records it on Ethereum. Once it lands, that version
      is permanent — you can seal corrections as new versions, but you can't take this one back.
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
                <div className="kicker" style={{ color: accent }}>
                  <Mark kind="pub" title={parent.title} accent={accent} size="sm" style={{ width: 20, height: 20, fontSize: 11 }} />{parent.title}
                </div>
              )}
              <h1>{p.title || 'Untitled'}</h1>
              <div className="abyline">
                <span className="avstack">{authors.map((a) => <Mark key={a.id} kind="identity" name={a.name} size="sm" />)}</span>
                <span>
                  <span style={{ display: 'block', fontWeight: 600 }}>{authors.map((a) => a.name).join(', ') || 'No author yet'}</span>
                  <span style={{ color: 'var(--ink-3)', fontSize: 12.5 }}>{p.date} · {readTime(p.body || ' ')}</span>
                </span>
              </div>
              <div className="abody">{p.body || 'Nothing written yet.'}</div>
              {p.state !== 'sealed' && (
                <div className="afoot">
                  <Lock size={13} /><span>Not sealed. This page doesn't exist for anyone else yet.</span>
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
            <State kind="post" item={p} />
            <span style={{ color: 'var(--ink-3)', fontSize: 12.5 }}>Saved {p.updated}</span>
          </div>

          <div className="field">
            <label className="field-l">Publication</label>
            <div style={{ position: 'relative' }}>
              <button className="btn sm outline" style={{ width: '100%', justifyContent: 'space-between' }} onClick={() => setPubOpen(true)}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  {parent && <Mark kind="pub" title={parent.title} accent={accent} size="sm" style={{ width: 20, height: 20, fontSize: 11 }} />}
                  {parent ? parent.title : 'Unfiled'}
                </span>
                <ChevronDown size={13} />
              </button>
              {pubOpen && (
                <PickerPopover onClose={() => setPubOpen(false)}
                  items={db.publications.filter((x) => x.origin === 'local').map((x) => ({ id: x.id, label: x.title, accent: pubAccent(x) }))}
                  onPick={(id) => { patch('posts', p.id, { pub: id }); setPubOpen(false); }}
                  newLabel="Create a publication" newFieldLabel="Publication title"
                  onCreate={(title) => {
                    const np = { id: uid('p'), title, desc: '', origin: 'local', state: 'draft', slug: slugOf(title), ci: 3 };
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
                  <Mark kind="identity" name={a.name} size="sm" />{a.name}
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
                      const ni = { id: uid('i'), name, handle: slugOf(name) + '.eth', bio: '', origin: 'local', state: 'draft' };
                      add('identities', ni);
                      patch('posts', p.id, { authors: [...p.authors, ni.id] });
                      setAuthorOpen(false);
                    }} />
                )}
              </div>
            </div>
          </div>

          {p.state === 'sealed' && (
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
            {p.state === 'sealed'
              ? <button className="btn primary" onClick={() => { patch('posts', p.id, { version: p.version + 1 }); publish(); }}>
                Seal version {p.version + 1}</button>
              : <button className="btn primary" onClick={publish}><Globe size={14} />Seal on network</button>}
            <button className="btn danger" onClick={() => { remove('posts', p.id); go({ view: 'posts' }); }}>
              <Trash2 size={14} />Move to Trash</button>
          </div>

          {p.state === 'sealed' && (
            <div className="note"><History size={15} style={{ flex: '0 0 auto' }} />
              <span>You're editing a working copy. Version {p.version} stays on the network exactly as sealed until you seal a new one.</span></div>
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
                {i.accent
                  ? <Mark kind="pub" title={i.label} accent={i.accent} size="sm" style={{ width: 20, height: 20, fontSize: 11 }} />
                  : <Mark kind="identity" name={i.label} size="sm" />}
                <span>{i.label}</span>
                {i.sub && <span className="mono" style={{ marginLeft: 'auto', color: 'var(--ink-3)' }}>{i.sub}</span>}
              </button>
            ))}
            {shown.length === 0 && <div style={{ padding: '10px 8px', color: 'var(--ink-3)' }}>Nothing matches "{q}".</div>}
            <button className="pop-item new" onClick={() => { setV(q); setMode('new'); }}><Plus size={14} />{newLabel}</button>
          </div>
        </>
      ) : (
        <div className="pop-form">
          <label className="field-l">{newFieldLabel}</label>
          <input ref={ref} className="inp" value={v} onChange={(e) => setV(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && v.trim()) onCreate(v.trim()); }} />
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
            <Mark kind="pub" title={p.title} accent={pubAccent(p)} />
            <span style={{ textAlign: 'left', minWidth: 0 }}>
              <span style={{ display: 'block', fontWeight: 600, marginBottom: 3 }}>{p.title}</span>
              <span className="mono" style={{ color: 'var(--ink-3)', fontSize: 12.5 }}>permapress.xyz/{p.slug}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="slabel">Recent posts<div className="ln" /></div>
      {posts.map((o) => {
        const parent = db.publications.find((x) => x.id === o.pub);
        return (
          <PostCard key={o.id} o={o} db={db} parent={parent} reader onClick={() => go({ view: 'netPost', id: o.id })} />
        );
      })}

      <div className="slabel">Writers<div className="ln" /></div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        {writers.map((w) => (
          <button key={w.id} className="pubchip" onClick={() => go({ view: 'netIdentity', id: w.id })}>
            <Mark kind="identity" name={w.name} size="sm" />
            <span style={{ textAlign: 'left' }}>
              <span className="name-row" style={{ display: 'flex', fontWeight: 600 }}>{w.name}{w.state === 'attested' && <Seal size={15} />}</span>
              <span className="mono" style={{ color: 'var(--ink-3)', fontSize: 12.5 }}>{w.handle}</span>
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
        <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>Clearing site data in your browser erases all of this. Sealed versions stay on the network.</div>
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
  const groups = ['posts', 'identities', 'publications'];
  const grouped = groups.map((kind) => ({ kind, items: trash.filter((e) => e.kind === kind) })).filter((g) => g.items.length > 0);
  return (
    <div className="pane">
      <div className="phead"><div><h1>Trash</h1></div></div>
      <p className="psub">Items stay here until you empty the Trash. Restoring puts them back exactly where they were.</p>
      {trash.length === 0
        ? <Empty title="Trash is empty" body="Anything you delete from your workspace lands here first." />
        : <>
          {grouped.map((g) => (
            <div key={g.kind} className="trash-group">
              <div className="trash-group-h">{label[g.kind]}s</div>
              {g.items.map((e) => {
                const idx = trash.indexOf(e);
                return (
                  <IRow key={idx}>
                    <IRow.Body
                      title={e.item.title || e.item.name}
                      meta={<><span>{label[e.kind]}</span><span>·</span><span>Deleted {e.when}</span></>}
                    />
                    <IRow.State>
                      <button className="btn sm primary" onClick={() => restore(idx)}><RotateCcw size={13} />Restore</button>
                    </IRow.State>
                  </IRow>
                );
              })}
            </div>
          ))}
          <div style={{ marginTop: 18 }}>
            <button className="btn danger" onClick={() => setModal(
              <Modal title="Empty the Trash" onClose={() => setModal(null)}
                footer={<><button className="btn" onClick={() => setModal(null)}>Cancel</button>
                  <button className="btn danger" onClick={() => { setTrash([]); setModal(null); }}>Empty Trash</button></>}>
                This permanently removes {trash.length} {trash.length === 1 ? 'item' : 'items'} from this device.
                <div className="note"><Lock size={15} style={{ flex: '0 0 auto' }} />
                  <span>Anything already sealed on the network stays there. Emptying the Trash only removes your local copy.</span></div>
              </Modal>
            )}><Trash2 size={14} />Empty Trash</button>
          </div>
        </>}
    </div>
  );
}

function SettingsView({ prefs, setPrefs, wallet, setWallet }) {
  const T = ({ k }) => (
    <button className={'sw2' + (prefs[k] ? ' on' : '')} role="switch" aria-checked={prefs[k]}
      onClick={() => setPrefs({ ...prefs, [k]: !prefs[k] })}><i /></button>
  );
  return (
    <div className="pane" style={{ maxWidth: 760 }}>
      <div className="phead"><div><h1>Settings</h1></div></div>
      <p className="psub">PermaPress runs on your device by default. Everything that leaves it is listed here.</p>

      <div className="sset">
        <div className="sset-h">Wallet</div>
        <div className="srow">
          <div className="srow-b">
            <div>{wallet ? 'Connected' : 'Not connected'}</div>
            <p>{wallet ? 'Used to sign identity attestations and seal onchain.' : 'You can write and store posts without a wallet. You need one to seal.'}</p>
          </div>
          {wallet ? <button className="btn" onClick={() => setWallet(null)}>Disconnect</button>
            : <button className="btn primary" onClick={() => setWallet('0x8f42…3a12')}><Wallet size={14} />Connect wallet</button>}
        </div>
      </div>

      <div className="sset">
        <div className="sset-h">Publishing</div>
        <div className="srow">
          <div className="srow-b"><div>Work offline first</div><p>Keep drafts on this device and only reach the network when you seal.</p></div>
          <T k="offline" />
        </div>
        <div className="srow">
          <div className="srow-b"><div>Pin sealed posts to your own IPFS node</div><p>Adds redundancy beyond the default storage providers.</p></div>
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