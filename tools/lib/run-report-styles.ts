export const reportStyles = `
:root {
  color-scheme: light dark;
  font: 15px/1.45 Inter, Geist, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  --bg:#f7f8fa; --surface:#fff; --soft:#f2f4f7; --line:#e0e4eb; --ink:#1f2530; --muted:#556070;
  --accent:#2349a7; --accent-soft:#eef3ff; --tag-project:#284ca8; --tag-test:#684099;
  --green:#07604b; --green-soft:#e5f4ed; --warn:#7e4b08; --warn-soft:#fff1d8;
  --red:#9e2645; --red-soft:#fae8ee; --shadow:0 8px 24px #1821341c;
}
@media (prefers-color-scheme:dark) {
  :root {
    --bg:#111318; --surface:#191d24; --soft:#212630; --line:#303845; --ink:#edf0f5; --muted:#b0bacc;
    --accent:#abc3ff; --accent-soft:#26334b; --tag-project:#3157bc; --tag-test:#7044a5;
    --green:#a1e4cb; --green-soft:#203a35; --warn:#f4cc90; --warn-soft:#42321f;
    --red:#ffb0c1; --red-soft:#482a38; --shadow:0 8px 24px #02030a77;
  }
}
*,*::before,*::after{box-sizing:border-box}
[hidden]{display:none!important}
body{margin:0;background:var(--bg);color:var(--ink)}
main{max-width:88rem;margin:auto;padding:clamp(.7rem,2.6vw,1.7rem)}
h1,h2,h3,p,figure{margin:0}
h1{font-size:clamp(1.35rem,2.1vw,1.65rem);line-height:1.2;letter-spacing:-.022em;overflow-wrap:anywhere}
h2{font-size:1.07rem}
h3{font-size:1rem}
a{color:var(--accent);text-underline-offset:.18em}
button,input,select,summary{font:inherit;color:inherit}
button{cursor:pointer}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.report-header{display:flex;align-items:baseline;gap:.65rem;margin-bottom:.65rem;flex-wrap:wrap}
.workspace{border:1px solid var(--line);border-radius:10px;background:var(--surface)}
.outcome-toolbar{padding:.7rem .85rem .15rem}
.outcome-filters{display:inline-flex;max-width:100%;overflow-x:auto;vertical-align:top;border:1px solid var(--line);border-radius:8px;background:var(--surface)}
.outcome-filters button{display:flex;align-items:center;justify-content:center;gap:.36rem;padding:.36rem .64rem;white-space:nowrap;border:0;background:transparent;font-weight:610}
.outcome-filters button+button{border-inline-start:1px solid var(--line)}
.outcome-filters button:hover{background:var(--soft)}
.outcome-filters button[aria-pressed="true"]{background:var(--accent-soft);color:var(--accent)}
.outcome-filters button:focus-visible{outline-offset:-2px}
.outcome-filters span{min-width:1.45rem;padding:.03rem .27rem;border-radius:999px;background:var(--soft);color:var(--muted);font-size:.84rem;font-variant-numeric:tabular-nums;text-align:center}
.outcome-filters button[aria-pressed="true"] span{color:var(--surface);background:var(--accent)}
.filters{display:flex;flex-wrap:wrap;gap:.55rem .8rem;padding:.68rem .85rem .47rem}
.filter{display:grid;gap:.23rem;position:relative;min-width:8rem}
.filter:first-child{flex:1 1 16rem}
label,#feature-label{font-size:.86rem;font-weight:660;color:var(--muted)}
input,select,.feature-picker summary{min-height:2.28rem;padding:.3rem .55rem;background:var(--soft);border:1px solid var(--line);border-radius:6px}
.feature-picker summary{display:flex;justify-content:space-between;align-items:center;gap:.75rem;cursor:pointer;list-style:none}
.feature-picker summary::-webkit-details-marker{display:none}
.feature-picker summary::after{content:"";flex:0 0 .4rem;height:.4rem;border:solid var(--muted);border-width:0 1.5px 1.5px 0;transform:rotate(45deg)}
.feature-menu{position:absolute;z-index:2;inset-inline-end:0;top:100%;width:min(20rem,calc(100vw - 3rem));max-height:18rem;overflow:auto;padding:.32rem;margin:.25rem 0 0;background:var(--surface);border:1px solid var(--line);border-radius:8px;box-shadow:var(--shadow)}
.feature-menu,.feature-menu ul{list-style:none}
.feature-menu ul{margin:0 0 0 .65rem;padding-inline-start:.5rem;border-inline-start:1px solid var(--line)}
.feature-row{display:flex;gap:.16rem}
.feature-row button{border:0;border-radius:5px;background:transparent;padding:.28rem .45rem}
.feature-row [data-feature-choice]{flex:1;text-align:start;overflow-wrap:anywhere}
.feature-row button:hover,.feature-row button[aria-pressed="true"]{background:var(--accent-soft)}
.feature-toggle{font-size:1.12rem;line-height:1}
.feature-toggle[aria-expanded="true"]{transform:rotate(90deg)}
#count{padding:0 .85rem .55rem;color:var(--muted);font-size:.85rem}
.table-wrap{overflow-x:auto;border-radius:0 0 10px 10px}
table{width:100%;min-width:48rem;border-collapse:collapse;text-align:left}
th,td{padding:.37rem .7rem;border-top:1px solid var(--line);vertical-align:middle}
th{white-space:nowrap;background:var(--soft);font-size:.87rem;color:var(--muted);font-weight:680}
th:first-child,td:first-child{padding-inline:.85rem .28rem;width:3.65rem}
td:nth-child(2){width:44%;min-width:17rem}
td code,.meta-file code{color:var(--muted);overflow-wrap:anywhere;font-size:.88em}
td small{display:block;margin-top:.13rem;color:var(--muted);white-space:nowrap;font-size:.84rem}
td button{display:grid;place-items:center;height:1.85rem;width:1.85rem;background:var(--soft);border:1px solid var(--line);border-radius:6px;font-weight:700;line-height:1}
td button:hover,td button[aria-expanded="true"]{color:var(--accent);background:var(--accent-soft)}
.report-table tr:has(.run-link){cursor:pointer}
.report-table tr:has(.run-link):hover,.report-table tr:has(.run-link):focus-within{background:var(--accent-soft)}
.run-link{color:inherit;text-decoration:none}
.run-link:hover,.run-link:focus-visible{text-decoration:underline}
.attempts{background:var(--soft)}
.attempts td:nth-child(2){padding-inline-start:1.25rem;border-inline-start:2px solid var(--line)}
.case-heading,.case-heading .run-link,.attempt-heading{display:flex;align-items:baseline;flex-wrap:wrap;gap:.2rem .5rem}
.attempt-heading .run-link{font-weight:600}
.case-id{color:var(--accent);font-weight:700;font-size:.86rem;letter-spacing:.01em;white-space:nowrap}
.case-title{font-weight:620;overflow-wrap:anywhere}
.tags{display:flex;gap:.28rem;flex-wrap:wrap;margin-top:.26rem}
.attempt-heading small{margin:0;font-variant-numeric:tabular-nums}
.tag{display:inline-flex;align-items:center;min-height:1.3rem;border-radius:6px;padding:.06rem .45rem;color:#fff;font-size:.8rem;font-weight:650;line-height:1.2;overflow-wrap:anywhere}
.tag-project{background:var(--tag-project)}
.tag-test{background:var(--tag-test)}
time{white-space:nowrap;font-size:.91rem;font-variant-numeric:tabular-nums}
.status{display:inline-flex;align-items:center;gap:.32rem;border-radius:6px;padding:.1rem .44rem;white-space:nowrap;font-size:.87rem;font-weight:680}
.status::before{content:"";width:.37rem;height:.37rem;border-radius:50%;background:currentColor}
.pass{color:var(--green);background:var(--green-soft)}
.fail{color:var(--red);background:var(--red-soft)}
.review{color:var(--warn);background:var(--warn-soft)}
.skip{color:var(--muted);background:var(--soft)}
.detail-nav{display:flex;justify-content:space-between;flex-wrap:wrap;gap:.5rem;margin-bottom:.65rem;font-weight:650}
.detail-header,.detail-card{border:1px solid var(--line);border-radius:10px;background:var(--surface)}
.detail-header{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:.72rem;align-items:start;padding:.95rem 1.1rem}
.detail-header h1{margin:.14rem 0 .4rem}
.run-meta{display:flex;flex-wrap:wrap;gap:.65rem 1.5rem;grid-column:1/-1;margin:0;padding-top:.65rem;border-top:1px solid var(--line)}
.run-meta dt{color:var(--muted);font-size:.85rem;font-weight:650}
.run-meta dd{margin:.08rem 0 0}
.detail-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:start;gap:.75rem;margin-top:.75rem}
.detail-card{padding:.75rem .95rem;min-width:0}
.detail-card h2{margin-bottom:.52rem;padding-bottom:.46rem;border-bottom:1px solid var(--line)}
.detail-card.wide{grid-column:1/-1}
.error-card{border-inline-start:3px solid var(--red)}
.empty{color:var(--muted);font-size:.94rem}
.step-list{margin:0;padding:0;list-style:none}
.step-list .step-list{margin-inline:.55rem;padding-inline-start:.6rem;border-inline-start:1px solid var(--line)}
.step-row{display:grid;grid-template-columns:max-content minmax(0,1fr) max-content 1rem;align-items:baseline;gap:.55rem;padding:.36rem .15rem;overflow-wrap:anywhere}
.step-number{display:inline-flex;min-width:1.7rem;justify-content:center;border-radius:4px;padding:0 .22rem;background:var(--soft);color:var(--muted);font-size:.83rem;font-variant-numeric:tabular-nums;font-weight:680}
.step-row small{color:var(--muted);font-size:.86rem;font-variant-numeric:tabular-nums}
summary.step-row::after{content:"›";justify-self:center;color:var(--muted);font-weight:700}
details[open]>summary.step-row::after{transform:rotate(90deg)}
.step-list li+li{border-top:1px solid var(--line)}
.step-row.step-error{color:var(--red)}
.step-evidence{margin:.23rem 1.75rem .55rem;padding:.5rem .65rem;border:1px solid var(--line);border-radius:6px;background:var(--soft)}
.detail-card summary{cursor:pointer}
.detail-card pre{padding:.62rem;max-height:22rem;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;border-radius:6px;background:var(--soft);font-size:.89rem}
.gallery{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,19rem),1fr));gap:.65rem}
.gallery a{display:block}
.gallery img,video{display:block;width:100%;max-height:29rem;object-fit:contain;border:1px solid var(--line);border-radius:7px;background:var(--soft)}
figcaption{color:var(--muted);font-size:.87rem;margin-top:.25rem}
.attachment-block{display:grid;gap:.32rem;margin-bottom:.4rem}
.attachment-block:last-child{margin-bottom:0}
.attachment-link{width:fit-content;overflow-wrap:anywhere}
.trace-sample{margin-bottom:.55rem}
.trace-events{list-style:none;margin:.4rem 0;padding:0;border:1px solid var(--line);border-radius:6px;overflow:hidden}
.trace-events li+li{border-top:1px solid var(--line)}
.trace-events button{display:flex;align-items:center;gap:.6rem;width:100%;padding:.38rem .55rem;text-align:left;background:var(--surface);border:0}
.trace-events button:hover,.trace-events button[aria-pressed="true"]{background:var(--accent-soft)}
.trace-events button:focus-visible{outline-offset:-2px}
.trace-time{font-variant-numeric:tabular-nums;color:var(--muted);font-size:.9rem}
.trace-selection{padding:.5rem .6rem;background:var(--soft);border-radius:6px;overflow-wrap:anywhere}
.trace-selection p{margin-top:.2rem;color:var(--muted)}
@media(max-width:45rem){
  .outcome-filters button{gap:.22rem;padding-inline:.38rem;font-size:.86rem}
  .feature-filter{flex:1 1 100%}
  .feature-menu{inset-inline-start:0;inset-inline-end:auto}
  .detail-grid,.detail-header{grid-template-columns:minmax(0,1fr)}
}
`;
